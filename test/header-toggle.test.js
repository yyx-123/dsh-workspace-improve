import assert from 'node:assert/strict'
import { readFileSync } from 'node:fs'
import test from 'node:test'
import vm from 'node:vm'

const client = readFileSync(new URL('../client.js', import.meta.url), 'utf8')
const start = client.indexOf('function toggleExpands')
const end = client.indexOf('function SessionDecoration')
assert.ok(start >= 0 && end > start)
const { toggleExpands } = vm.runInNewContext(`${client.slice(start, end)};({ toggleExpands })`, {})

test('the header action expands while any Workspace group is closed', () => {
  assert.equal(toggleExpands([]), false)
  assert.equal(toggleExpands([true]), false)
  assert.equal(toggleExpands([true, true, true]), false)
  assert.equal(toggleExpands([true, false]), true)
  assert.equal(toggleExpands([false, false]), true)
  assert.equal(toggleExpands([true, undefined]), true)
})

test('the header control forwards to native rows instead of storing its own state', () => {
  assert.match(client, /data-wi-toggle-all/)
  assert.match(client, /row\.click\(\)/)
  assert.match(client, /isExpanded\(row\) !== expand/)
  assert.match(client, /getAttribute\('aria-expanded'\) === 'true'/)
  assert.doesNotMatch(client, /setGroupExpanded|groupExpansion|collapsedGroupIds/)
})

test('the header control anchors before the inline search and yields to it', () => {
  assert.match(client, /insertBefore\(holder, anchor\)/)
  // A hot reload must not leave the previous instance's button beside this one.
  assert.match(client, /for \(const stale of header\.querySelectorAll\('\.wi-toggle-slot'\)\)/)
  assert.match(client, /input\.getAttribute\('tabindex'\) === '0'/)
  assert.match(client, /holder\.style\.display = 'none'/)
  assert.match(client, /holder\.style\.display = ''/)
})

test('header mutations resync without observing the control itself', () => {
  assert.match(client, /hold\.contains\(record\.target\)/)
  assert.match(client, /sectionMutation\(record, holder\)/)
  assert.match(client, /function sectionMutation\(record, hold\)/)
  assert.match(client, /attributeFilter: \['aria-expanded', 'tabindex'\]/)
  assert.match(client, /cancelAnimationFrame\(frame\)/)
  assert.match(client, /observer\.disconnect\(\)/)
})

test('the Session context menu action resolves to the shared clock icon', () => {
  assert.match(client, /slots\.inject\('contextMenu\.icon'/)
  assert.match(client, /name: 'contextMenu\.icon', key: DEFERRED_MENU_ID/)
  assert.match(client, /icon: \{ key: DEFERRED_MENU_ID \}/)
  assert.match(client, /primitives\.IconClockOutlineRegular/)
})
