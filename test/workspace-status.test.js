import assert from 'node:assert/strict'
import { readFileSync } from 'node:fs'
import test from 'node:test'
import vm from 'node:vm'

const client = readFileSync(new URL('../client.js', import.meta.url), 'utf8')
const start = client.indexOf('function rowKeySelector')
const end = client.indexOf('function SessionDecoration')
assert.ok(start >= 0 && end > start)
const { workspaceStatusCss } = vm.runInNewContext(
  client.slice(start, end) + ';({ workspaceStatusCss })',
  {},
)

const workspaces = () => ({
  items: [{ workspaceId: 'workspace-a', sessionIds: ['done', 'later', 'fork', 'review'] }],
  archivedSessionIds: [],
})
const sessions = {
  byId: {
    done: { id: 'done' },
    later: { id: 'later' },
    fork: { id: 'fork', parentSessionId: 'done' },
    review: { id: 'review', origin: 'subagent', parentSessionId: 'done' },
  },
}

test('collapsed Workspace aggregates unread, deferred and running states of row Sessions', () => {
  const css = workspaceStatusCss(workspaces(), sessions, ['later'], new Map([
    ['done', { running: false, completionUnread: true }],
    ['fork', { running: true, completionUnread: false }],
  ]))
  assert.match(css, /workspace:workspace-a/)
  assert.match(css, /\[aria-expanded="false"\]/)
  assert.doesNotMatch(css, /\[aria-expanded="true"\]/)
  assert.match(css, /wi-workspace-spin/)
  assert.match(css, /content:'◷'/)
  assert.match(css, /--dsw-alias-state-success-primary/)
  assert.match(css, /:focus-within/)
  assert.match(css, /@media\(hover:hover\)/)
})

test('regenerating CSS follows running to completed transitions and marker removal', () => {
  const running = workspaceStatusCss(workspaces(), sessions, [], new Map([
    ['fork', { running: true, completionUnread: false }],
  ]))
  assert.match(running, /wi-workspace-spin/)
  assert.doesNotMatch(running, /--dsw-alias-state-success-primary/)

  // One preference turns off both kinds of running motion.
  const still = workspaceStatusCss(workspaces(), sessions, [], new Map([
    ['fork', { running: true, completionUnread: false }],
  ]), undefined, false)
  assert.doesNotMatch(still, /animation:wi-workspace-spin/)
  assert.doesNotMatch(still, /prefers-reduced-motion/)
  assert.match(still, /border-radius:50%/)

  const completed = workspaceStatusCss(workspaces(), sessions, [], new Map([
    ['fork', { running: false, completionUnread: true }],
  ]))
  assert.doesNotMatch(completed, /wi-workspace-spin/)
  assert.match(completed, /--dsw-alias-state-success-primary/)

  assert.equal(workspaceStatusCss(workspaces(), sessions, [], new Map()), '')
})

test('an unknown running state never creates a completed Workspace badge', () => {
  const css = workspaceStatusCss(workspaces(), sessions, [], new Map([
    ['done', { completionUnread: true }],
  ]))
  assert.equal(css, '')
})

test('archived, blank and pending-interaction Sessions do not create stale badges', () => {
  const snapshot = {
    items: [{ workspaceId: 'workspace-a', sessionIds: ['archived', 'blank', 'pending'] }],
    archivedSessionIds: ['archived'],
  }
  const byId = {
    archived: { id: 'archived' },
    blank: { id: 'blank', blank: true },
    pending: { id: 'pending' },
  }
  const css = workspaceStatusCss(snapshot, { byId }, ['archived', 'blank'], new Map([
    ['archived', { running: true }],
    ['blank', { completionUnread: true }],
    ['pending', { running: false, completionUnread: true, pendingInteraction: true }],
  ]))
  assert.equal(css, '')
})

// A subagent Session has no row of its own: the browser never shows its
// completion, and nothing but its own row could ever clear the flag. A side
// conversation has no row either.
test('subagent Sessions and unknown ids never raise a Workspace badge', () => {
  const css = workspaceStatusCss(workspaces(), sessions, ['review'], new Map([
    ['review', { running: false, completionUnread: true }],
    ['ghost', { running: false, completionUnread: true }],
  ]))
  assert.equal(css, '')

  assert.equal(workspaceStatusCss(workspaces(), sessions, [], new Map([
    ['review', { running: true }],
  ])), '')
})

test('side conversations never raise a Workspace badge', () => {
  const snapshot = { items: [{ workspaceId: 'workspace-a', sessionIds: ['side'] }], archivedSessionIds: [] }
  const byId = { side: { id: 'side', origin: 'side', parentSessionId: 'done' } }
  assert.equal(workspaceStatusCss(snapshot, { byId }, ['side'], new Map([
    ['side', { running: false, completionUnread: true }],
  ])), '')
  assert.equal(workspaceStatusCss(snapshot, { byId }, [], new Map([
    ['side', { running: true }],
  ])), '')
})

test('Workspace ids are escaped and all generated badges are noninteractive', () => {
  const snapshot = { items: [{ workspaceId: 'a"b', sessionIds: ['done'] }], archivedSessionIds: [] }
  const css = workspaceStatusCss(snapshot, { byId: { done: { id: 'done' } } }, ['done'], new Map())
  assert.ok(css.includes('[data-row-key="workspace:a\\"b"]'))
  assert.match(css, /pointer-events:none/)
  assert.doesNotMatch(css, /addEventListener|collapsedGroupIds|groups|settings\.plugins\.tab/)
})
