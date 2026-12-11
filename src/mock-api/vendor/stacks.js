// Hand-translated from im-manager/pkg/stack/*.go (dhis2_v2.go, pgadmin.go, chap.go, whoami.go).
// If the backend changes its stack definitions, update this file to match — see README.

const p = (parameterName, priority, displayName, defaultValue, extra = {}) => ({
    parameterName,
    displayName,
    ...(defaultValue === undefined ? {} : { defaultValue }),
    consumed: false,
    priority,
    sensitive: false,
    ...extra,
})
const S = { sensitive: true }
const group = (name, title, when, params) => ({ name, title, when, params })

const build = (name, groups, { companions = [], requires = [] } = {}) => ({
    name,
    parameters: groups.flatMap((g) => g.params.map((param) => (g.name ? { ...param, group: g.name } : param))),
    parameterGroups: groups.filter((g) => g.name).map(({ name, title, when }) => (when ? { name, title, when } : { name, title })),
    requires,
    companions,
})

const when = (parameter, equals) => ({ parameter, equals })

const dhis2v2 = build(
    'dhis2-v2',
    [
        group('dhis2', 'DHIS2 core', undefined, [
            p('IMAGE_TAG', 1, 'Image tag', '2.40.2'),
            p('IMAGE_REPOSITORY', 2, 'Image repository', 'core'),
            p('IMAGE_PULL_POLICY', 3, 'Image pull policy', 'IfNotPresent'),
            p('STORAGE_TYPE', 10, 'Filestore', 'minio', {
                immutableReason:
                    "the instance's existing files would stay behind in the old filestore",
            }),
            p('DHIS2_HOME', 17, 'DHIS2 home directory (DHIS2_HOME)', '/opt/dhis2'),
            p('FLYWAY_MIGRATE_OUT_OF_ORDER', 18, 'Flyway migrate out of order', 'false'),
            p('FLYWAY_REPAIR_BEFORE_MIGRATION', 19, 'Flyway repair before migration', 'false'),
            p('CORE_RESOURCES_REQUESTS_CPU', 20, 'CPU request', '250m'),
            p('CORE_RESOURCES_REQUESTS_MEMORY', 21, 'Memory request', '1500Mi'),
            p('MIN_READY_SECONDS', 24, 'Minimum ready seconds', '5'),
            p('LIVENESS_PROBE_TIMEOUT_SECONDS', 25, 'Liveness probe timeout (seconds)', '1'),
            p('READINESS_PROBE_TIMEOUT_SECONDS', 26, 'Readiness probe timeout (seconds)', '1'),
            p('STARTUP_PROBE_FAILURE_THRESHOLD', 27, 'Startup probe failure threshold', '26'),
            p('STARTUP_PROBE_PERIOD_SECONDS', 28, 'Startup probe period (seconds)', '5'),
            p('CHART_VERSION', 29, 'Helm chart version', '1.3.0'),
            p('JAVA_OPTS', 30, 'Java options (JAVA_OPTS)', ' '),
            p('ENABLE_QUERY_LOGGING', 31, 'Enable query logging', 'false'),
            p('SAME_SITE_COOKIES', 32, 'SameSite cookies', 'lax'),
            p('CUSTOM_DHIS2_CONFIG', 33, 'Custom dhis.conf (added at the top)', ' ', S),
            p('GOOGLE_AUTH_PROJECT_ID', 34, 'Google auth project ID', ' ', S),
            p('GOOGLE_AUTH_PRIVATE_KEY', 35, 'Google auth private key', ' ', S),
            p('GOOGLE_AUTH_PRIVATE_KEY_ID', 36, 'Google auth private key ID', ' ', S),
            p('GOOGLE_AUTH_CLIENT_EMAIL', 37, 'Google auth client email', ' ', S),
            p('GOOGLE_AUTH_CLIENT_ID', 38, 'Google auth client ID', ' ', S),
            p('DEPLOY_CHAP', 39, 'Deploy CHAP', 'false'),
            p('ENABLE_DORIS', 40, 'Use Doris as the analytics database', 'false'),
            p('ENABLE_PGADMIN', 56, 'Deploy pgAdmin', 'false'),
            p('ALLOW_SUSPEND', 57, 'Allow the application to be suspended', 'true'),
            p('DEPLOY_GLOWROOT', 58, 'Deploy Glowroot', 'false'),
        ]),
        group('db', 'PostgreSQL', undefined, [
            p('DATABASE_ID', 4, 'Database', undefined, {
                required: true,
                immutableReason:
                    "it's only copied into the instance on the first deploy",
            }),
            p('DATABASE_NAME', 5, 'Database name', 'dhis2'),
            p('DATABASE_PASSWORD', 6, 'Database password', 'dhis', S),
            p('DATABASE_SIZE', 7, 'Database size', '20Gi'),
            p('DATABASE_USERNAME', 8, 'Database username', 'dhis', S),
            p('DB_RESOURCES_REQUESTS_CPU', 22, 'CPU request', '250m'),
            p('DB_RESOURCES_REQUESTS_MEMORY', 23, 'Memory request', '1Gi'),
        ]),
        group('minio', 'Filestore: MinIO', when('STORAGE_TYPE', 'minio'), [p('MINIO_STORAGE_SIZE', 11, 'Storage size', '8Gi')]),
        group('s3', 'Filestore: S3', when('STORAGE_TYPE', 's3'), [
            p('S3_BUCKET', 13, 'Bucket', 'dhis2'),
            p('S3_REGION', 14, 'Region', 'eu-west-1', S),
            p('S3_IDENTITY', 15, 'Identity', '-', S),
            p('S3_SECRET', 16, 'Secret', '-', S),
        ]),
        group('doris-fe', 'Doris frontend', when('ENABLE_DORIS', 'true'), [
            p('DORIS_FRONTEND_VERSION', 41, 'Doris version', '4.0.8'),
            p('DORIS_DATABASE', 42, 'Database name', 'dhis2'),
            p('DORIS_USERNAME', 43, 'Username', 'dhis2', S),
            p('DORIS_PASSWORD', 44, 'Password', 'dhis2', S),
            p('DORIS_FRONTEND_REPLICAS', 45, 'Replicas', '1'),
            p('DORIS_FRONTEND_RESOURCES_REQUESTS_CPU', 46, 'CPU request', '1'),
            p('DORIS_FRONTEND_RESOURCES_REQUESTS_MEMORY', 47, 'Memory request', '8Gi'),
            p('DORIS_FRONTEND_RESOURCES_LIMITS_CPU', 48, 'CPU limit', '4'),
            p('DORIS_FRONTEND_RESOURCES_LIMITS_MEMORY', 49, 'Memory limit', '16Gi'),
        ]),
        group('doris-be', 'Doris backend', when('ENABLE_DORIS', 'true'), [
            p('DORIS_BACKEND_VERSION', 50, 'Doris version', '4.0.8'),
            p('DORIS_BACKEND_REPLICAS', 51, 'Replicas', '1'),
            p('DORIS_BACKEND_RESOURCES_REQUESTS_CPU', 52, 'CPU request', '1'),
            p('DORIS_BACKEND_RESOURCES_REQUESTS_MEMORY', 53, 'Memory request', '8Gi'),
            p('DORIS_BACKEND_RESOURCES_LIMITS_CPU', 54, 'CPU limit', '4'),
            p('DORIS_BACKEND_RESOURCES_LIMITS_MEMORY', 55, 'Memory limit', '16Gi'),
        ]),
        group('filesystem', 'Filestore: filesystem', when('STORAGE_TYPE', 'filesystem'), [p('FILESYSTEM_VOLUME_SIZE', 12, 'Volume size', '8Gi')]),
    ],
    {
        companions: [
            { name: 'chap', when: when('DEPLOY_CHAP', 'true') },
            { name: 'pgadmin', when: when('ENABLE_PGADMIN', 'true') },
        ],
    }
)

