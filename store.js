export const DESCRIPTOR = Object.freeze({
  name: 'workspace_improve',
  version: 2,
  compatibleVersions: [1],
  tables: [],
  hasGlobal: true,
})

const MAX_DEFERRED_SESSIONS = 10000
const emptyState = () => ({ version: 2, deferredSessionIds: [] })

function normalizeDeferred(value) {
  if (!Array.isArray(value)) throw new Error('工作区改进数据版本不兼容或已损坏，未作修改')
  const deferredSessionIds = [...new Set(value)]
  if (deferredSessionIds.length > MAX_DEFERRED_SESSIONS
    || deferredSessionIds.some(id => typeof id !== 'string' || !id.trim())) {
    throw new Error('工作区改进数据版本不兼容或已损坏，未作修改')
  }
  return deferredSessionIds
}

function normalizeState(saved) {
  if (saved == null) return emptyState()
  if (!saved || typeof saved !== 'object' || Array.isArray(saved)) {
    throw new Error('工作区改进数据版本不兼容或已损坏，未作修改')
  }
  // Version 1 also contained the now-removed Workspace grouping feature. Keep
  // only its deferred Session markers; grouping data is never read or restored.
  if (saved.version === 1) {
    const deferredSessionIds = Object.hasOwn(saved, 'deferredSessionIds')
      ? normalizeDeferred(saved.deferredSessionIds)
      : []
    return { version: 2, deferredSessionIds }
  }
  if (saved.version !== 2) throw new Error('工作区改进数据版本不兼容或已损坏，未作修改')
  return { version: 2, deferredSessionIds: normalizeDeferred(saved.deferredSessionIds) }
}

export class WorkspaceImproveStore {
  static async open(backend) {
    const store = new WorkspaceImproveStore(backend)
    await store.open()
    return store
  }

  constructor(backend) {
    this.backend = backend
    this.unit = null
    this.state = emptyState()
    this.writeChain = Promise.resolve()
    this.closing = false
    this.closePromise = null
  }

  async open() {
    this.unit = await this.backend.kv.open(DESCRIPTOR)
    try {
      const { global: saved } = await this.unit.loadAll()
      this.state = normalizeState(saved)
    } catch (error) {
      await this.unit.close()
      this.unit = null
      throw error
    }
  }

  snapshot() {
    return {
      version: 2,
      deferredSessionIds: [...this.state.deferredSessionIds],
    }
  }

  commit(action) {
    if (this.closing) return Promise.reject(new Error('工作区改进存储正在关闭或已关闭'))
    const operation = this.writeChain.then(async () => {
      const previous = this.state
      const next = action(this.snapshot())
      await this.unit.setGlobal(next)
      this.state = next
      return this.snapshot()
    })
    this.writeChain = operation.catch(() => {})
    return operation
  }

  setSessionDeferred(sessionId, deferred) {
    if (typeof sessionId !== 'string' || !sessionId.trim()) throw new Error('会话 ID 无效')
    if (typeof deferred !== 'boolean') throw new Error('会话标记必须是布尔值')
    return this.commit(state => {
      const ids = new Set(state.deferredSessionIds)
      if (deferred) ids.add(sessionId)
      else ids.delete(sessionId)
      if (ids.size > MAX_DEFERRED_SESSIONS) throw new Error('稍后处理会话数量已达上限')
      return { ...state, deferredSessionIds: [...ids] }
    })
  }

  close() {
    if (this.closePromise) return this.closePromise
    this.closing = true
    this.closePromise = (async () => {
      await this.writeChain
      await this.unit?.close()
      this.unit = null
    })()
    return this.closePromise
  }
}
