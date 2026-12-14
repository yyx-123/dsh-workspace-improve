import assert from 'node:assert/strict'
import { readFileSync } from 'node:fs'
import test from 'node:test'

const client = readFileSync(new URL('../client.js', import.meta.url), 'utf8')
const host = readFileSync(new URL('../index.js', import.meta.url), 'utf8')
const store = readFileSync(new URL('../store.js', import.meta.url), 'utf8')
const typert = readFileSync(new URL('../typert.js', import.meta.url), 'utf8')
const manifest = JSON.parse(readFileSync(new URL('../package.json', import.meta.url), 'utf8'))

test('Host, Typert and Client expose exactly the two marker Remote methods', () => {
  for (const method of ['getState', 'setSessionDeferred']) {
    assert.match(host, new RegExp(`'${method}'`))
    assert.match(typert, new RegExp(`workspaceImprove/${method}`))
    assert.match(client, new RegExp(`descriptor\\('${method}'`))
  }
  for (const removed of ['createGroup', 'renameGroup', 'deleteGroup', 'assignWorkspace', 'moveGroup', 'setGroupCollapsed']) {
    assert.ok(!host.includes(removed) && !typert.includes(removed) && !client.includes(removed), `group API must be removed: ${removed}`)
  }
  assert.match(typert, /version:\s*z\.literal\(2\)/)
  assert.match(typert, /schemas:\s*\[\]/)
  assert.match(typert, /strictCodec:\s*codec\(typeSymbol, create\)/)
  assert.match(typert, /types:\s*\[\{/)
  assert.match(host, /ctx\.effect\(\(\) => \(\) => this\.store\.close\(\)/)
  assert.doesNotMatch(host, /ctx\.effect\(async \(\) =>/)
  assert.equal(manifest.exports['./typert'], './typert.js')
})

test('Client keeps the built-in Workspace browser and has no grouping UI', () => {
  assert.match(client, /window\.__ModuleLoader__\.load/)
  assert.match(client, /data-plugin-css['"],\s*['"]workspace-improve/)
  assert.match(client, /slots\.inject\('sidebar\.session\.row\.trailing'/)
  assert.match(client, /target:\s*'session'/)
  assert.doesNotMatch(client, /slots\.inject\('sidebar(?:\.workspaces)?'|settings\.plugins\.tab|target:\s*'workspace'/)
  assert.doesNotMatch(client, /document\.addEventListener|decorationCss|createOrderController|collapsedGroupIds|assignments|groups/)
  assert.match(client, /new MutationObserver\(/)
  assert.match(client, /data-sidebar-workspace-header/)
  // The status table is not a hard inject: it is a plain property before DSH
  // 0.3.0-rc.1, where a hard inject would keep the fiber pending forever.
  assert.match(client, /inject:\s*\['slots', 'remote', 'locale', 'contextMenus', 'workspaces', 'sessions', 'uiSession'\]/)
  assert.match(client, /inject:\s*\['remote\.workspaceImprove'\]/)
  // Startup is awaited: the Remote mount and the namespace fiber both belong to
  // this fiber, so reporting "loaded" before they exist lets a hot reload install
  // the next instance on top of this one and collide on the Host registries.
  assert.match(client, /async apply\(ctx\)/)
  assert.match(client, /await ctx\.remote\.\$mount\(contribution\)/)
  assert.match(client, /await namespaceFiber\.await\(\)/)
  assert.match(client, /await fiber\.dispose\(\)/)
  assert.match(client, /localeDisposer\(\)/)
  assert.doesNotMatch(client, /WI2?_(?:START|RENDER|ERROR)|BrowserBoundary|GuardedBrowser|if \(false\)/)
})

test('Workspace typography and Session title optimizations are preserved', () => {
  assert.match(client, /font-size:15px;font-weight:600;line-height:20px/)
  assert.match(client, /wi-session-running/)
  assert.match(client, /wi-session-completed/)
  assert.match(client, /wi-running-underline/)
  assert.match(client, /font-size:18px;font-weight:600;line-height:20px/)
  assert.match(client, /prefers-reduced-motion:reduce/)
  assert.match(client, /useSessionStatus\(snapshot => snapshot\.get\(sessionId\)\)/)
  assert.match(client, /inject: \(\) => \(\{ store, sessionList: ctx\.sessions\.list \}\)/)
  assert.match(client, /store\.setSessionDeferred\(sessionId, !deferred\)/)
})

test('collapsed Workspace badges subscribe to every public live state source', () => {
  assert.match(client, /function workspaceStatusCss\(/)
  assert.match(client, /\[aria-expanded="false"\]/)
  assert.match(client, /deferred\.has\(sessionId\)/)
  assert.match(client, /status\?\.running === true/)
  assert.match(client, /status\?\.completionUnread === true/)
  assert.match(client, /wi-workspace-spin/)
  assert.match(client, /source\.subscribe\(updateStyle\)/)
  assert.match(client, /ctx\.get\('uiSession\.sessionStatus'\)/)
  assert.match(client, /inject: \['uiSession\.sessionStatus'\]/)
  assert.match(client, /ctx\.sessions\.list\.subscribe\(updateStyle\)/)
  assert.match(client, /ctx\.workspaces\.list\.subscribe\(updateStyle\)/)
  assert.match(client, /store\.subscribe\(updateStyle\)/)
  assert.ok(manifest.dsh.client.inject.includes('@deepseek-ai/dsh-client-ui-session'))
})

test('presentation preferences stay in the Web client and open from Settings', () => {
  assert.match(client, /dsh-workspace-improve:prefs/)
  assert.match(client, /ctx\.slots\.inject\('settings\.section'/)
  assert.match(client, /ctx\.slots\.inject\('settings\.section\.icon'/)
  assert.match(client, /name: 'settings\.section', id: 'workspace-improve'/)
  assert.match(client, /function WorkspaceImproveSettings/)
  // A preference change repaints the folded-workspace badges, not only the sheet.
  assert.match(client, /if \(refreshBadges === undefined\) paint\(\)/)
  assert.match(client, /refreshBadges = updateStyle/)
  // The Host contract is untouched: no preference key travels over the Remote.
  for (const source of [host, typert, store]) {
    assert.doesNotMatch(source, /completedColor|runningAnimation|completedBold/)
  }
})

test('Client uses only verified theme tokens', () => {
  const allowed = new Set([
    '--dsw-alias-brand-primary', '--dsw-alias-state-success-primary', '--dsw-alias-state-warn-primary',
    '--dsw-alias-label-secondary', '--dsw-alias-interactive-bg-hover', '--dsw-alias-state-business-primary',
    '--dsw-radius-sm', '--dsw-focus-ring-width', '--dsw-focus-ring-color',
    '--dsw-alias-label-primary', '--dsw-alias-label-tertiary', '--dsw-alias-border-l4',
    '--dsw-radius-md', '--dsw-alias-bg-layer-3',
  ])
  const used = new Set([...client.matchAll(/--dsw-[\w-]+/g)].map(match => match[0]))
  for (const token of used) assert.ok(allowed.has(token), `unverified theme token: ${token}`)
})

test('release metadata and storage contain no grouping or destructive behavior', () => {
  assert.equal(manifest.version, '2.0.2')
  assert.ok(!manifest.keywords.includes('groups'))
  assert.ok(!manifest.files.includes('order.js'))
  assert.doesNotMatch(host, /workspaceRegistry|activation\.json|writeFileSync|clientModules\.graph|syncWorkspaceOrder/)
  assert.doesNotMatch(store, /workspaceRegistry|sessionPersistence|unlink|rmSync|deleteWorkspace|createGroup|assignWorkspace/)
  assert.doesNotMatch(client, /workspaceRegistry\.delete|session.*\.delete|unlink|rmSync|\.remove\(\)/)
})
