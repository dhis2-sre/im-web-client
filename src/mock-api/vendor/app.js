// A fake im-manager for design work: in-memory, seeded with messy data, no dependencies.
// Shapes follow im-manager's handlers (see README for the knobs). Restart to reset the data.
// The routes and their state, with no Node in them, so a browser can run them too (see server.js for Node).
import { db, newId } from './seed-active.js'
import { STACK_COMPONENTS, SENSITIVE } from './stacks.js'

const env = globalThis.process?.env ?? {}
const LATENCY = Number(env.MOCK_LATENCY ?? 150)
const ERROR_RATE = Number(env.MOCK_ERROR_RATE ?? 0)
const { users, groups, clusters, databases, deployments, notifications, stacks, ZERO_TIME } = db
// Who you are. POST /mock/user swaps it, to see the same data as someone else.
let me = db.me

const now = () => new Date().toISOString()
const isAdmin = () => groups.find((g) => g.name === 'administrators')._users.includes(me)
const byId = (list, id) => list.find((x) => String(x.id) === String(id))
const groupByName = (name) => groups.find((g) => g.name === name)
const instancesAll = () => deployments.flatMap((d) => d.instances)

// ---------- proposed: what the database management prototype needs beyond im-manager today ----------
// An instance's database is its DATABASE_ID parameter, an id or a slug, as in im-manager.
const databaseOf = (i) => {
    const value = i?.parameters?.DATABASE_ID?.value
    return value && value !== '0' ? databases.find((d) => String(d.id) === String(value) || d.slug === value) : undefined
}
// When the instance's data last came from its database (deploy, reset) or went to it (save).
const seededAt = (i) => i.seededAt ?? i.deployedAt ?? i.createdAt
// When the database's contents last changed (upload, save, replace), which a rename doesn't count as.
const contentAt = (d) => d.contentUpdatedAt ?? d.updatedAt
// The database has changed since the instance last took its contents, so saving over it would lose that change.
const isStale = (i, d) => contentAt(d) > seededAt(i)
const usersOfDatabase = (d) => deployments.filter((x) => !x.preset).flatMap((x) => x.instances.filter((i) => databaseOf(i) === d).map((i) => ({ deployment: x, instance: i })))
const touchContent = (d, size) => Object.assign(d, { contentUpdatedAt: now(), contentUpdatedBy: me.id, updatedAt: now(), ...(size === undefined ? {} : { size }) })

// ---------- serializers (match Go json output, zero structs included) ----------
const zeroCluster = { id: 0, createdAt: ZERO_TIME, updatedAt: ZERO_TIME, name: '', description: '', autoscaled: false }
const zeroUser = { id: 0, createdAt: ZERO_TIME, updatedAt: ZERO_TIME, email: '', validated: false, groups: null, databases: null, adminGroups: null }

const clusterOut = (c, { withGroups = false } = {}) => {
    if (!c) return zeroCluster
    const { id, createdAt, updatedAt, name, description, autoscaled } = c
    return { id, createdAt, updatedAt, name, description, autoscaled, ...(withGroups ? { groups: groups.filter((g) => g.clusterId === c.id).map((g) => groupOut(g)) } : {}) }
}
const groupOut = (g, { cluster = false, members = false } = {}) => ({
    id: g.id,
    createdAt: g.createdAt,
    updatedAt: g.updatedAt,
    name: g.name,
    namespace: g.namespace,
    description: g.description,
    hostname: g.hostname,
    deployable: g.deployable,
    users: members ? g._users.map((u) => userOut(u)) : null,
    adminUsers: members ? g._admins.map((u) => userOut(u)) : null,
    clusterId: g.clusterId,
    cluster: cluster ? clusterOut(g._cluster) : zeroCluster,
})
const userOut = (u, { withGroups = false } = {}) => ({
    id: u.id,
    createdAt: u.createdAt,
    updatedAt: u.updatedAt,
    email: u.email,
    validated: u.validated,
    groups: withGroups ? groups.filter((g) => g._users.includes(u)).map((g) => groupOut(g)) : null,
    databases: null,
    adminGroups: withGroups ? groups.filter((g) => g._admins.includes(u)).map((g) => groupOut(g)) : null,
})
const maskParams = (stackName, params) =>
    Object.fromEntries(Object.entries(params).map(([k, v]) => [k, SENSITIVE[stackName]?.has(k) ? { value: '***' } : v]))

const lockOut = (lock, { full = false } = {}) => {
    if (!lock) return null
    const inst = instancesAll().find((i) => i.id === lock.instanceId)
    const user = byId(users, lock.userId)
    return {
        databaseId: lock.databaseId,
        instanceId: lock.instanceId,
        instance: full && inst ? instanceOut(inst, { params: false }) : { ...instanceOut({ id: 0, name: '', groupName: '', stackName: '', parameters: {}, createdAt: ZERO_TIME, updatedAt: ZERO_TIME, deployStatus: '', deployLog: '' }, { params: false }) },
        userId: lock.userId,
        user: full && user ? userOut(user) : zeroUser,
        // proposed: when the lock was taken
        createdAt: lock.createdAt ?? null,
    }
}
const instanceLock = (inst) => {
    const d = databases.find((x) => x.lock?.instanceId === inst.id)
    return d ? { databaseId: d.id, instanceId: inst.id, instance: null, userId: d.lock.userId, user: zeroUser } : null
}
const instanceOut = (i, { params = true, mask = true, group = false, lock = false } = {}) => {
    const { _deployment, _replicas, ...rest } = i
    return {
        ...rest,
        parameters: params ? (mask ? maskParams(i.stackName, i.parameters) : i.parameters) : {},
        Lock: lock ? instanceLock(i) : null,
        ...(group ? { group: groupOut(groupByName(i.groupName)) } : {}),
        // proposed
        seededAt: seededAt(i),
        restoredFrom: i.restoredFrom ?? null,
    }
}
const deploymentOut = (d, { params = true, group = true, user = true, instGroup = false, lock = false } = {}) => ({
    id: d.id,
    createdAt: d.createdAt,
    updatedAt: d.updatedAt,
    userId: d.userId,
    ...(user ? { user: userOut(byId(users, d.userId) ?? me) } : {}),
    name: d.name,
    description: d.description,
    groupName: d.groupName,
    ...(group ? { group: groupOut(groupByName(d.groupName)) } : {}),
    ttl: d.ttl,
    preset: d.preset,
    instances: d.instances.length ? d.instances.map((i) => instanceOut(i, { params, group: instGroup, lock })) : null,
})
const databaseOut = (d, { fullLock = false, withFilestore = false } = {}) => ({
    id: d.id,
    createdAt: d.createdAt,
    updatedAt: d.updatedAt,
    name: d.name,
    groupName: d.groupName,
    description: d.description,
    url: d.url,
    externalDownloads: null,
    lock: lockOut(d.lock, { full: fullLock }),
    slug: d.slug,
    type: d.type,
    filestoreId: d.filestoreId,
    filestore: withFilestore && d.filestoreId ? databaseOut(byId(databases, d.filestoreId)) : null,
    userId: d.userId,
    user: userOut(byId(users, d.userId) ?? me),
    size: d.size,
    // proposed
    contentUpdatedAt: contentAt(d),
    contentUpdatedBy: byId(users, d.contentUpdatedBy ?? d.userId)?.email ?? null,
    usedBy: usersOfDatabase(d).length,
    backupOf: d._backupOf ? { ...d._backupOf, exists: instancesAll().some((i) => i.id === d._backupOf.instanceId) } : null,
})

// ---------- SSE ----------
const sseClients = new Set()
let eventSeq = 0
const emit = (event, data, { persist = false } = {}) => {
    const frame = `id: ${++eventSeq}\nevent: ${event}\nretry: 3000\ndata: ${JSON.stringify(data)}\n\n`
    for (const res of sseClients) res.write(frame)
    if (persist) notifications.unshift({ id: newId(), createdAt: now(), userId: me.id, groupName: 'play', kind: event, data: JSON.stringify(data), read: false })
}

