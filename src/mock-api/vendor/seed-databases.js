// The scenario for the database management prototype (MOCK_DATA=databases): one shared database
// used by several instances, a tested one ready to replace it, one somebody else is editing, one
// that changed after your instance was created, a private copy, and backups. Same shapes as
// seed.js, plus the fields the prototype proposes (see "proposed" in server.js).
//
// You are a regular member of the my-team group. Switch user with POST /mock/user to see the same
// databases as the group admin who is editing one of them.
import { STACKS, defaultParameters } from './stacks.js'

const NOW = Date.now()
const MIN = 60000
const HOUR = 60 * MIN
const DAY = 24 * HOUR
const iso = (ms) => new Date(ms).toISOString()
const ZERO_TIME = '0001-01-01T00:00:00Z'

let nextId = 1
const id = () => nextId++
export const newId = id

// ---------- clusters, groups, users ----------
const cluster = { id: id(), createdAt: iso(NOW - 400 * DAY), updatedAt: iso(NOW - 20 * DAY), name: 'dev', description: 'Development', autoscaled: true }
const clusters = [cluster]

const group = (name, description, { deployable = true } = {}) => ({
    id: id(),
    createdAt: iso(NOW - 300 * DAY),
    updatedAt: iso(NOW - 10 * DAY),
    name,
    namespace: name,
    description,
    hostname: `${name}.im.dhis2.org`,
    deployable,
    clusterId: cluster.id,
    _cluster: cluster,
    _users: [],
    _admins: [],
})
const administrators = group('administrators', 'Instance Manager administrators', { deployable: false })
const myTeam = group('my-team', 'Your group, where the scenario lives')
const otherTeam = group('other-team', "A group you are not in, with an instance that uses one of your group's databases")
const groups = [administrators, myTeam, otherTeam]

const user = (email) => ({ id: id(), createdAt: iso(NOW - 200 * DAY), updatedAt: iso(NOW - 5 * DAY), email, validated: true })
const me = user('you@example.org')
const hanne = user('hanne.haugen@example.org')
const sam = user('sam.okoro@example.org')
const admin = user('admin@example.org')
const users = [me, hanne, sam, admin]
myTeam._users.push(me, hanne, sam)
myTeam._admins.push(hanne)
otherTeam._users.push(hanne)
administrators._users.push(admin)

// ---------- databases ----------
const databases = []
const database = (name, { g = myTeam, owner = hanne, changed = 30 * DAY, changedBy = owner, size = 1503238553, description = '', ...extra } = {}) => {
    const d = {
        id: id(),
        createdAt: iso(NOW - 120 * DAY),
        updatedAt: iso(NOW - changed),
        name,
        groupName: g.name,
        description,
        url: `s3://im-databases/${g.name}/${name}`,
        externalDownloads: null,
        lock: null,
        slug: `${g.name}-${name}`.toLowerCase().replace(/[^a-z0-9]+/g, '-'),
        type: 'database',
        filestoreId: 0,
        filestore: null,
        userId: owner.id,
        size,
        // proposed: when the contents last changed and who changed them, apart from a rename
        contentUpdatedAt: iso(NOW - changed),
        contentUpdatedBy: changedBy.id,
        ...extra,
    }
    databases.push(d)
    return d
}
const main = database('shared/main.pgc', { description: 'The shared database: three instances use it' })
const mainTested = database('shared/main-upgrade-tested.pgc', { owner: sam, changed: DAY, description: 'Main after the upgrade, tested and ready to replace it', size: 1589137899 })
const beingEdited = database('shared/colleague-is-editing.pgc', { changed: 6 * DAY, description: 'A colleague is editing this one' })
const changedYesterday = database('shared/changed-yesterday.pgc', { changed: DAY, changedBy: sam, description: 'Changed yesterday, after your instance on it was created' })
const myCopy = database('mine/my-copy-of-main.pgc', { owner: me, changed: 2 * DAY, description: 'Your own copy of main, which you are editing' })
database('archive/not-in-use.pgc', { changed: 200 * DAY, size: 912680550, description: 'No instance uses it' })
const otherTeams = database('other-teams-database.pgc', { g: otherTeam, changed: 40 * DAY })