const pgadmin = build('pgadmin', [
    group('pgadmin', 'pgAdmin', undefined, [
        p('PGADMIN_USERNAME', 1, 'Login email', undefined, { ...S, required: true }),
        p('PGADMIN_PASSWORD', 2, 'Login password', undefined, { ...S, required: true }),
        p('CHART_VERSION', 3, 'Helm chart version', '1.33.3'),
        p('DATABASE_HOSTNAME', 0, 'Database hostname', undefined, { consumed: true }),
        p('DATABASE_NAME', 0, 'Database name', undefined, { consumed: true }),
        p('DATABASE_USERNAME', 0, 'Database username', undefined, { consumed: true, sensitive: true }),
    ]),
])

const whoami = build('whoami-go', [
    group(undefined, undefined, undefined, [
        p('IMAGE_TAG', 1, 'Image tag', '0.6.0'),
        p('IMAGE_REPOSITORY', 2, 'Image repository', 'whoami-go'),
        p('IMAGE_PULL_POLICY', 3, 'Image pull policy', 'IfNotPresent'),
        p('REPLICA_COUNT', 4, 'Replicas', '1'),
        p('CHART_VERSION', 5, 'Helm chart version', '0.9.0'),
    ]),
])

const chap = build('chap', [
    group('api', 'CHAP API', undefined, [
        p('IMAGE_TAG', 1, 'Image tag', 'v2.1.0'),
        p('IMAGE_PULL_POLICY', 2, 'Image pull policy', 'IfNotPresent'),
        p('CHART_VERSION', 3, 'Helm chart version', '1.1.0'),
        p('DHIS2_REGISTER', 4, 'Register as a route in DHIS2', 'true'),
    ]),
    group('worker', 'CHAP worker', undefined, [
        p('WORKER_IMAGE_TAG', 13, 'Image tag', 'v2.1.0'),
        p('WORKER_IMAGE_PULL_POLICY', 14, 'Image pull policy', 'IfNotPresent'),
    ]),
    group('register', 'DHIS2 registration', when('DHIS2_REGISTER', 'true'), [
        p('DHIS2_USERNAME', 5, 'DHIS2 username', 'system'),
        p('DHIS2_PASSWORD', 6, 'DHIS2 password', 'System123', S),
    ]),
    group('db', 'PostgreSQL', undefined, [
        p('DATABASE_NAME', 7, 'Database name', 'chap_core'),
        p('DATABASE_PASSWORD', 8, 'Database password', 'chap', S),
        p('DATABASE_SIZE', 9, 'Database size', '10Gi'),
        p('DATABASE_VERSION', 10, 'PostgreSQL version', '17'),
    ]),
    group('valkey', 'Valkey', undefined, [
        p('REDIS_PASSWORD', 11, 'Password', 'chap', S),
        p('REDIS_STORAGE_SIZE', 12, 'Storage size', '10Gi'),
    ]),
])