const simulateDeploy = (d, instances = d.instances) => {
    for (const i of instances) Object.assign(i, { deployStatus: 'pending', deployError: undefined })
    let failed = false
    instances.forEach((i, idx) => {
        const startAt = 600 + idx * 400
        const doneAt = 3000 + idx * 1500 + Math.random() * 2000
        const ok = Math.random() > 0.15
        // Replicas come up one by one while helm waits, like the real component-status stream.
        // shortcut: a components refetch mid-deploy still shows every replica Pending; track per-replica state if that bites.
        const replicaEvent = (c, r, phase, ready) =>
            emit('component-status', { deploymentId: d.id, instanceId: i.id, component: c.name, replica: { ...r, phase, ready, createdAt: now() } })
        setTimeout(() => {
            i.deployStatus = 'deploying'
            emit('deployment', { status: 'started', deploymentId: d.id, deploymentName: d.name, instanceId: i.id, stackName: i.stackName })
            const { components } = componentsFor(i)
            let burst = 0
            for (const c of components) {
                for (const r of c.replicas) {
                    // Spaced out: the client keeps only the latest component-status event, so a burst collapses into one.
                    setTimeout(() => replicaEvent(c, r, 'Pending', false), burst++ * 60)
                    if (!ok) continue
                    const at = 500 + Math.random() * (doneAt - startAt - 2000)
                    setTimeout(() => replicaEvent(c, r, 'Running', false), at)
                    setTimeout(() => replicaEvent(c, r, 'Running', true), at + 700 + Math.random() * 500)
                }
            }
        }, startAt)
        setTimeout(
            () => {
                Object.assign(i, ok ? { deployStatus: 'deployed', deployedAt: now() } : { deployStatus: 'failed', deployError: 'helm upgrade failed: timed out waiting for the condition' })
                if (!ok) componentsFor(i).components.flatMap((c) => c.replicas.map((r) => [c, r])).forEach(([c, r], n) => setTimeout(() => replicaEvent(c, r, 'Failed', false), n * 60))
                if (!ok) failed = true
                emit('deployment', { status: ok ? 'success' : 'error', deploymentId: d.id, deploymentName: d.name, instanceId: i.id, stackName: i.stackName, ...(ok ? {} : { error: i.deployError }) })
                if (idx === instances.length - 1) {
                    emit('deployment', { status: failed ? 'error' : 'success', deploymentId: d.id, deploymentName: d.name, ...(failed ? { error: 'one or more instances failed to deploy' } : {}) }, { persist: true })
                }
            },
            3000 + idx * 1500 + Math.random() * 2000
        )
    })
}

// ---------- components ----------
const matches = (cond, params) => !cond || params[cond.parameter]?.value === cond.equals
const replicaFor = (inst, comp, n) => ({
    name: `${inst.name}-${comp.name}-${n}${comp.name === 'db' ? '' : `-${(inst.id * 7919 + n).toString(36).slice(-5)}`}`,
    phase: inst.deployStatus === 'failed' ? 'Failed' : inst.deployStatus === 'deployed' ? 'Running' : 'Pending',
    ready: inst.deployStatus === 'deployed',
    restarts: inst.deployStatus === 'failed' ? 14 : (inst.id + n) % 7 === 0 ? 3 : 0,
    createdAt: inst.deployedAt ?? inst.createdAt,
    containers: comp.containers,
})
const componentsFor = (inst) => ({
    instanceId: inst.id,
    instanceName: inst.name,
    stackName: inst.stackName,
    components: (STACK_COMPONENTS[inst.stackName] ?? [])
        .filter((c) => matches(c.when, inst.parameters))
        .map((c) => ({
            name: c.name,
            supportedOperations: ['restart', 'restartReplica', 'logs', ...(c.extra ?? []).filter((e) => !e.unless || !matches(e.unless, inst.parameters)).map((e) => e.op)],
            replicas:
                inst._replicas?.[c.name]?.map((r, n) => ({ ...replicaFor(inst, c, n), ...r })) ??
                Array.from({ length: c.name.startsWith('doris') ? Number(inst.parameters.DORIS_BACKEND_REPLICAS?.value ?? 1) : c.name === 'whoami' ? Number(inst.parameters.REPLICA_COUNT?.value ?? 1) : 1 }, (_, n) =>
                    replicaFor(inst, c, n)
                ),
        })),
})
const statusFor = (inst) =>
    ({ '': 'NotDeployed', pending: 'Pending', deploying: 'Booting', failed: 'Error: CrashLoopBackOff', deployed: inst.id % 11 === 0 ? 'Booting (3)' : 'Running' })[inst.deployStatus ?? ''] ?? 'Running'

// ---------- helpers ----------
const send = (res, status, body) => {
    if (body === undefined) return res.writeHead(status).end()
    if (typeof body === 'string' && status >= 400) return res.writeHead(status, { 'Content-Type': 'text/plain' }).end(body)
    res.writeHead(status, { 'Content-Type': 'application/json' }).end(JSON.stringify(body))
}
const readBody = (req) =>
    new Promise((resolve) => {
        let raw = ''
        req.on('data', (c) => (raw += c))
        req.on('end', () => {
            try {
                resolve(raw ? JSON.parse(raw) : {})
            } catch {
                resolve({})
            }
        })
    })
const dns1035 = /^[a-z]([-a-z0-9]{0,61}[a-z0-9])?$/
// Presets and deployments keep separate names, as in the backend.
const nameTaken = (group, name, preset = false) => deployments.some((d) => d.groupName === group && d.name === name && d.preset === preset)

// ---------- routes ----------
const routes = []
const route = (method, pattern, handler) => routes.push([method, new RegExp(`^${pattern.replace(/:(\w+)/g, '(?<$1>[^/]+)')}$`), handler])

// auth
let loggedIn = true
route('POST', '/tokens', (req, res) => {
    loggedIn = true
    res.setHeader('Set-Cookie', 'accessToken=mock; Path=/; HttpOnly; SameSite=Lax')
    send(res, 201)
})
route('POST', '/refresh', (req, res) => (loggedIn ? send(res, 201) : send(res, 401, 'refresh token not found')))
route('GET', '/me', (req, res) => (loggedIn ? send(res, 200, userOut(me, { withGroups: true })) : send(res, 401, 'unauthorized')))
route('DELETE', '/users', (req, res) => {
    loggedIn = false
    send(res, 200)
})
route('GET', '/auth/google', (req, res) => {
    loggedIn = true
    res.writeHead(302, { Location: req.headers.referer ?? 'http://localhost:3000/' }).end()
})
route('POST', '/users', async (req, res) => {
    const { email } = await readBody(req)
    if (users.some((u) => u.email === email)) return send(res, 409, 'user already exists')
    const u = { id: newId(), createdAt: now(), updatedAt: now(), email, validated: false }
    users.push(u)
    send(res, 201, userOut(u))
})
route('POST', '/users/validate', (req, res) => send(res, 200))
route('POST', '/users/request-reset', (req, res) => send(res, 201))
route('POST', '/users/reset-password', (req, res) => send(res, 201))
route('GET', '/users', (req, res) => send(res, 200, [...users].sort((a, b) => a.email.localeCompare(b.email)).map((u) => userOut(u, { withGroups: true }))))
route('GET', '/users/:id', (req, res, { id }) => {
    const u = byId(users, id)
    u ? send(res, 200, userOut(u, { withGroups: true })) : send(res, 404, 'user not found')
})