// ---------- deployments ----------
const deployments = []
const deployment = ({ name, description = '', g = myTeam, owner = me, created = 3 * DAY, database: db, stack = 'dhis2-v2' }) => {
    const at = iso(NOW - created)
    const d = { id: id(), createdAt: at, updatedAt: at, userId: owner.id, name, description, groupName: g.name, ttl: 30 * 86400, preset: false, instances: [] }
    const parameters = defaultParameters(stack)
    if (db) Object.assign(parameters, { IMAGE_TAG: { value: '2.42.1' }, IMAGE_REPOSITORY: { value: 'core' }, DATABASE_ID: { value: String(db.id) } })
    d.instances = [
        {
            id: id(),
            createdAt: at,
            updatedAt: at,
            name,
            groupName: g.name,
            stackName: stack,
            Lock: null,
            deploymentId: d.id,
            parameters,
            public: false,
            deployStatus: 'deployed',
            deployedAt: at,
            deployLog: '',
            // proposed: when this instance's data last came from, or went to, its database
            seededAt: at,
        },
    ]
    deployments.push(d)
    return d
}
const instanceOf = (d) => d.instances[0]

deployment({ name: 'colleague-on-main', description: "A colleague's instance on the shared database.", owner: hanne, created: 10 * DAY, database: main })
const myInstance = deployment({ name: 'my-instance', description: 'Yours, on the shared database, with two backups. Start here.', created: 3 * DAY, database: main })
deployment({ name: 'other-team-on-main', description: "In a group you are not in, on your group's shared database.", g: otherTeam, owner: hanne, created: 8 * DAY, database: main })
const colleagueEditing = deployment({ name: 'colleague-editing', description: 'A colleague is editing a shared database from here.', owner: hanne, created: 2 * DAY, database: beingEdited })
deployment({ name: 'beside-an-editor', description: 'Yours, on a database a colleague is editing.', created: 4 * DAY, database: beingEdited })
deployment({ name: 'database-changed', description: 'Yours. Its database changed after you created it.', created: 5 * DAY, database: changedYesterday })
const editingMyCopy = deployment({ name: 'editing-my-copy', description: 'Yours, editing your own copy of main.', created: 2 * DAY, database: myCopy })
deployment({ name: 'other-teams-instance', g: otherTeam, owner: hanne, created: 20 * DAY, database: otherTeams })
deployment({ name: 'no-database', description: 'No database at all.', stack: 'whoami-go' })

// ---------- editing sessions ----------
// proposed: createdAt on the lock, so a session can say how long it has been open
const editing = (db, d, owner, ago) => (db.lock = { databaseId: db.id, instanceId: instanceOf(d).id, userId: owner.id, createdAt: iso(NOW - ago) })
editing(beingEdited, colleagueEditing, hanne, 2 * DAY - HOUR)
editing(myCopy, editingMyCopy, me, 3 * HOUR)

// ---------- backups ----------
// A backup is an ordinary database under backups/<instance>/. proposed: _backupOf, the instance it was taken from.
const stamp = (ms) => iso(ms).slice(0, 16).replace('T', '-').replace(':', '')
const backup = (instanceId, instanceName, ago, owner = me) => {
    const at = NOW - ago
    return database(`backups/${instanceName}/${stamp(at)}.pgc`, { owner, changed: ago, createdAt: iso(at), size: 1503238553 + Math.round(ago / 1000), _backupOf: { instanceId, instanceName } })
}
backup(instanceOf(myInstance).id, 'my-instance', 2 * DAY + 5 * HOUR)
backup(instanceOf(myInstance).id, 'my-instance', 19 * HOUR)
// Its instance was deleted; the backup stays.
backup(0, 'deleted-instance', 45 * DAY, hanne)