// As im-manager#1847: a level on every parameter, and the type and allowed values its validator decides.
const PRIMARY = {
    'dhis2-v2': ['DATABASE_ID', 'DATABASE_SIZE', 'DORIS_BACKEND_VERSION', 'DORIS_FRONTEND_VERSION', 'FILESYSTEM_VOLUME_SIZE', 'IMAGE_REPOSITORY', 'IMAGE_TAG', 'MINIO_STORAGE_SIZE', 'S3_BUCKET', 'S3_IDENTITY', 'S3_REGION', 'S3_SECRET', 'STORAGE_TYPE'],
    chap: ['DATABASE_SIZE', 'DHIS2_PASSWORD', 'DHIS2_REGISTER', 'DHIS2_USERNAME', 'IMAGE_TAG', 'WORKER_IMAGE_TAG'],
    pgadmin: ['PGADMIN_PASSWORD', 'PGADMIN_USERNAME'],
    'whoami-go': ['IMAGE_REPOSITORY', 'IMAGE_TAG'],
}
const SWITCHES = new Set(['FLYWAY_MIGRATE_OUT_OF_ORDER', 'FLYWAY_REPAIR_BEFORE_MIGRATION', 'ENABLE_QUERY_LOGGING', 'DEPLOY_CHAP', 'ENABLE_DORIS', 'ENABLE_PGADMIN', 'ALLOW_SUSPEND', 'DEPLOY_GLOWROOT', 'DHIS2_REGISTER'])
const PULL_POLICIES = ['Always', 'Never', 'IfNotPresent']
// The add-ons, named and described as im-manager names them.
const ADD_ONS = {
    DEPLOY_CHAP: ['CHAP', 'Climate and health modelling for DHIS2.'],
    ENABLE_DORIS: ['Doris', 'A separate database for analytics.'],
    ENABLE_PGADMIN: ['pgAdmin', "Web console for the instance's database."],
    DEPLOY_GLOWROOT: ['Glowroot', 'Performance monitoring for DHIS2.'],
}
const CHOICES = { SAME_SITE_COOKIES: ['strict', 'lax', 'none'], STORAGE_TYPE: ['minio', 's3', 'filesystem'], IMAGE_PULL_POLICY: PULL_POLICIES, WORKER_IMAGE_PULL_POLICY: PULL_POLICIES }
for (const stack of [dhis2v2, pgadmin, whoami, chap]) {
    for (const x of stack.parameters) {
        x.level = PRIMARY[stack.name]?.includes(x.parameterName) ? 'primary' : 'advanced'
        if (SWITCHES.has(x.parameterName)) Object.assign(x, { type: 'boolean', allowedValues: ['true', 'false'] })
        else if (CHOICES[x.parameterName]) x.allowedValues = CHOICES[x.parameterName]
        if (stack === dhis2v2 && ADD_ONS[x.parameterName]) Object.assign(x, { addOn: true, displayName: ADD_ONS[x.parameterName][0], description: ADD_ONS[x.parameterName][1] })
    }
}

