import assert from 'node:assert/strict'
import { readFileSync } from 'node:fs'
import test from 'node:test'
import vm from 'node:vm'

const source = readFileSync(new URL('../client.js', import.meta.url), 'utf8')

function makeNode(tag) {
  const node = {
    tagName: tag,
    children: [],
    style: {},
    parentNode: null,
    isConnected: false,
    textContent: '',
    onclick: null,
    setAttribute() {},
    appendChild(child) {
      child.parentNode = node
      node.children.push(child)
      return child
    },
    insertBefore(child) {
      child.parentNode = node
      node.children.unshift(child)
      return child
    },
    removeChild(child) {
      node.children = node.children.filter(entry => entry !== child)
      child.parentNode = null
      return child
    },
    querySelector: () => null,
    querySelectorAll: () => [],
    contains: () => false,
  }
  Object.defineProperty(node, 'firstElementChild', { get: () => node.children[0] ?? null })
  return node
}

// The plugin is a browser module: it reads window.__ModuleLoader__.load and builds
// its own DOM. Loading it in a VM keeps the real startup path (apply) under test
// instead of re-stating its behaviour in a second copy.
function loadClient() {
  const style = makeNode('style')
  const head = {
    appendChild(child) {
      child.parentNode = head
      child.isConnected = true
      return child
    },
  }
  const document = {
    head,
    body: makeNode('body'),
    createElement: tag => (tag === 'style' ? style : makeNode(tag)),
    createElementNS: (namespace, tag) => makeNode(tag),
    querySelector: () => null,
    querySelectorAll: () => [],
  }
  const warnings = []
  const sandbox = {
    document,
    window: { __ModuleLoader__: { load(entry) { sandbox.entry = entry } } },
    MutationObserver: class { observe() {} disconnect() {} },
    requestAnimationFrame: callback => { callback(); return 1 },
    cancelAnimationFrame: () => {},
    Element: class {},
    console: { warn: (...args) => warnings.push(args.join(' ')), error: () => {}, log: () => {} },
  }
  vm.runInNewContext(source, sandbox)
  const react = { createElement: () => null, useSyncExternalStore: () => ({}) }
  const plugin = sandbox.entry.factory(name => {
    if (name === 'react') return react
    throw new Error('unavailable: ' + name)
  })
  return { plugin, style, warnings }
}

function createHarness(options = {}) {
  const events = []
  const slots = []
  const notifications = []
  const effects = []
  const statuses = options.statuses || new Map([['s1', { running: false, completionUnread: true }]])
  const subscribe = () => () => {}
  const state = { version: 2, deferredSessionIds: options.deferred || [] }
  // DSH 0.3.0-rc.1 and later publish the status table as the nested Cordis
  // service `uiSession.sessionStatus`: reading it without injecting it throws,
  // and it may still be loading when the plugin installs.
  const nested = options.nestedStatus === true ? { getSnapshot: () => statuses, subscribe } : undefined
  const nestedActive = options.nestedStatus === true && options.statusActive === true
  let waitingStatus
  const host = {
    getState: async () => {
      if (options.hostFails === true) throw new Error('Host unavailable')
      return { ok: true, value: state }
    },
    setSessionDeferred: async () => ({ ok: true, value: state }),
  }
  const ctx = {
    get: name => (name === 'uiSession.sessionStatus' && nestedActive ? nested : undefined),
    locale: { register: () => () => {}, bind: () => key => key },
    slots: {
      inject(name, produce) {
        const dispose = produce()
        return () => dispose?.()
      },
      register(definition) {
        slots.push(`${definition.name}:${definition.id ?? definition.key ?? ''}`)
        return () => {}
      },
    },
    effect(execute) {
      effects.push(execute())
      return async () => {}
    },
    contextMenus: {
      register() {
        if (options.duplicateMenu === true) throw new Error('Duplicate menu contribution: session/workspace-improve.deferred')
        return () => {}
      },
      notify(message, success) { notifications.push({ message, success }) },
    },
    remote: {
      $mount() {
        events.push('mount')
        if (options.mountPending !== undefined) return options.mountPending
        return Promise.resolve(async () => { events.push('unmount') })
      },
    },
    plugin(definition) {
      events.push('plugin')
      const childCtx = {
        get: name => (name === 'uiSession.sessionStatus' ? nested : host),
        plugin: child => ctx.plugin(child),
      }
      const fiber = {
        disposed: false,
        async await() { await definition.apply(childCtx) },
        async dispose() {
          fiber.disposed = true
          events.push('fiber:dispose')
        },
      }
      // A fiber that waits for a service applies once that service is active;
      // the plugin never awaits such a fiber.
      if (definition.inject?.includes('uiSession.sessionStatus') === true) {
        waitingStatus = () => definition.apply(childCtx)
      }
      return fiber
    },
    workspaces: {
      list: {
        getSnapshot: () => ({ items: [{ workspaceId: 'w1', sessionIds: ['s1'] }], archivedSessionIds: [] }),
        subscribe,
      },
    },
    sessions: { list: { getSnapshot: () => ({ byId: { s1: { id: 's1' } } }), subscribe } },
    uiSession: options.nestedStatus === true
      ? { get sessionStatus() { throw new Error('cannot get property "uiSession.sessionStatus" without inject') } }
      : { sessionStatus: { getSnapshot: () => statuses, subscribe } },
  }
  return {
    ctx,
    events,
    slots,
    notifications,
    activateStatus() { waitingStatus?.() },
    async unload() {
      for (const dispose of [...effects].reverse()) await dispose()
    },
  }
}