// groups & clusters
route('GET', '/groups', (req, res, _, q) => {
    let list = isAdmin() ? groups : groups.filter((g) => g._users.includes(me) || g._admins.includes(me))
    if (q.get('deployable') === 'true') list = list.filter((g) => g.deployable)
    send(res, 200, list.map((g) => groupOut(g, { cluster: isAdmin() })))
})
route('GET', '/groups/:name/details', (req, res, { name }) => {
    const g = groupByName(decodeURIComponent(name))
    g ? send(res, 200, groupOut(g, { cluster: true, members: true })) : send(res, 404, 'group not found')
})
route('GET', '/groups/:name/resources', (req, res, { name }) => {
    const g = groupByName(decodeURIComponent(name))
    const h = [...(g?.name ?? '')].reduce((a, c) => a + c.charCodeAt(0), 0)
    send(res, 200, { CPU: `${(h % 90) + 5}.${h % 10}%`, Memory: `${(h * 7) % 95}.${h % 7}%`, Autoscaled: !!g?._cluster?.autoscaled, Nodes: (h % 6) + 1 })
})
route('POST', '/groups', async (req, res) => {
    const b = await readBody(req)
    if (groupByName(b.name)) return send(res, 409, 'group already exists')
    const g = { id: newId(), createdAt: now(), updatedAt: now(), ...b, clusterId: b.clusterId ?? null, _cluster: byId(clusters, b.clusterId), _users: [], _admins: [] }
    groups.push(g)
    send(res, 201, groupOut(g, { cluster: true }))
})
route('PUT', '/groups/:name', async (req, res, { name }) => {
    const g = groupByName(decodeURIComponent(name))
    if (!g) return send(res, 404, 'group not found')
    Object.assign(g, await readBody(req), { updatedAt: now() })
    g._cluster = byId(clusters, g.clusterId)
    send(res, 200, groupOut(g, { cluster: true }))
})
for (const [kind, key] of [
    ['users', '_users'],
    ['admins', '_admins'],
]) {
    route('POST', `/groups/:group/${kind}/:userId`, (req, res, { group, userId }) => {
        const g = groupByName(decodeURIComponent(group))
        const u = byId(users, userId)
        if (g && u && !g[key].includes(u)) g[key].push(u)
        send(res, 201)
    })
    route('DELETE', `/groups/:group/${kind}/:userId`, (req, res, { group, userId }) => {
        const g = groupByName(decodeURIComponent(group))
        if (g) g[key] = g[key].filter((u) => String(u.id) !== userId)
        send(res, 204)
    })
}
route('GET', '/clusters', (req, res) => send(res, 200, [...clusters].sort((a, b) => b.updatedAt.localeCompare(a.updatedAt)).map((c) => clusterOut(c, { withGroups: true }))))
route('GET', '/clusters/:id', (req, res, { id }) => {
    const c = byId(clusters, id)
    c ? send(res, 200, clusterOut(c, { withGroups: true })) : send(res, 404, 'cluster not found')
})
route('POST', '/clusters', (req, res) => {
    // multipart; we don't parse it — create a placeholder so the flow completes
    const c = { id: newId(), createdAt: now(), updatedAt: now(), name: `new-cluster-${clusters.length + 1}`, description: '', autoscaled: false }
    clusters.push(c)
    send(res, 201, clusterOut(c))
})
route('PUT', '/clusters/:id', (req, res, { id }) => {
    const c = byId(clusters, id)
    if (!c) return send(res, 404, 'cluster not found')
    c.updatedAt = now()
    send(res, 200, clusterOut(c))
})

// stacks
route('GET', '/stacks', (req, res) => send(res, 200, stacks))
route('GET', '/stacks/:name', (req, res, { name }) => {
    const s = stacks.find((x) => x.name === name)
    s ? send(res, 200, s) : send(res, 404, 'stack not found')
})

// stack rules shared by deployments and presets
const stackOf = (name) => stacks.find((s) => s.name === name)
const withDefaults = (stack, params) => ({ ...Object.fromEntries(stack.parameters.filter((x) => !x.consumed).map((x) => [x.parameterName, { value: x.defaultValue ?? '' }])), ...params })
const newInstance = (d, stackName, parameters = {}, isPublic = false) => ({ id: newId(), createdAt: now(), updatedAt: now(), name: d.name, groupName: d.groupName, stackName, Lock: null, deploymentId: d.id, parameters, public: !!isPublic, deployStatus: '', deployLog: '' })
// A required parameter left blank once the stack defaults are in, counted only while its group's condition holds.
const missingRequired = (i) => {
    const stack = stackOf(i.stackName)
    if (!stack) return null
    const params = withDefaults(stack, i.parameters)
    const when = Object.fromEntries((stack.parameterGroups ?? []).map((g) => [g.name, g.when]))
    const missing = stack.parameters.filter((x) => x.required && matches(when[x.group], params) && !String(params[x.parameterName]?.value ?? '').trim()).map((x) => x.parameterName).sort()
    return missing.length ? `instance "${i.name}" of stack "${i.stackName}" is missing required parameters: ${missing.join(', ')}` : null
}
const rejectMissing = (instances) => instances.map(missingRequired).filter(Boolean).join('\n') || null
// As im-manager#1848: a consumed parameter sent on a write is dropped, since it is resolved from the deployment.
const rejectConsumed = (instances) => {
    for (const i of instances) {
        for (const k of Object.keys(i.parameters ?? {})) {
            if (stackOf(i.stackName)?.parameters.some((x) => x.parameterName === k && x.consumed)) delete i.parameters[k]
        }
    }
    return null
}
// As im-manager#1848: the dhis2-v2 database cluster <name>-<groupID>-dhis2-postgresql may be at most 50 characters.
const maxNameLength = (group) => 50 - '-dhis2-postgresql'.length - `-${groupByName(group)?.id ?? 1}`.length
const nameLengthReason = (group, name) => (name.length > maxNameLength(group) ? `name must be at most ${maxNameLength(group)} characters in group "${group}"` : null)
// As im-manager#1848: a preset's name leaves room for prefix-50, the most a bulk deploy creates.
const maxPresetNameLength = (group) => maxNameLength(group) - '-50'.length
const presetNameLengthReason = (group, name) =>
    name.length > maxPresetNameLength(group) ? `name must be at most ${maxPresetNameLength(group)} characters in group "${group}", so the deployments made from it can be numbered` : null
// As the backend's resolveConsumedParameters: stored with the instance and returned on reads, taken from the instance that provides it.
const resolveConsumed = (d) => {
    for (const i of d.instances) {
        for (const x of stackOf(i.stackName)?.parameters.filter((x) => x.consumed) ?? []) {
            const provider = d.instances.find((o) => o !== i && o.parameters[x.parameterName] && !stackOf(o.stackName)?.parameters.find((y) => y.parameterName === x.parameterName)?.consumed)
            const value = provider?.parameters[x.parameterName].value ?? (x.parameterName === 'DATABASE_HOSTNAME' ? `${d.name}-database-postgresql.${d.groupName}.svc` : '')
            i.parameters[x.parameterName] = { value }
        }
    }
}
for (const d of deployments) resolveConsumed(d)
// An edit (deployment PATCH, preset PATCH, create-from-preset overrides) applied to a copy of the instances: nothing is written until the caller accepts the result.
const applyEdits = (d, current, edits = {}) => {
    const instances = structuredClone(current)
    const added = []
    const changed = []
    const offered = (stackName) => instances.some((h) => stackOf(h.stackName)?.companions.some((c) => c.name === stackName))
    for (const [stackName, patch] of Object.entries(edits)) {
        const i = instances.find((x) => x.stackName === stackName)
        if (!i) {
            if (!offered(stackName)) return { error: `deployment has no instance of stack "${stackName}" and none of its stacks offers it as a companion` }
            continue
        }
        Object.assign(i.parameters, patch.parameters ?? {})
        if (patch.public !== undefined) i.public = patch.public
        changed.push(i)
    }
    // A companion follows its gate parameter only when this edit sends it, so an unrelated edit never rewrites an instance stored out of step with its gate.
    for (const host of [...changed]) {
        for (const c of stackOf(host.stackName)?.companions ?? []) {
            if (!c.when || !(c.when.parameter in (edits[host.stackName].parameters ?? {}))) continue
            const have = instances.find((x) => x.stackName === c.name)
            const on = matches(c.when, host.parameters)
            if (have && !on) {
                instances.splice(instances.indexOf(have), 1)
                if (changed.includes(have)) changed.splice(changed.indexOf(have), 1)
            } else if (!have && on) {
                const inst = newInstance(d, c.name, withDefaults(stackOf(c.name), edits[c.name]?.parameters ?? {}), edits[c.name]?.public)
                instances.push(inst)
                added.push(inst)
            }
        }
    }
    return { instances, added, changed }
}
// Writes a planned edit back onto the live instance objects (simulateDeploy holds them), adding and dropping only the companions the edit changed.
const commitEdit = (d, edit) => {
    const live = new Map(d.instances.map((i) => [i.id, i]))
    const final = (c) => {
        const o = live.get(c.id)
        if (!o) return c
        Object.assign(o, { parameters: c.parameters, public: c.public })
        return o
    }
    const instances = edit.instances.map(final)
    d.instances.splice(0, d.instances.length, ...instances)
    resolveConsumed(d)
    return { changed: edit.changed.map(final), added: edit.added }
}
const canWrite = (d) => {
    const g = groupByName(d.groupName)
    return isAdmin() || g?._admins.includes(me) || (d.userId === me.id && g?._users.includes(me))
}
const findPreset = (id) => {
    const d = byId(deployments, id)
    return d?.preset ? d : undefined
}