export const STACKS = [dhis2v2, pgadmin, whoami, chap]

// Components each stack reports from GET /deployments/:id/components. Every component supports
// restart/restartReplica/logs; `extra` adds capabilities, optionally gated on a parameter.
export const STACK_COMPONENTS = {
    'dhis2-v2': [
        { name: 'dhis2', containers: ['dhis2'], extra: [{ op: 'filestoreBackup', unless: when('STORAGE_TYPE', 'minio') }] },
        { name: 'db', containers: ['postgres'], extra: [{ op: 'databaseSave' }, { op: 'reset' }] },
        { name: 'minio', containers: ['minio'], when: when('STORAGE_TYPE', 'minio'), extra: [{ op: 'filestoreBackup' }] },
        { name: 'doris-fe', containers: ['fe'], when: when('ENABLE_DORIS', 'true') },
        { name: 'doris-be', containers: ['be'], when: when('ENABLE_DORIS', 'true') },
    ],
    pgadmin: [{ name: 'pgadmin', containers: ['pgadmin4'] }],
    'whoami-go': [{ name: 'whoami', containers: ['whoami-go'] }],
    chap: [
        { name: 'api', containers: ['chap-api'] },
        { name: 'worker', containers: ['chap-worker'] },
        { name: 'register', containers: ['register'], when: when('DHIS2_REGISTER', 'true') },
        { name: 'db', containers: ['postgres'] },
        { name: 'valkey', containers: ['valkey'] },
    ],
}

export const SENSITIVE = Object.fromEntries(
    [dhis2v2, pgadmin, whoami, chap].map((s) => [s.name, new Set(s.parameters.filter((x) => x.sensitive).map((x) => x.parameterName))])
)

export const defaultParameters = (stackName) => {
    const stack = STACKS.find((s) => s.name === stackName)
    return Object.fromEntries(stack.parameters.filter((x) => !x.consumed).map((x) => [x.parameterName, { value: x.defaultValue ?? '' }]))
}
