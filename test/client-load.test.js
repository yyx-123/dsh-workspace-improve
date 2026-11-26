import assert from 'node:assert/strict'
import { readFileSync } from 'node:fs'
import test from 'node:test'
import vm from 'node:vm'

const client = readFileSync(new URL('../client.js', import.meta.url), 'utf8')

test('client module loads without the optional primitive and React DOM modules', () => {
  const style = { textContent: '', setAttribute() {} }
  const document = { createElement: () => style, head: { appendChild() {} } }
  let definition
  const window = { __ModuleLoader__: { load: value => { definition = value } } }
  vm.runInNewContext(client, { window, document, console })
  assert.equal(definition.id, 'dsh-workspace-improve')
  const api = definition.factory(name => {
    if (name === 'react') return { createElement: () => null, useSyncExternalStore: () => () => {} }
    throw new Error(`unexpected client module: ${name}`)
  })
  assert.deepEqual([...api.inject], ['slots', 'remote', 'locale', 'contextMenus', 'workspaces', 'sessions', 'uiSession'])
  assert.equal(typeof api.apply, 'function')
  for (const rule of ['.wi-toggle-slot', '.wi-toggle-all', '.wi-glyph', '.wi-session-deferred']) {
    assert.ok(style.textContent.includes(rule), `missing style rule: ${rule}`)
  }
})