// deployments
const visibleGroups = () => (isAdmin() ? groups : groups.filter((g) => g._users.includes(me) || g._admins.includes(me))).map((g) => g.name)
route('GET', '/deployments', (req, res) => {
    const vis = new Set(visibleGroups())
    const out = groups
        .filter((g) => vis.has(g.name))
        .map((g) => ({
            name: g.name,
            hostname: g.hostname,
            deployments: deployments
                .filter((d) => !d.preset && d.groupName === g.name && d.instances.length)
                .sort((a, b) => a.name.localeCompare(b.name))
                .map((d) => deploymentOut(d, { params: false, lock: true })),
        }))
        .filter((g) => g.deployments.length)
        .sort((a, b) => a.name.localeCompare(b.name))
    send(res, 200, out)
})
const availability = (preset) => (req, res, _, q) => {
    const group = q.get('group')
    const name = q.get('name')
    if (!group || !name) return send(res, 400, 'group and name are required')
    const maxLength = preset ? maxPresetNameLength(group) : maxNameLength(group)
    const tooLong = preset ? presetNameLengthReason(group, name) : nameLengthReason(group, name)
    if (tooLong) return send(res, 200, { available: false, maxLength, reason: tooLong })
    if (!dns1035.test(name)) return send(res, 200, { available: false, maxLength, reason: "name must consist of lowercase letters, digits and '-', start with a letter and end with a letter or digit" })
    if (nameTaken(group, name, preset)) return send(res, 200, { available: false, maxLength, reason: `a ${preset ? 'preset' : 'instance'} named "${name}" already exists in group "${group}"` })
    send(res, 200, { available: true, maxLength })
}
route('GET', '/deployments/availability', availability(false))
route('GET', '/deployments/bulk/availability', (req, res, _, q) => {
    const group = q.get('group')
    const prefix = q.get('prefix') ?? ''
    const count = Math.max(1, Number(q.get('count') ?? 1))
    if (count > 50) return send(res, 400, 'count must be at most 50')
    const names = Array.from({ length: count }, (_, i) => `${prefix}-${i + 1}`)
    const invalid = (n) => !dns1035.test(n) || nameLengthReason(group, n)
    const firstInvalid = names.find(invalid)
    const reason = firstInvalid && `"${firstInvalid}" isn't a valid name: ${nameLengthReason(group, firstInvalid) ?? "name must consist of lowercase letters, digits and '-', start with a letter and end with a letter or digit"}`
    const candidates = Array.from({ length: 50 }, (_, i) => `${prefix}-${i + 1}`).filter((n) => !invalid(n))
    const firstAvailable = candidates.find((n) => !nameTaken(group, n))
    send(res, 200, { names, taken: names.filter((n) => !invalid(n) && nameTaken(group, n)), maxCount: 50, maxPrefixLength: maxNameLength(group) - `-${count}`.length, ...(reason && { reason }), ...(firstAvailable && { firstAvailable }) })
})
route('POST', '/deployments/bulk', async (req, res) => {
    const b = await readBody(req)
    const consumed = rejectConsumed(b.instances ?? [])
    if (consumed) return send(res, 400, `failed to validate instance: ${consumed}`)
    const invalid = rejectMissing((b.instances ?? []).map((i) => ({ ...i, name: `${b.prefix}-1` })))
    if (invalid) return send(res, 400, invalid)
    const names = Array.from({ length: b.count }, (_, i) => `${b.prefix}-${i + 1}`)
    const taken = names.filter((n) => nameTaken(b.group, n))
    if (taken.length) return send(res, 409, `names already taken: ${taken.join(', ')}`)
    const created = names.map((name) => {
        const d = { id: newId(), createdAt: now(), updatedAt: now(), userId: me.id, name, description: b.description ?? '', groupName: b.group, ttl: b.ttl || 172800, preset: false, instances: [] }
        d.instances = (b.instances ?? []).map((i) => ({ id: newId(), createdAt: now(), updatedAt: now(), name, groupName: b.group, stackName: i.stackName, Lock: null, deploymentId: d.id, parameters: { ...(i.parameters ?? {}) }, public: !!i.public, deployStatus: '', deployLog: '' }))
        resolveConsumed(d)
        deployments.push(d)
        simulateDeploy(d)
        return { id: d.id, name }
    })
    send(res, 202, { deployments: created })
})
route('POST', '/deployments', async (req, res) => {
    const b = await readBody(req)
    if (!dns1035.test(b.name ?? '')) return send(res, 400, `invalid name "${b.name}"`)
    const g = groupByName(b.group)
    if (!g?.deployable) return send(res, 403, `group "${b.group}" isn't deployable`)
    const tooLong = nameLengthReason(b.group, b.name)
    if (tooLong) return send(res, 400, tooLong)
    if (nameTaken(b.group, b.name)) return send(res, 409, `an instance named "${b.name}" already exists in group "${b.group}"`)
    // As im-manager#1848: with instances, the deployment and all of them are created in one go or not at all.
    rejectConsumed(b.instances ?? [])
    const invalid = rejectMissing((b.instances ?? []).map((i) => ({ ...i, name: b.name })))
    if (invalid) return send(res, 400, invalid)
    const d = { id: newId(), createdAt: now(), updatedAt: now(), userId: me.id, name: b.name, description: b.description ?? '', groupName: b.group, ttl: b.ttl || 172800, preset: false, instances: [] }
    d.instances = (b.instances ?? []).map((i) => newInstance(d, i.stackName, withDefaults(stackOf(i.stackName), i.parameters ?? {}), i.public))
    resolveConsumed(d)
    deployments.push(d)
    send(res, 201, deploymentOut(d, { user: false, group: false }))
})
const findDeployment = (id) => {
    const d = byId(deployments, id)
    return d?.preset ? undefined : d
}
route('GET', '/deployments/:id', (req, res, { id }) => {
    const d = findDeployment(id)
    d ? send(res, 200, deploymentOut(d, { instGroup: true })) : send(res, 404, 'deployment not found')
})
route('GET', '/deployments/:id/components', async (req, res, { id }) => {
    const d = findDeployment(id)
    if (d?._components === 'error') return send(res, 500, 'could not reach the cluster')
    if (d?._components === 'slow') await new Promise((r) => setTimeout(r, 5000))
    d ? send(res, 200, d.instances.map(componentsFor)) : send(res, 404, 'deployment not found')
})
route('POST', '/deployments/:id/instance', async (req, res, { id }) => {
    const d = findDeployment(id)
    if (!d) return send(res, 404, 'deployment not found')
    const b = await readBody(req)
    const consumed = rejectConsumed([b])
    if (consumed) return send(res, 400, consumed)
    if (d.instances.some((i) => i.stackName === b.stackName)) return send(res, 409, `instance of stack "${b.stackName}" already exists`)
    const i = { id: newId(), createdAt: now(), updatedAt: now(), name: d.name, groupName: d.groupName, stackName: b.stackName, Lock: null, deploymentId: d.id, parameters: b.parameters ?? {}, public: !!b.public, deployStatus: '', deployLog: '' }
    d.instances.push(i)
    resolveConsumed(d)
    send(res, 201, instanceOut(i, { group: true }))
})
route('POST', '/deployments/:id/deploy', (req, res, { id }) => {
    const d = findDeployment(id)
    if (!d) return send(res, 404, 'deployment not found')
    if (!d.instances.length) return send(res, 400, 'deployment has no instances')
    if (d.instances.some((i) => ['pending', 'deploying'].includes(i.deployStatus))) return send(res, 409, 'deployment is already being deployed')
    simulateDeploy(d)
    send(res, 202)
})
route('PATCH', '/deployments/:id', async (req, res, { id }) => {
    const d = findDeployment(id)
    if (!d) return send(res, 404, 'deployment not found')
    const b = await readBody(req)
    const edit = applyEdits(d, d.instances, b.instances)
    // shortcut: only companions the edit adds are checked for required parameters, since seeded instances may lack e.g. a database; check every changed instance when that matters.
    const invalid = edit.error ?? rejectMissing(edit.added)
    if (invalid) return send(res, 400, invalid)
    if (b.description !== undefined) d.description = b.description
    if (b.ttl !== undefined) d.ttl = b.ttl
    const { changed, added } = commitEdit(d, edit)
    d.updatedAt = now()
    if (changed.length || added.length) simulateDeploy(d, [...changed, ...added])
    send(res, 202, deploymentOut(d, { instGroup: true }))
})
route('PUT', '/deployments/:id', async (req, res, { id }) => {
    const d = findDeployment(id)
    if (!d) return send(res, 404, 'deployment not found')
    Object.assign(d, await readBody(req), { updatedAt: now() })
    send(res, 200, deploymentOut(d))
})
route('DELETE', '/deployments/:id', (req, res, { id }) => {
    const d = findDeployment(id)
    if (!d) return send(res, 404, 'deployment not found')
    if (d.instances.some((i) => ['pending', 'deploying'].includes(i.deployStatus))) return send(res, 409, `deployment "${d.name}" is being deployed and cannot be deleted until that finishes`)
    // As in im-manager, deleting an instance releases the lock it holds.
    for (const database of databases) if (d.instances.some((i) => i.id === database.lock?.instanceId)) database.lock = null
    deployments.splice(deployments.indexOf(d), 1)
    send(res, 202)
})
route('DELETE', '/deployments/:id/instance/:instanceId', (req, res, { id, instanceId }) => {
    const d = findDeployment(id)
    if (d) d.instances = d.instances.filter((i) => String(i.id) !== instanceId)
    send(res, 202)
})

