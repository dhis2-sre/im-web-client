import type { Group, StackEndpoint, Stack } from '../types/index.ts'

export const ownEndpoint = (stack: Stack | undefined) => stack?.endpoints?.find((endpoint) => !endpoint.when)

export const endpointUrl = (group: Group, name: string, endpoint?: StackEndpoint) => `https://${group.hostname}/${name}${endpoint?.pathSuffix ?? ''}`
