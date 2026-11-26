import assert from 'node:assert/strict'
import test from 'node:test'
import { WorkspaceImproveStore } from '../store.js'

function memoryBackend(initial = null) {
  let saved = initial ? structuredClone(initial) : null
  let opened = false
  return {
    kv: {
      async open(descriptor) {
        assert.equal(descriptor.name, 'workspace_improve')
        assert.equal(descriptor.version, 2)
        assert.deepEqual(descriptor.compatibleVersions, [1])
        assert.equal(descriptor.hasGlobal, true)
        assert.equal(opened, false, 'one live handle per unit')
        opened = true
        return {
          async loadAll() { return { tables: {}, global: saved } },
          async setGlobal(value) { saved = structuredClone(value) },
          async close() { opened = false },
        }
      },
    },
    read() { return saved },
  }
}

test('deferred Session markers persist across reloads and validate input', async () => {
  const backend = memoryBackend()
  const store = await WorkspaceImproveStore.open(backend)
  await store.setSessionDeferred('session-a', true)
  await store.setSessionDeferred('session-b', true)
  await store.setSessionDeferred('session-a', false)
  await assert.rejects(async () => store.setSessionDeferred('', true), /会话 ID 无效/)
  await assert.rejects(async () => store.setSessionDeferred('session-c', 'yes'), /布尔值/)
  await store.close()
  const reopened = await WorkspaceImproveStore.open(backend)
  assert.deepEqual(reopened.snapshot(), { version: 2, deferredSessionIds: ['session-b'] })
  await reopened.setSessionDeferred('session-b', false)
  assert.deepEqual(reopened.snapshot().deferredSessionIds, [])
  await reopened.close()
})

test('version 1 migrates lazily and preserves only deferred Session markers', async () => {
  const legacy = {
    version: 1,
    groups: [{ id: 'group-a', title: 'Old group' }],
    assignments: { workspace: 'group-a' },
    collapsedGroupIds: ['group-a'],
    deferredSessionIds: ['keep-me', 'keep-me'],
  }
  const backend = memoryBackend(legacy)
  const store = await WorkspaceImproveStore.open(backend)
  assert.deepEqual(store.snapshot(), { version: 2, deferredSessionIds: ['keep-me'] })
  assert.deepEqual(backend.read(), legacy, 'opening must not overwrite legacy data')
  await store.setSessionDeferred('next', true)
  assert.deepEqual(backend.read(), { version: 2, deferredSessionIds: ['keep-me', 'next'] })
  await store.close()
})

test('legacy null markers fail closed while an absent legacy field is empty', async () => {
  const malformed = memoryBackend({ version: 1, deferredSessionIds: null })
  await assert.rejects(WorkspaceImproveStore.open(malformed), /版本不兼容或已损坏/)
  assert.deepEqual(malformed.read(), { version: 1, deferredSessionIds: null })
  const legacy = await WorkspaceImproveStore.open(memoryBackend({ version: 1, groups: [], assignments: {} }))
  assert.deepEqual(legacy.snapshot(), { version: 2, deferredSessionIds: [] })
  await legacy.close()
})

test('unknown versions and malformed current states fail closed without overwriting data', async () => {
  const future = { version: 3, deferredSessionIds: ['future'] }
  const backend = memoryBackend(future)
  await assert.rejects(WorkspaceImproveStore.open(backend), /版本不兼容或已损坏/)
  assert.deepEqual(backend.read(), future)
  const malformed = memoryBackend({ version: 2, deferredSessionIds: null })
  await assert.rejects(WorkspaceImproveStore.open(malformed), /版本不兼容或已损坏/)
  assert.deepEqual(malformed.read(), { version: 2, deferredSessionIds: null })
})

test('failed writes do not publish state and later writes still run', async () => {
  let fail = true
  let saved = null
  const backend = {
    kv: { async open() { return {
      async loadAll() { return { tables: {}, global: null } },
      async setGlobal(value) {
        if (fail) throw new Error('disk full')
        saved = structuredClone(value)
      },
      async close() {},
    } } },
  }
  const store = await WorkspaceImproveStore.open(backend)
  await assert.rejects(store.setSessionDeferred('not-published', true), /disk full/)
  assert.deepEqual(store.snapshot().deferredSessionIds, [])
  fail = false
  await store.setSessionDeferred('saved', true)
  assert.deepEqual(saved, { version: 2, deferredSessionIds: ['saved'] })
  await store.close()
})

test('close drains accepted writes, rejects later commits, and is idempotent', async () => {
  let saved = null
  let closed = false
  const backend = {
    kv: { async open() { return {
      async loadAll() { return { tables: {}, global: null } },
      async setGlobal(value) {
        await new Promise(resolve => setImmediate(resolve))
        assert.equal(closed, false)
        saved = structuredClone(value)
      },
      async close() { closed = true },
    } } },
  }
  const store = await WorkspaceImproveStore.open(backend)
  const accepted = store.setSessionDeferred('accepted', true)
  const closing = store.close()
  assert.strictEqual(store.close(), closing)
  await assert.rejects(store.setSessionDeferred('too-late', true), /正在关闭或已关闭/)
  await accepted
  await closing
  assert.equal(closed, true)
  assert.deepEqual(saved, { version: 2, deferredSessionIds: ['accepted'] })
})
