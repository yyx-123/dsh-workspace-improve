import { Service } from '@deepseek-ai/cordis'
import { Remote, TypertRemoteService } from '@deepseek-ai/dsh-typert-protocol'
import { WorkspaceImproveStore } from './store.js'

export class WorkspaceImproveService extends TypertRemoteService {
  static inject = ['storage', 'storage.backend.json', 'typert']

  constructor(ctx) {
    super(ctx, 'workspaceImprove')
    this.store = new WorkspaceImproveStore(ctx.storage.backend.get('json'))
    ctx.effect(() => () => this.store.close(), 'workspace-improve.store.close')
  }

  async [Service.init]() {
    await this.store.open()
  }

  getState() { return this.store.snapshot() }
  setSessionDeferred(sessionId, deferred) {
    return this.store.setSessionDeferred(sessionId, deferred)
  }
}

// Stage-3 decorators register instance initializers. Apply them to a lightweight
// object with the Service prototype so the prototype carries the same markers as
// a decorated class, without constructing a second Service or replacing its constructor.
const remoteInitializers = []
for (const [name, method] of [
  ['getState', WorkspaceImproveService.prototype.getState],
  ['setSessionDeferred', WorkspaceImproveService.prototype.setSessionDeferred],
]) {
  Remote(name)(method, {
    kind: 'method', name, static: false, private: false,
    addInitializer(initializer) { remoteInitializers.push(initializer) },
  })
}
const remoteMarkerTarget = Object.create(WorkspaceImproveService.prototype)
for (const initializer of remoteInitializers) initializer.call(remoteMarkerTarget)

export function apply(ctx) {
  ctx.plugin(WorkspaceImproveService)
}