// presets: deployments that are saved but never deployed, with their own routes
const groupFor = (res, name) => {
    const g = groupByName(name)
    if (!g) return void send(res, 404, `group not found: ${name}`)
    if (!g.deployable) return void send(res, 403, `group isn't deployable: ${g.name}`)
    return g
}
const sendPreset = (res, status, d) => send(res, status, deploymentOut(d, { instGroup: true }))
route('GET', '/presets', (req, res) => {
    const vis = new Set(visibleGroups())
    send(
        res,
        200,
        deployments
            .filter((d) => d.preset && vis.has(d.groupName))
            .sort((a, b) => b.updatedAt.localeCompare(a.updatedAt))
            .map((d) => deploymentOut(d, { lock: true }))
    )
})
route('GET', '/presets/availability', availability(true))
route('POST', '/presets', async (req, res) => {
    const b = await readBody(req)
    if (!dns1035.test(b.name ?? '')) return send(res, 400, `invalid name "${b.name}"`)
    if (!b.group) return send(res, 400, 'group is required')
    if (!Array.isArray(b.instances) || !b.instances.length) return send(res, 400, 'instances is required')
    const consumed = rejectConsumed(b.instances)
    if (consumed) return send(res, 400, `failed to validate instance: ${consumed}`)
    const stackNames = b.instances.map((i) => i.stackName)
    if (stackNames.some((n) => !stackOf(n))) return send(res, 404, `stack not found: ${stackNames.find((n) => !stackOf(n))}`)
    if (new Set(stackNames).size !== stackNames.length) return send(res, 400, 'a preset can hold one instance of each stack')
    const g = groupFor(res, b.group)
    if (!g) return
    const d = { id: newId(), createdAt: now(), updatedAt: now(), userId: me.id, name: b.name, description: b.description ?? '', groupName: g.name, ttl: b.ttl || 172800, preset: true, instances: [] }
    // Stored with the stack defaults filled in, as the backend does, so create-from-preset carries them.
    d.instances = b.instances.map((i) => newInstance(d, i.stackName, withDefaults(stackOf(i.stackName), i.parameters ?? {}), i.public))
    const invalid = rejectMissing(d.instances)
    if (invalid) return send(res, 400, invalid)
    const presetTooLong = presetNameLengthReason(g.name, d.name)
    if (presetTooLong) return send(res, 400, presetTooLong)
    if (nameTaken(g.name, d.name, true)) return send(res, 409, `a preset named "${d.name}" already exists in group "${g.name}"`)
    resolveConsumed(d)
    deployments.push(d)
    sendPreset(res, 201, d)
})
route('GET', '/presets/:id', (req, res, { id }) => {
    const d = findPreset(id)
    d ? sendPreset(res, 200, d) : send(res, 404, 'preset not found')
})
route('PATCH', '/presets/:id', async (req, res, { id }) => {
    const d = findPreset(id)
    if (!d) return send(res, 404, 'preset not found')
    if (!canWrite(d)) return send(res, 403, 'write access denied')
    const b = await readBody(req)
    if (b.name !== undefined && !dns1035.test(b.name)) return send(res, 400, `invalid name "${b.name}"`)
    const name = b.name ?? d.name
    let groupName = d.groupName
    if (b.group !== undefined && b.group !== d.groupName) {
        const g = groupFor(res, b.group)
        if (!g) return
        if (!canWrite({ userId: me.id, groupName: g.name })) return send(res, 403, 'write access denied')
        groupName = g.name
    }
    const renamedTooLong = (name !== d.name || groupName !== d.groupName) && presetNameLengthReason(groupName, name)
    if (renamedTooLong) return send(res, 400, renamedTooLong)
    if ((name !== d.name || groupName !== d.groupName) && nameTaken(groupName, name, true)) return send(res, 409, `a preset named "${name}" already exists in group "${groupName}"`)
    const target = { ...d, name, groupName }
    const edit = applyEdits(target, d.instances, b.instances)
    const invalid = edit.error ?? rejectMissing(edit.added)
    if (invalid) return send(res, 400, invalid)
    commitEdit(d, edit)
    Object.assign(d, { name, groupName, updatedAt: now() })
    if (b.description !== undefined) d.description = b.description
    if (b.ttl !== undefined) d.ttl = b.ttl
    for (const i of d.instances) Object.assign(i, { name, groupName })
    sendPreset(res, 200, d)
})
route('DELETE', '/presets/:id', (req, res, { id }) => {
    const d = findPreset(id)
    if (!d) return send(res, 404, 'preset not found')
    if (!canWrite(d)) return send(res, 403, 'write access denied')
    deployments.splice(deployments.indexOf(d), 1)
    send(res, 204)
})
// A deployment copied from a preset, with the preset's own, unmasked values; consumed ones are dropped and resolved again for the new name.
const fromPreset = (p, name, g, b) => {
    // As the backend: absent keeps the preset's ttl, 0 means the default.
    const d = { id: newId(), createdAt: now(), updatedAt: now(), userId: me.id, name, description: b.description ?? p.description, groupName: g.name, ttl: b.ttl == null ? p.ttl : b.ttl || 172800, preset: false, instances: [] }
    const copies = structuredClone(p.instances).map((i) => {
        const stack = stackOf(i.stackName)
        const kept = Object.entries(i.parameters).filter(([k]) => stack?.parameters.some((x) => x.parameterName === k && !x.consumed))
        return newInstance(d, i.stackName, Object.fromEntries(kept), i.public)
    })
    const edit = applyEdits(d, copies, b.instances)
    const error = edit.error ?? rejectMissing(edit.instances)
    if (error) return { error }
    d.instances = edit.instances
    resolveConsumed(d)
    return { d }
}
// As the backend: another group takes write access to the preset, since its sensitive values go with it.
const presetTargetGroup = (res, p, name) => {
    const g = groupFor(res, name || p.groupName)
    if (g && g.name !== p.groupName && !canWrite(p)) {
        send(res, 403, `only the owner of the preset or an administrator of group ${p.groupName} can deploy it to another group`)
        return undefined
    }
    return g
}
route('POST', '/presets/:id/deployments', async (req, res, { id }) => {
    const p = findPreset(id)
    if (!p) return send(res, 404, 'preset not found')
    const b = await readBody(req)
    if (!dns1035.test(b.name ?? '')) return send(res, 400, `invalid name "${b.name}"`)
    const g = presetTargetGroup(res, p, b.group)
    if (!g) return
    const { d, error } = fromPreset(p, b.name, g, b)
    if (error) return send(res, 400, error)
    if (nameTaken(g.name, d.name)) return send(res, 409, `an instance named "${d.name}" already exists in group "${g.name}"`)
    deployments.push(d)
    send(res, 201, deploymentOut(d, { user: false, group: false }))
})
route('POST', '/presets/:id/deployments/bulk', async (req, res, { id }) => {
    const p = findPreset(id)
    if (!p) return send(res, 404, 'preset not found')
    const b = await readBody(req)
    if (!b.prefix || !(b.count >= 1)) return send(res, 400, 'prefix and count are required')
    if (b.count > 50) return send(res, 400, 'count must be at most 50')
    const names = Array.from({ length: b.count }, (_, i) => `${b.prefix}-${i + 1}`)
    const invalidName = names.find((n) => !dns1035.test(n))
    if (invalidName) return send(res, 400, `"${invalidName}" isn't a valid name`)
    const g = presetTargetGroup(res, p, b.group)
    if (!g) return
    const taken = names.filter((n) => nameTaken(g.name, n))
    if (taken.length) return send(res, 409, `names already taken: ${taken.join(', ')}`)
    const built = names.map((name) => fromPreset(p, name, g, b))
    const failed = built.find((x) => x.error)
    if (failed) return send(res, 400, failed.error)
    for (const { d } of built) {
        deployments.push(d)
        simulateDeploy(d)
    }
    send(res, 202, { deployments: built.map(({ d }) => ({ id: d.id, name: d.name })) })
})