test('apply waits for the Remote mount and the namespace fiber before it resolves', async () => {
  const { plugin, style } = loadClient()
  const harness = createHarness()
  await plugin.apply(harness.ctx)

  assert.deepEqual(harness.events.slice(0, 2), ['mount', 'plugin'])
  assert.ok(harness.slots.includes('sidebar.session.row.trailing:workspace-improve-state'))
  assert.ok(harness.slots.includes('settings.section:workspace-improve'))
  assert.ok(style.isConnected)
  // The two user-visible results: a completed title colour and a folded badge.
  assert.match(style.textContent, /:has\(\.wi-session-completed\)/);
  assert.match(style.textContent, /--dsw-alias-state-success-primary/)
  assert.match(style.textContent, /data-row-key="workspace:w1"\]\[aria-expanded="false"\]/)
})

test('a nested sessionStatus service is attached once it becomes active', async () => {
  const { plugin, style } = loadClient()
  const harness = createHarness({ nestedStatus: true })
  await plugin.apply(harness.ctx)

  // The service is still loading: the row decorations exist, a folded badge
  // cannot, and nothing failed.
  assert.match(style.textContent, /:has\(\.wi-session-completed\)/)
  assert.doesNotMatch(style.textContent, /data-row-key="workspace:w1"\]\[aria-expanded="false"\]/)
  assert.equal(harness.notifications.length, 0)

  harness.activateStatus()
  assert.match(style.textContent, /--dsw-alias-state-success-primary/)
  assert.match(style.textContent, /data-row-key="workspace:w1"\]\[aria-expanded="false"\]/)
})

test('an already active nested sessionStatus service is attached directly', async () => {
  const { plugin, style } = loadClient()
  const harness = createHarness({ nestedStatus: true, statusActive: true })
  await plugin.apply(harness.ctx)

  assert.match(style.textContent, /data-row-key="workspace:w1"\]\[aria-expanded="false"\]/)
  assert.equal(harness.notifications.length, 0)
})

test('a refused menu contribution no longer takes the row markers down', async () => {
  const { plugin, warnings } = loadClient()
  const harness = createHarness({ duplicateMenu: true })
  await plugin.apply(harness.ctx)

  assert.ok(harness.slots.includes('sidebar.session.row.trailing:workspace-improve-state'))
  assert.equal(harness.notifications.length, 0)
  assert.equal(warnings.length, 1)
  assert.match(warnings[0], /Duplicate menu contribution/)
})

test('a Host that refuses the marker state still gets the row markers', async () => {
  const { plugin, style, warnings } = loadClient()
  const harness = createHarness({ hostFails: true })
  await plugin.apply(harness.ctx)

  assert.ok(harness.slots.includes('sidebar.session.row.trailing:workspace-improve-state'))
  assert.match(style.textContent, /--dsw-alias-state-success-primary/)
  assert.equal(warnings.length, 1)
  assert.match(warnings[0], /deferred state unavailable/)
})

test('a teardown during the mount releases the mount it never saw', async () => {
  const { plugin } = loadClient()
  let releaseMount
  const mountPending = new Promise(resolve => { releaseMount = resolve })
  const harness = createHarness({ mountPending })
  const installing = plugin.apply(harness.ctx)

  await harness.unload()
  releaseMount(async () => { harness.events.push('unmount') })
  await installing

  assert.ok(harness.events.includes('unmount'))
  assert.ok(!harness.events.includes('fiber:dispose'))
})
