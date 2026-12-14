import assert from 'node:assert/strict'
import { readFileSync } from 'node:fs'
import test from 'node:test'
import vm from 'node:vm'

const client = readFileSync(new URL('../client.js', import.meta.url), 'utf8')
const start = client.indexOf('function isMainAgentCompletion')
const end = client.indexOf('function SettingsSwitch')
assert.ok(start >= 0 && end > start)
const { SessionDecoration } = vm.runInNewContext(client.slice(start, end) + ';({ SessionDecoration })', {
  h: (type, props, ...children) => ({ type, props, children }),
  useSyncExternalStore: (subscribe, getSnapshot) => getSnapshot(),
})

const sessionSnapshot = {
  byId: {
    main: { id: 'main' },
    child: { id: 'child', origin: 'subagent', parentSessionId: 'main' },
    side: { id: 'side', origin: 'side', parentSessionId: 'main' },
  },
}
const subscribe = () => () => {}
const store = {
  subscribe,
  getSnapshot: () => ({ deferredSessionIds: [] }),
}
const sessionList = { subscribe, getSnapshot: () => sessionSnapshot }

function render(sessionId, statuses) {
  return SessionDecoration({
    sessionId,
    sessionList,
    store,
    t: key => key,
    useSessionStatus: selector => selector(statuses),
  }).props.className
}

test('a completed subagent cannot complete its running main Session', () => {
  const className = render('main', new Map([
    ['main', { running: true, completionUnread: true }],
    ['child', { running: false, completionUnread: true }],
  ]))
  assert.match(className, /wi-session-running/)
  assert.doesNotMatch(className, /wi-session-completed/)
})

test('subagent running and completion states do not decorate its own title', () => {
  const completed = render('child', new Map([
    ['child', { running: false, completionUnread: true }],
  ]))
  assert.equal(completed, 'wi-session-decoration')

  const running = render('child', new Map([
    ['child', { running: true, completionUnread: false }],
  ]))
  assert.equal(running, 'wi-session-decoration')
})

test('side conversation running and completion states do not decorate a title', () => {
  const completed = render('side', new Map([
    ['side', { running: false, completionUnread: true }],
  ]))
  assert.equal(completed, 'wi-session-decoration')

  const running = render('side', new Map([
    ['side', { running: true, completionUnread: false }],
  ]))
  assert.equal(running, 'wi-session-decoration')
})

test('an unknown main-Agent running state never counts as completed', () => {
  for (const status of [undefined, { completionUnread: true }]) {
    const statuses = new Map(status === undefined ? [] : [['main', status]])
    assert.equal(render('main', statuses), 'wi-session-decoration')
  }
})

test('an explicitly stopped main Session keeps its unread completion style', () => {
  const className = render('main', new Map([
    ['main', { running: false, completionUnread: true }],
  ]))
  assert.match(className, /wi-session-completed/)
  assert.doesNotMatch(className, /wi-session-running/)

  const pending = render('main', new Map([
    ['main', { running: false, completionUnread: true, pendingInteraction: { kind: 'approval' } }],
  ]))
  assert.equal(pending, 'wi-session-decoration')
})