// instances
const findInstance = (id) => instancesAll().find((i) => String(i.id) === String(id))
route('GET', '/instances/public', (req, res) => {
    const cats = [
        ['stable', 'Stable'],
        ['dev', 'Under Development'],
        ['nightly', 'Canary'],
    ]
    const out = groups
        .map((g) => {
            const pub = deployments.filter((d) => !d.preset && d.groupName === g.name).flatMap((d) => d.instances.filter((i) => i.public && i.stackName === 'dhis2-v2').map((i) => ({ d, i })))
            if (!pub.length) return null
            const categories = cats
                .map(([prefix, label]) => ({
                    label,
                    instances: pub.filter(({ d }) => d.name.startsWith(prefix)).map(({ d, i }) => ({ name: d.name, description: d.description, hostname: `https://${g.hostname}/${d.name}`, updatedAt: i.updatedAt })),
                }))
                .filter((c) => c.instances.length)
            return categories.length ? { name: g.name, description: g.description, categories } : null
        })
        .filter(Boolean)
    send(res, 200, out)
})
route('GET', '/instances/:id/status', (req, res, { id }) => {
    const i = findInstance(id)
    i ? send(res, 200, statusFor(i)) : send(res, 404, 'instance not found')
})
route('GET', '/instances/:id/components', (req, res, { id }) => {
    const i = findInstance(id)
    i ? send(res, 200, componentsFor(i).components) : send(res, 404, 'instance not found')
})
route('GET', '/instances/:id/details', (req, res, { id }) => {
    const i = findInstance(id)
    i ? send(res, 200, instanceOut(i, { group: true })) : send(res, 404, 'instance not found')
})
const LOG_LINES = [
    'INFO  org.hisp.dhis.system.startup.DefaultStartupRoutineExecutor - Executing startup routine [1 of 42, runlevel 1]: TableAlteror',
    'INFO  org.hisp.dhis.analytics.table.DefaultAnalyticsTableGenerator - Analytics table update: 1234 org units, 87 periods',
    'WARN  org.hibernate.engine.jdbc.spi.SqlExceptionHelper - SQL Warning Code: 0, SQLState: 00000',
    'DEBUG org.hisp.dhis.webapi.filter.CorsFilter - Allowing origin https://play.im.dhis2.org',
    'ERROR org.hisp.dhis.scheduling.JobScheduler - Job failed: ANALYTICS_TABLE (id=abc123) java.lang.IllegalStateException: Analytics table generation interrupted because the server is shutting down and the very long message continues past the width of any reasonable viewport to test wrapping',
    'ERROR org.hisp.dhis.scheduling.DefaultJobExecutor - Job threw an exception\njava.lang.NullPointerException: Cannot invoke "Object.toString()" because "value" is null\n\tat org.hisp.dhis.analytics.table.JdbcAnalyticsTableManager.populateTable(JdbcAnalyticsTableManager.java:412)\n\tat org.hisp.dhis.analytics.table.DefaultAnalyticsTableGenerator.generateTables(DefaultAnalyticsTableGenerator.java:97)\n\tat org.hisp.dhis.scheduling.DefaultJobExecutor.execute(DefaultJobExecutor.java:63)',
    'ERROR:  relation "x" does not exist',
    'WARNING:  there is no transaction in progress',
    'INFO  [main] org.apache.catalina.startup.Catalina.start Server startup in [48213] milliseconds',
]
const LOGS_ENDED = new Map() // instance id -> when its database stream ended
const LOGS_BACKOFF = 10_000
route('GET', '/instances/:id/logs', (req, res, { id }, query) => {
    const i = findInstance(id)
    if (!i) return send(res, 404, 'instance not found')
    const selector = query.get('selector')
    const backingOff = selector === 'db' && Date.now() - (LOGS_ENDED.get(i.id) ?? 0) < LOGS_BACKOFF
    if (i.deployStatus === 'pending' || backingOff) return send(res, 409, 'instance is still starting up, logs not available yet')
    const tail = Number(query.get('tail') ?? 1000)
    res.writeHead(200, { 'Content-Type': 'text/plain; charset=utf-8', 'Transfer-Encoding': 'chunked' })
    let n = 0
    const line = () => `${new Date(Date.now() - 1000 * (tail - n)).toISOString()} ${LOG_LINES[n++ % LOG_LINES.length]}\n`
    res.write(Array.from({ length: tail }, line).join(''))
    const timers = []
    if (selector === 'db') {
        let live = 0
        timers.push(setInterval(() => {
            res.write(line())
            if (++live < 20) return
            LOGS_ENDED.set(i.id, Date.now())
            res.end()
        }, 700))
    } else if (selector === 'minio' && env.MOCK_FLOOD) {
        timers.push(setInterval(() => res.write(Array.from({ length: 500 }, line).join('')), 50))
        timers.push(setInterval(() => { for (let k = 0; k < 10; k++) res.write('x'.repeat(100_000)) }, 5000))
    } else timers.push(setInterval(() => res.write(line()), 700))
    req.on('close', () => timers.forEach(clearInterval))
})
for (const action of ['restart', 'pause', 'resume']) route('PUT', `/instances/:id/${action}`, (req, res) => send(res, 202))

// databases
route('GET', '/databases', (req, res) => {
    const vis = new Set(visibleGroups())
    const out = groups
        .filter((g) => vis.has(g.name))
        .map((g) => ({
            name: g.name,
            databases: databases
                .filter((d) => d.type === 'database' && d.groupName === g.name)
                .sort((a, b) => a.name.localeCompare(b.name))
                .map((d) => databaseOut(d, { fullLock: true })),
        }))
        .sort((a, b) => a.name.localeCompare(b.name))
    send(res, 200, out)
})
route('GET', '/databases/external/:uuid', (req, res) => {
    res.writeHead(200, { 'Content-Type': 'application/octet-stream', 'Content-Disposition': 'attachment; filename=mock-database.sql.gz' }).end('mock')
})
route('GET', '/databases/:id', (req, res, { id }) => {
    const d = databases.find((x) => String(x.id) === id || x.slug === id)
    d ? send(res, 200, databaseOut(d, { withFilestore: true, fullLock: true })) : send(res, 404, 'database not found')
})
route('PUT', '/databases', (req, res) => {
    const name = decodeURIComponent(req.headers['x-upload-name'] ?? 'upload.sql.gz')
    const group = decodeURIComponent(req.headers['x-upload-group'] ?? 'play')
    let size = 0
    req.on('data', (c) => (size += c.length))
    req.on('end', () => {
        if (databases.some((d) => d.groupName === group && d.name === name)) return send(res, 409, `database "${name}" already exists`)
        const d = { id: newId(), createdAt: now(), updatedAt: now(), name, groupName: group, description: decodeURIComponent(req.headers['x-upload-description'] ?? ''), url: `s3://im-databases/${group}/${name}`, lock: null, slug: `${group}-${name}`.replace(/[^a-z0-9]+/gi, '-').toLowerCase(), type: 'database', filestoreId: 0, userId: me.id, size }
        databases.push(d)
        send(res, 201, databaseOut(d))
    })
})
route('PUT', '/databases/:id', async (req, res, { id }) => {
    const d = byId(databases, id)
    if (!d) return send(res, 404, 'database not found')
    if (d.lock) return send(res, 409, 'database is locked')
    Object.assign(d, await readBody(req), { updatedAt: now() })
    send(res, 200, databaseOut(d))
})
route('DELETE', '/databases/:id', (req, res, { id }) => {
    const d = byId(databases, id)
    if (d?.lock) return send(res, 400, 'database is locked')
    if (d) databases.splice(databases.indexOf(d), 1)
    send(res, 202)
})
route('POST', '/databases/:id/copy', async (req, res, { id }) => {
    const src = byId(databases, id)
    if (!src) return send(res, 404, 'database not found')
    const b = await readBody(req)
    const d = { ...src, id: newId(), createdAt: now(), updatedAt: now(), name: b.name, groupName: b.group, lock: null, userId: me.id, slug: `${b.group}-${b.name}`.replace(/[^a-z0-9]+/gi, '-').toLowerCase() }
    databases.push(d)
    send(res, 201, databaseOut(d))
})
route('POST', '/databases/:id/external', async (req, res, { id }) => {
    const b = await readBody(req)
    send(res, 201, { uuid: globalThis.crypto.randomUUID(), expiration: Math.floor(Date.now() / 1000) + (b.expiration ?? 60), databaseId: Number(id) })
})
route('POST', '/databases/save-as/:instanceId', async (req, res, { instanceId }) => {
    const i = findInstance(instanceId)
    if (!i) return send(res, 404, 'instance not found')
    const b = await readBody(req)
    const d = { id: newId(), createdAt: now(), updatedAt: now(), name: b.name, groupName: i.groupName, description: '', url: '', lock: null, slug: `${i.groupName}-${b.name}`.replace(/[^a-z0-9]+/gi, '-').toLowerCase(), type: 'database', filestoreId: 0, userId: me.id, size: 0 }
    databases.push(d)
    // proposed: moveInstance makes the new database the instance's own, which ends any editing of the old one
    if (b.moveInstance) {
        for (const other of databases) if (other.lock?.instanceId === i.id) other.lock = null
        i.parameters.DATABASE_ID = { value: String(d.id) }
        Object.assign(i, { seededAt: now(), restoredFrom: null })
        touchContent(d)
    }
    send(res, 201, databaseOut(d))
    const base = { databaseId: d.id, databaseName: d.name }
    setTimeout(() => emit('database-save', { status: 'started', ...base }), 500)
    setTimeout(() => {
        d.size = Math.floor(Math.random() * 2e9)
        d.url = `s3://im-databases/${d.groupName}/${d.name}`
        emit('database-save', { status: 'success', ...base, size: d.size }, { persist: true })
    }, 4000)
})

