export type Dhis2StackName = 'pgadmin' | 'chap' | 'dhis2-v2'

export const DATABASE_ID = 'DATABASE_ID'
export const FLYWAY_MIGRATE_OUT_OF_ORDER = 'FLYWAY_MIGRATE_OUT_OF_ORDER'
export const FLYWAY_REPAIR_BEFORE_MIGRATION = 'FLYWAY_REPAIR_BEFORE_MIGRATION'
export const ENABLE_QUERY_LOGGING = 'ENABLE_QUERY_LOGGING'
export const IMAGE_REPOSITORY = 'IMAGE_REPOSITORY'
export const IMAGE_TAG = 'IMAGE_TAG'
export const WORKER_IMAGE_TAG = 'WORKER_IMAGE_TAG'
export const IMAGE_PULL_POLICY = 'IMAGE_PULL_POLICY'
export const STORAGE_TYPE = 'STORAGE_TYPE'
export const SAME_SITE_COOKIES = 'SAME_SITE_COOKIES'
export const DEPLOY_CHAP = 'DEPLOY_CHAP'
export const ENABLE_DORIS = 'ENABLE_DORIS'
export const ENABLE_PGADMIN = 'ENABLE_PGADMIN'
export const ALLOW_SUSPEND = 'ALLOW_SUSPEND'
export const DEPLOY_GLOWROOT = 'DEPLOY_GLOWROOT'
export const PGADMIN_USERNAME = 'PGADMIN_USERNAME'
export const PGADMIN_PASSWORD = 'PGADMIN_PASSWORD'
/* The label the form gives a parameter in place of the stack's display name. */
export const PARAMETER_LABELS: Record<string, string> = { [PGADMIN_USERNAME]: 'pgAdmin Login email' }
export const CUSTOM_DHIS2_CONFIG = 'CUSTOM_DHIS2_CONFIG'
export const PRIVATE_IMAGE_REPOSITORIES = new Set(['ghcr.io/dhis2/core-embargoed'])
