import { z } from 'zod'
import { createTypertRemoteInfo } from '@deepseek-ai/dsh-typert-protocol/remote-info'

const stateSchema = () => z.object({
  version: z.literal(2),
  deferredSessionIds: z.array(z.string()),
}).strict()
const sessionIdSchema = () => z.string().min(1)
const booleanSchema = () => z.boolean()
const codec = (typeSymbol, create) => ({ mode: 'strict', typeSymbol, create })
const parameter = (name, typeSymbol, create) => ({
  name, wire: name, source: 'json',
  codec: codec(typeSymbol, create),
  strictCodec: codec(typeSymbol, create),
})

const remote = createTypertRemoteInfo({
  package: 'dsh-workspace-improve',
  methods: {
    'workspaceImprove/getState': {
      service: 'workspaceImprove', method: 'getState',
      invocation: { kind: 'direct' }, parameters: [],
      result: codec('dsh-workspace-improve#WorkspaceImproveState', stateSchema),
    },
    'workspaceImprove/setSessionDeferred': {
      service: 'workspaceImprove', method: 'setSessionDeferred',
      invocation: { kind: 'direct' },
      parameters: [
        parameter('sessionId', 'dsh-workspace-improve#SessionId', sessionIdSchema),
        parameter('deferred', 'dsh-workspace-improve#Deferred', booleanSchema),
      ],
      result: codec('dsh-workspace-improve#WorkspaceImproveState', stateSchema),
    },
  },
}, z)

export const TYPERT = {
  package: 'dsh-workspace-improve',
  face: 'host',
  schemas: [],
  get invocations() { return remote.descriptors },
  model: {
    services: [{
      description: 'Persists deferred Session markers for the Workspace improvement plugin.',
      summary: 'Workspace and Session presentation improvements',
      tags: [], key: 'workspaceImprove', exportName: 'WorkspaceImproveService',
      members: [
        { kind: 'method', name: 'getState', signature: "@Remote('getState') getState(): WorkspaceImproveState" },
        { kind: 'method', name: 'setSessionDeferred', signature: "@Remote('setSessionDeferred') setSessionDeferred(sessionId: string, deferred: boolean): Promise<WorkspaceImproveState>" },
      ],
      types: [{
        name: 'WorkspaceImproveState',
        declaration: 'export interface WorkspaceImproveState { version: 2; deferredSessionIds: string[] }',
      }],
    }],
    events: [], objects: [],
  },
}