// ---------- proposed: database management prototype ----------
const dumpLater = (d, size = 1.2e9 + Math.floor(Math.random() * 6e8)) => {
    const base = { databaseId: d.id, databaseName: d.name }
    setTimeout(() => emit('database-save', { status: 'started', ...base }), 300)
    setTimeout(() => {
        Object.assign(d, { size, url: `s3://im-databases/${d.groupName}/${d.name}` })
        emit('database-save', { status: 'success', ...base, size }, { persist: true })
    }, 4000)
}
const takeBackup = (i) => {
    const stamp = now().slice(0, 16).replace('T', '-').replace(':', '')
    let name = `backups/${i.name}/${stamp}.pgc`
    for (let n = 2; databases.some((d) => d.groupName === i.groupName && d.name === name); n++) name = `backups/${i.name}/${stamp}-${n}.pgc`
    const d = { id: newId(), createdAt: now(), updatedAt: now(), name, groupName: i.groupName, description: '', url: '', externalDownloads: null, lock: null, slug: `${i.groupName}-${name}`.replace(/[^a-z0-9]+/gi, '-').toLowerCase(), type: 'database', filestoreId: 0, userId: me.id, size: 0, contentUpdatedAt: now(), contentUpdatedBy: me.id, _backupOf: { instanceId: i.id, instanceName: i.name } }
    databases.push(d)
    dumpLater(d, databaseOf(i)?.size)
    return d
}
const canUnlock = (d) => isAdmin() || groupByName(d.groupName)?._admins.includes(me) || d.lock?.userId === me.id

// Exists in im-manager, which takes the lock at any time; proposed: refuse when the database has changed since the instance last took its contents.
route('POST', '/databases/:id/lock', async (req, res, { id }) => {
    const d = byId(databases, id)
    if (!d) return send(res, 404, 'database not found')
    const { instanceId } = await readBody(req)
    const i = findInstance(instanceId)
    if (!i) return send(res, 404, 'instance not found')
    if (d.lock) return send(res, 400, `database already locked by user ${d.lock.userId} and instance ${d.lock.instanceId}`)
    if (isStale(i, d)) return send(res, 409, 'database has changed since this instance was created or last reset')
    d.lock = { databaseId: d.id, instanceId: i.id, userId: me.id, createdAt: now() }
    send(res, 201, lockOut(d.lock, { full: true }))
})
route('DELETE', '/databases/:id/lock', (req, res, { id }) => {
    const d = byId(databases, id)
    if (!d) return send(res, 404, 'database not found')
    if (!d.lock) return send(res, 204)
    if (!canUnlock(d)) return send(res, 403, 'access denied')
    d.lock = null
    send(res, 202)
})
// Exists in im-manager. proposed: the lock stays after the save, the save marks the instance as up to date, and a changed database is refused.
route('POST', '/databases/save/:instanceId', (req, res, { instanceId }) => {
    const i = findInstance(instanceId)
    const d = databaseOf(i)
    if (!i || !d) return send(res, 404, 'instance or its database not found')
    if (d.lock && (d.lock.instanceId !== i.id || d.lock.userId !== me.id)) return send(res, 401, 'database is locked')
    if (isStale(i, d)) return send(res, 409, 'database has changed since this instance was created or last reset')
    touchContent(d, d.size + Math.floor(Math.random() * 2e7))
    Object.assign(i, { seededAt: now(), restoredFrom: null })
    send(res, 202)
    const base = { databaseId: d.id, databaseName: d.name }
    emit('database-save', { status: 'started', ...base })
    setTimeout(() => emit('database-save', { status: 'success', ...base, size: d.size }, { persist: true }), 3000)
})
// proposed: overwrite one database's contents with another's, keeping the target's id, slug, name and group.
route('POST', '/databases/:id/replace', async (req, res, { id }) => {
    const target = byId(databases, id)
    const source = byId(databases, (await readBody(req)).sourceId)
    if (!target || !source) return send(res, 404, 'database not found')
    if (target.lock) return send(res, 409, 'database is locked')
    if (!source.url) return send(res, 400, 'source database has no file')
    touchContent(target, source.size)
    send(res, 200, databaseOut(target, { fullLock: true }))
})
// proposed: the instances that use a database. Those in groups you can't see are counted, not named.
route('GET', '/databases/:id/usage', (req, res, { id }) => {
    const d = byId(databases, id)
    if (!d) return send(res, 404, 'database not found')
    const vis = new Set(visibleGroups())
    const all = usersOfDatabase(d)
    const seen = all.filter(({ instance }) => vis.has(instance.groupName))
    send(res, 200, {
        instances: seen.map(({ deployment, instance }) => ({
            instanceId: instance.id,
            deploymentId: deployment.id,
            name: deployment.name,
            groupName: deployment.groupName,
            owner: byId(users, deployment.userId)?.email ?? '',
            seededAt: seededAt(instance),
            stale: isStale(instance, d),
            editing: d.lock?.instanceId === instance.id,
        })),
        hidden: all.length - seen.length,
    })
})
// proposed: a backup is an ordinary database filed under backups/<instance>/ and tied to the instance it was taken from.
route('GET', '/instances/:id/backups', (req, res, { id }) => {
    send(res, 200, databases.filter((d) => String(d._backupOf?.instanceId) === id).sort((a, b) => b.createdAt.localeCompare(a.createdAt)).map((d) => databaseOut(d)))
})
route('POST', '/instances/:id/backups', (req, res, { id }) => {
    const i = findInstance(id)
    i ? send(res, 201, databaseOut(takeBackup(i))) : send(res, 404, 'instance not found')
})
// proposed: what the instance's database takes up right now. im-manager would run one read-only
// `SELECT pg_database_size(current_database())` in the database pod (it already execs pg_dump there)
// and read the volume it was given from DATABASE_SIZE. Nothing in the data is read.
const quantityBytes = (value) => {
    const m = /^(\d+(?:\.\d+)?)\s*(Ki|Mi|Gi|Ti|K|M|G|T)?$/.exec(String(value ?? '').trim())
    if (!m) return null
    const units = { Ki: 2 ** 10, Mi: 2 ** 20, Gi: 2 ** 30, Ti: 2 ** 40, K: 1e3, M: 1e6, G: 1e9, T: 1e12 }
    return Math.round(Number(m[1]) * (units[m[2]] ?? 1))
}
route('GET', '/instances/:id/data-size', (req, res, { id }) => {
    const i = findInstance(id)
    const databaseId = i?.parameters?.DATABASE_ID?.value
    if (!i || !databaseId || databaseId === '0') return send(res, 404, 'instance has no database')
    const d = byId(databases, databaseId)
    // A live database is larger than its compressed dump; the instance id adds a steady drift so instances differ.
    const base = d?.size || 1.5e9
    const usedBytes = Math.round(base * (2.1 + (Number(i.id) % 7) / 10))
    send(res, 200, { usedBytes, allocatedBytes: quantityBytes(i.parameters?.DATABASE_SIZE?.value ?? '20Gi'), measuredAt: now() })
})
// proposed: replace the instance's data with a backup's, leaving its DATABASE_ID alone. backupFirst takes a backup before either.
route('POST', '/instances/:id/restore', async (req, res, { id }) => {
    const i = findInstance(id)
    const b = await readBody(req)
    const source = byId(databases, b.databaseId)
    if (!i || !source) return send(res, 404, 'instance or backup not found')
    if (b.backupFirst) takeBackup(i)
    Object.assign(i, { restoredFrom: { databaseId: source.id, name: source.name, createdAt: source.createdAt, at: now() }, updatedAt: now() })
    send(res, 202)
})
// Exists in im-manager. proposed: backupFirst, and the reset marks the instance as up to date with its database.
route('PUT', '/instances/:id/reset', (req, res, { id }, q) => {
    const i = findInstance(id)
    if (!i) return send(res, 404, 'instance not found')
    if (q.get('backupFirst') === 'true') takeBackup(i)
    Object.assign(i, { seededAt: now(), restoredFrom: null, updatedAt: now() })
    send(res, 202)
})
// Not part of any backend: lets the prototype show the same data as somebody else.
route('GET', '/mock/users', (req, res) =>
    send(res, 200, users.map((u) => ({ id: u.id, email: u.email, current: u === me, groups: groups.filter((g) => g._users.includes(u)).map((g) => g.name), adminGroups: groups.filter((g) => g._admins.includes(u)).map((g) => g.name) })))
)
route('POST', '/mock/user', async (req, res) => {
    const u = byId(users, (await readBody(req)).id)
    if (!u) return send(res, 404, 'user not found')
    me = u
    send(res, 200, userOut(me, { withGroups: true }))
})

