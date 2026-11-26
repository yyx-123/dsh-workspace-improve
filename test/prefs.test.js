import assert from 'node:assert/strict'
import { readFileSync } from 'node:fs'
import test from 'node:test'
import vm from 'node:vm'

const client = readFileSync(new URL('../client.js', import.meta.url), 'utf8')
const start = client.indexOf('const style = document.createElement')
const end = client.indexOf('function errorMessage')
assert.ok(start >= 0 && end > start)
// The slice starts at the row selectors because the generated sheet interpolates
// them, and it stops before the Remote helpers because nothing here needs them.
const sandbox = {
  document: {
    createElement: () => ({ setAttribute() {} }),
    head: { appendChild() {} },
  },
  Element: class Element {},
}
const { defaultPrefs, normalizeColor, normalizePrefs, createPrefsStore, presentationCss } = vm.runInNewContext(
  client.slice(start, end) + ';({ defaultPrefs, normalizeColor, normalizePrefs, createPrefsStore, presentationCss })',
  sandbox,
)

// Values built inside the VM carry another Object.prototype, so compare data.
const plain = value => JSON.parse(JSON.stringify(value))

function memoryStorage(initial) {
  const values = new Map(initial === undefined ? [] : [['dsh-workspace-improve:prefs', initial]])
  return {
    values,
    getItem: key => (values.has(key) ? values.get(key) : null),
    setItem: (key, value) => { values.set(key, value) },
  }
}

test('absent and malformed preferences fall back to the shipped defaults', () => {
  assert.deepEqual(createPrefsStore().getSnapshot(), defaultPrefs())
  assert.deepEqual(plain(normalizePrefs(null)), { version: 1, completedColor: 'success', completedBold: true, runningAnimation: true })
  assert.equal(normalizePrefs({ completedColor: 'chartreuse' }).completedColor, 'success')
  assert.equal(normalizePrefs({ completedBold: 'yes' }).completedBold, true)
  assert.equal(normalizePrefs({ runningAnimation: 0 }).runningAnimation, true)

  const storage = memoryStorage('{not json')
  assert.deepEqual(createPrefsStore(storage).getSnapshot(), defaultPrefs())
})

test('colours accept a preset id or a lower-case hex value only', () => {
  assert.equal(normalizeColor(' Brand '), 'brand')
  assert.equal(normalizeColor('#A1B2C3'), '#a1b2c3')
  assert.equal(normalizeColor('#12345'), 'success')
  assert.equal(normalizeColor(7), 'success')
  assert.equal(normalizeColor(undefined), 'success')
})

test('a change persists, notifies once and survives a reload', () => {
  const storage = memoryStorage()
  const store = createPrefsStore(storage)
  let calls = 0
  const unsubscribe = store.subscribe(() => { calls += 1 })
  store.patch({ completedColor: 'warn', completedBold: false })
  assert.equal(calls, 1)
  assert.equal(store.getSnapshot().completedColor, 'warn')
  assert.equal(store.getSnapshot().completedBold, false)
  assert.equal(JSON.parse(storage.values.get('dsh-workspace-improve:prefs')).completedColor, 'warn')
  assert.deepEqual(createPrefsStore(storage).getSnapshot(), store.getSnapshot())

  unsubscribe()
  store.patch({ completedColor: 'brand' })
  assert.equal(calls, 1)
  assert.equal(store.getSnapshot().completedColor, 'brand')
})

test('a refused write keeps the choice for this session', () => {
  const storage = { getItem: () => null, setItem: () => { throw new Error('quota') } }
  const store = createPrefsStore(storage)
  assert.throws(() => storage.setItem('x', 'y'))
  assert.deepEqual(plain(store.patch({ runningAnimation: false })), {
    version: 1, completedColor: 'success', completedBold: true, runningAnimation: false,
  })
})

test('reset returns every preference to its default', () => {
  const storage = memoryStorage()
  const store = createPrefsStore(storage)
  store.patch({ completedColor: '#00a56b', completedBold: false, runningAnimation: false })
  store.reset()
  // Cross-realm objects carry another Object.prototype, so compare their data.
  const snapshot = JSON.parse(JSON.stringify(store.getSnapshot()))
  assert.deepEqual(snapshot, { version: 1, completedColor: 'success', completedBold: true, runningAnimation: true })
  assert.deepEqual(JSON.parse(storage.values.get('dsh-workspace-improve:prefs')), snapshot)
})

test('the generated sheet follows the completed colour, weight and motion switches', () => {
  const base = presentationCss(defaultPrefs())
  assert.match(base, /color:var\(--dsw-alias-state-success-primary\);font-weight:600/)
  assert.match(base, /animation:wi-running-underline 1\.35s linear infinite/)
  assert.match(base, /font-size:15px;font-weight:600;line-height:20px/)

  const custom = presentationCss({ ...defaultPrefs(), completedColor: '#12ab34', completedBold: false })
  assert.match(custom, /color:#12ab34;font-weight:400/)
  assert.match(custom, /font-size:15px;font-weight:600;line-height:20px/)

  const staticMotion = presentationCss({ ...defaultPrefs(), runningAnimation: false })
  assert.doesNotMatch(staticMotion, /animation:wi-running-underline 1\.35s/)
  assert.match(staticMotion, /background-size:100% 2px;background-position:0 100%/)
  assert.match(staticMotion, /prefers-reduced-motion:reduce/)
})