// ---------- add-ons ----------
const addOns = database('shared/add-ons.pgc', { owner: hanne, changed: 12 * DAY, description: 'Used by the instances that show add-ons' })

// A dhis2-v2 instance with add-on switches (`dhis2`) and the companion stacks they switch on
// (`companions`: stack name to its parameters and, optionally, `_replicas`). Doris and Glowroot are
// switches only; consumed parameters are left to the server's resolveConsumed.
const deploymentWithAddOns = ({ name, description = '', g = myTeam, owner = me, created = 3 * DAY, database: db, dhis2 = {}, companions = {} }) => {
    const at = iso(NOW - created)
    const d = { id: id(), createdAt: at, updatedAt: at, userId: owner.id, name, description, groupName: g.name, ttl: 30 * 86400, preset: false, instances: [] }
    const instance = (stackName, overrides, extra = {}) => {
        const parameters = defaultParameters(stackName)
        for (const [k, v] of Object.entries(overrides)) parameters[k] = { value: v }
        return { id: id(), createdAt: at, updatedAt: at, name, groupName: g.name, stackName, Lock: null, deploymentId: d.id, parameters, public: false, deployStatus: 'deployed', deployedAt: at, deployLog: '', ...extra }
    }
    d.instances = [
        instance('dhis2-v2', { IMAGE_TAG: '2.42.1', IMAGE_REPOSITORY: 'core', DATABASE_ID: String(db.id), ...dhis2 }, { seededAt: at }),
        ...Object.entries(companions).map(([stackName, { parameters = {}, replicas }]) => instance(stackName, parameters, replicas ? { _replicas: replicas } : {})),
    ]
    deployments.push(d)
    return d
}
const switches = ({ chap = false, pgadmin = false, doris = false, glowroot = false }) => ({ DEPLOY_CHAP: String(chap), ENABLE_PGADMIN: String(pgadmin), ENABLE_DORIS: String(doris), DEPLOY_GLOWROOT: String(glowroot) })
const PGADMIN = { parameters: { PGADMIN_USERNAME: 'admin@example.org', PGADMIN_PASSWORD: 'secret' } }

deploymentWithAddOns({
    name: 'with-chap-and-pgadmin',
    description: 'DHIS2 with CHAP and pgAdmin, files in MinIO.',
    created: 6 * DAY,
    database: addOns,
    dhis2: { ...switches({ chap: true, pgadmin: true }), STORAGE_TYPE: 'minio' },
    companions: { chap: {}, pgadmin: PGADMIN },
})
deploymentWithAddOns({ name: 'with-glowroot', description: 'DHIS2 with Glowroot for performance monitoring.', created: 2 * DAY, database: addOns, dhis2: { ...switches({ glowroot: true }), STORAGE_TYPE: 'minio' } })
deploymentWithAddOns({ name: 'with-doris', description: 'DHIS2 with Doris as the analytics database.', created: 9 * DAY, database: addOns, dhis2: { ...switches({ doris: true }), STORAGE_TYPE: 'minio', DORIS_BACKEND_REPLICAS: '2' } })
deploymentWithAddOns({
    name: 'with-everything',
    description: 'Every add-on, with files in S3.',
    created: DAY,
    database: addOns,
    dhis2: { ...switches({ chap: true, pgadmin: true, doris: true, glowroot: true }), STORAGE_TYPE: 's3', S3_BUCKET: 'im-files-my-team' },
    companions: { chap: {}, pgadmin: PGADMIN },
})
deploymentWithAddOns({
    name: 'chap-in-trouble',
    description: "A colleague's instance whose CHAP worker keeps restarting.",
    owner: hanne,
    created: 4 * DAY,
    database: addOns,
    dhis2: { ...switches({ chap: true }), STORAGE_TYPE: 'minio' },
    companions: { chap: { replicas: { worker: [{ phase: 'Running', ready: false, restarts: 14 }] } } },
})

const notifications = []

export const db = { me, users, groups, clusters, databases, deployments, notifications, stacks: STACKS, ZERO_TIME }