// notifications
// As im-manager#1846: whether the deployment or database a notification is about still exists for the user.
const subjectAccessible = (n) => {
    let data
    try {
        data = JSON.parse(n.data)
    } catch {
        return undefined
    }
    const visible = new Set(visibleGroups())
    if (n.kind === 'deployment' && data.deploymentId) return deployments.some((d) => d.id === data.deploymentId && !d.preset && visible.has(d.groupName))
    if ((n.kind === 'database-save' || n.kind === 'filestore-backup') && data.databaseId) return databases.some((d) => d.id === data.databaseId && visible.has(d.groupName))
    return undefined
}
route('GET', '/notifications', (req, res) => send(res, 200, notifications.map((n) => ({ ...n, subjectAccessible: subjectAccessible(n) }))))
route('PUT', '/notifications/read-all', (req, res) => {
    notifications.forEach((n) => (n.read = true))
    send(res, 204)
})
route('PUT', '/notifications/:id/read', (req, res, { id }) => {
    const n = byId(notifications, id)
    if (n) n.read = true
    send(res, 204)
})

// events
route('GET', '/events', (req, res) => {
    res.writeHead(200, { 'Content-Type': 'text/event-stream', 'Cache-Control': 'no-cache', Connection: 'keep-alive' })
    res.write(': connected\n\n')
    sseClients.add(res)
    const hb = setInterval(() => res.write(': heartbeat\n\n'), 30000)
    req.on('close', () => {
        clearInterval(hb)
        sseClients.delete(res)
    })
})

// integrations
const TAGS = ['2.43.0-rc1', '2.42.1', '2.42.0', '2.41.3', '2.41.2', '2.41.1', '2.40.6', '2.40.5', '2.40.2', '2.39.8', '2.39.7', '2.38.7', 'latest', 'dev', ...Array.from({ length: 60 }, (_, i) => `2.42-SNAPSHOT-${20260900 + i}`)]
route('POST', '/integrations', async (req, res) => {
    const { key } = await readBody(req)
    const lists = {
        IMAGE_REPOSITORY: ['core', 'core-canary', 'core-dev', 'core-pr'],
        IMAGE_TAG: TAGS,
        WORKER_IMAGE_TAG: ['v2.1.0', 'v2.0.3', 'v1.9.0'],
        IMAGE_PULL_POLICY: ['Always', 'IfNotPresent', 'Never'],
        WORKER_IMAGE_PULL_POLICY: ['Always', 'IfNotPresent', 'Never'],
        STORAGE_TYPE: ['minio', 's3', 'filesystem'],
    }
    if (key === 'DATABASE_ID') {
        const vis = new Set(visibleGroups())
        return send(res, 200, Object.fromEntries(databases.filter((d) => d.type === 'database' && vis.has(d.groupName)).map((d) => [String(d.id), `${d.groupName}/${d.name}`])))
    }
    lists[key] ? send(res, 200, lists[key]) : send(res, 404)
})
route('GET', '/integrations/image-exists/:repository/:tag', (req, res, { tag }) => (tag.includes('missing') ? send(res, 404, 'image not found') : send(res, 200)))

// ---------- dispatch ----------
// Node-style req ({ method, url, headers, on('data' | 'end' | 'close') }) and res ({ setHeader, writeHead, write, end }).
export const handle = async (req, res) => {
    const url = new URL(req.url, 'http://x')
    const path = url.pathname.replace(/\/+$/, '') || '/'
    for (const [method, re, handler] of routes) {
        if (method !== req.method) continue
        const m = path.match(re)
        if (!m) continue
        const isStream = path === '/events' || path.endsWith('/logs')
        if (!isStream && LATENCY) await new Promise((r) => setTimeout(r, LATENCY * (0.5 + Math.random())))
        if (!isStream && ERROR_RATE && req.method !== 'GET' && Math.random() < ERROR_RATE) return send(res, 500, 'something went wrong (MOCK_ERROR_RATE)')
        console.log(`${req.method} ${req.url}`)
        return handler(req, res, m.groups ?? {}, url.searchParams)
    }
    console.warn(`!! unhandled ${req.method} ${req.url}`)
    send(res, 404, `mock: no route for ${req.method} ${path}`)
}

export const summary = () => [
    `${groups.length} groups, ${users.length} users, ${deployments.filter((d) => !d.preset).length} deployments, ${deployments.filter((d) => d.preset).length} presets, ${databases.length} databases`,
    `you are ${me.email} (${isAdmin() ? 'admin' : 'regular user'})`,
]

// ---------- snapshot ----------
// Everything a session changes, as plain JSON that keeps shared objects shared (a user in a group is the same user),
// so a page that reloads can carry on where it was. Timers in flight are lost: a deploy that was running is finished.
const STATE = ['users', 'groups', 'clusters', 'databases', 'deployments', 'notifications']
export const snapshot = () => {
    const seen = new Map()
    const nodes = []
    const enc = (v) => {
        if (v === null || typeof v !== 'object') return v
        if (seen.has(v)) return { $ref: seen.get(v) }
        const i = nodes.push(null) - 1
        seen.set(v, i)
        nodes[i] = Array.isArray(v) ? v.map(enc) : Object.fromEntries(Object.entries(v).map(([k, x]) => [k, enc(x)]))
        return { $ref: i }
    }
    const root = enc({ ...Object.fromEntries(STATE.map((k) => [k, db[k]])), me, loggedIn, eventSeq })
    return JSON.stringify({ root, nodes })
}
export const restore = (json) => {
    const { root, nodes } = JSON.parse(json)
    const out = nodes.map((n) => (Array.isArray(n) ? [] : {}))
    const dec = (v) => (v && typeof v === 'object' && '$ref' in v ? out[v.$ref] : v)
    nodes.forEach((n, i) => (Array.isArray(n) ? out[i].push(...n.map(dec)) : Object.entries(n).forEach(([k, x]) => (out[i][k] = dec(x)))))
    const s = dec(root)
    for (const k of STATE) db[k].splice(0, db[k].length, ...s[k])
    ;({ me, loggedIn, eventSeq } = s)
    for (const i of instancesAll()) if (i.deployStatus === 'pending' || i.deployStatus === 'deploying') i.deployStatus = 'deployed'
    const maxId = Math.max(0, ...nodes.map((n) => (Number.isInteger(n?.id) ? n.id : 0)))
    while (newId() < maxId);
}
