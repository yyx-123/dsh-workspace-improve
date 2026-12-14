/* dsh-workspace-improve: additive Workspace and Session presentation only. */
window.__ModuleLoader__.load({
  id: 'dsh-workspace-improve',
  factory(require) {
    const React = require('react')
    const h = React.createElement
    const { useSyncExternalStore } = React
    const optionalModule = name => {
      try { return require(name) } catch { return undefined }
    }
    // The menu icon comes from the shared primitives bundle shipped with the
    // Web client; the text fallback keeps the plugin usable without it.
    const primitives = optionalModule('@deepseek-ai/dsh-client-ui-primitives') || {}
    const IconClockOutlineRegular = primitives.IconClockOutlineRegular
    const SVG_NS = 'http://www.w3.org/2000/svg'
    const PACKAGE = 'dsh-workspace-improve'
    const NS = 'workspaceImprove'
    // Shared by the menu action and the keyed contextMenu.icon registration.
    const DEFERRED_MENU_ID = 'workspace-improve.deferred'
    // A menu icon receives the owning ContextMenuIcon as a prop, so wrap the
    // primitive instead of passing it straight through to the svg element.
    const DeferredIcon = IconClockOutlineRegular === undefined
      ? () => h('span', { className: 'wi-glyph', 'aria-hidden': 'true' }, '◷')
      : () => h(IconClockOutlineRegular)

    const dictionaries = {
      zh: {
        deferSession: '稍后处理', completeDeferred: '处理完成', deferred: '稍后处理',
        deferredMarked: '已标记为稍后处理', deferredCompleted: '已标记为处理完成',
        sessionOperationFailed: '会话标记失败', unavailable: '会话标记暂时不可用',
        expandAll: '展开全部工作区', collapseAll: '收起全部工作区',
        settingsNav: '工作区展示', settingsIntro: '这些选项只影响侧边栏的显示方式，改动立即生效。',
        completedColor: '完成态颜色', completedColorHint: '已处理完成的会话，其标题使用这个颜色。',
        color_success: '成功绿', color_brand: '品牌蓝', color_business: '商务紫', color_warn: '提醒橙',
        color_neutral: '中性灰', color_custom: '自定义颜色',
        previewLabel: '预览', previewTitle: '商家主数据同步排查',
        completedBold: '完成态加粗', completedBoldHint: '关闭后已完成的会话标题不再加粗。',
        runningAnimation: '进行中动效', runningAnimationHint: '关闭后进行中的会话标题与折叠徽标都不再滚动。',
        resetPrefs: '恢复默认',
      },
      en: {
        deferSession: 'Handle later', completeDeferred: 'Mark as handled', deferred: 'Handle later',
        deferredMarked: 'Marked to handle later', deferredCompleted: 'Marked as handled',
        sessionOperationFailed: 'Failed to update Session marker', unavailable: 'Session markers are temporarily unavailable',
        expandAll: 'Expand all Workspaces', collapseAll: 'Collapse all Workspaces',
        settingsNav: 'Workspace presentation', settingsIntro: 'These options only change how the sidebar paints; changes apply immediately.',
        completedColor: 'Completed color', completedColorHint: 'Handled and completed Sessions use this color for their title.',
        color_success: 'Success green', color_brand: 'Brand blue', color_business: 'Business violet', color_warn: 'Alert orange',
        color_neutral: 'Neutral grey', color_custom: 'Custom color',
        previewLabel: 'Preview', previewTitle: 'Merchant master data sync check',
        completedBold: 'Bold completed titles', completedBoldHint: 'Turn off to keep completed Session titles at regular weight.',
        runningAnimation: 'Running animation', runningAnimationHint: 'Turn off to keep running titles and folded-workspace badges still.',
        resetPrefs: 'Restore defaults',
      },
    }

    // Claimed by dsh-client-modules and removed on HMR/unload.
    const style = document.createElement('style')
    style.setAttribute('data-plugin-css', 'workspace-improve')
    const workspaceRow = '[data-sidebar-list-area] [data-row-key^="workspace:"]:not([data-row-key="workspace:"])'
    const workspaceTitle = `${workspaceRow} > span:nth-of-type(3) > span:first-child`
    // The Workspace section header owns no plugin seat, so the bulk toggle
    // anchors itself between the section label and the inline search field.
    const workspaceHeader = '[data-sidebar-workspace-header]'
    // Matching helpers stay short so a streaming conversation, which rewrites
    // the DOM constantly, almost never wakes the header control.
    const workspaceRowMatch = '[data-row-key^="workspace:"]'
    function sectionNode(node) {
      return node instanceof Element && (node.matches(workspaceHeader) || node.matches(workspaceRowMatch)
        || node.querySelector(workspaceHeader) !== null || node.querySelector(workspaceRowMatch) !== null)
    }
    function sectionMutation(record, hold) {
      if (hold !== undefined && record.target !== null && hold.contains(record.target)) return false
      if (record.type === 'attributes') return record.target instanceof Element && record.target.matches(workspaceRowMatch)
      return [...record.addedNodes, ...record.removedNodes].some(sectionNode)
    }
    const sessionRow = '[data-sidebar-list-area] [data-row-key^="session:"]'
    const sessionTitle = '> span:nth-of-type(2)'
    // Presentation preferences live in the Web client, not in the Host: they
    // only decide how the sidebar paints Session state, so a change applies on
    // the next paint without a round trip or a Host restart.
    const PREFS_KEY = 'dsh-workspace-improve:prefs'
    const HEX_COLOR = /^#[0-9a-f]{6}$/
    // Each preset points at a semantic role instead of a hard-coded hex value,
    // so a theme or appearance switch keeps its meaning.
    const COMPLETED_COLORS = [
      ['success', 'var(--dsw-alias-state-success-primary)'],
      ['brand', 'var(--dsw-alias-brand-primary)'],
      ['business', 'var(--dsw-alias-state-business-primary)'],
      ['warn', 'var(--dsw-alias-state-warn-primary)'],
      ['neutral', 'var(--dsw-alias-label-primary)'],
    ]
    const defaultPrefs = () => ({ version: 1, completedColor: 'success', completedBold: true, runningAnimation: true })
    function normalizeColor(value) {
      if (typeof value !== 'string') return 'success'
      const color = value.trim().toLowerCase()
      if (COMPLETED_COLORS.some(([id]) => id === color)) return color
      return HEX_COLOR.test(color) ? color : 'success'
    }
    function normalizePrefs(saved) {
      const source = saved !== null && typeof saved === 'object' && !Array.isArray(saved) ? saved : {}
      return {
        version: 1,
        completedColor: normalizeColor(source.completedColor),
        completedBold: typeof source.completedBold === 'boolean' ? source.completedBold : true,
        runningAnimation: typeof source.runningAnimation === 'boolean' ? source.runningAnimation : true,
      }
    }
    function colorValue(preference) {
      const preset = COMPLETED_COLORS.find(([id]) => id === preference)
      return preset === undefined ? preference : preset[1]
    }
    // Storage can be absent (a read-only context or a test) or full: a refused
    // write keeps the choice for this session instead of failing the control.
    function createPrefsStore(storage) {
      const read = () => {
        try {
          const raw = storage === undefined ? null : storage.getItem(PREFS_KEY)
          return normalizePrefs(raw ? JSON.parse(raw) : null)
        } catch { return defaultPrefs() }
      }
      let snapshot = read()
      const listeners = new Set()
      const publish = next => {
        snapshot = normalizePrefs(next)
        try {
          if (storage !== undefined) storage.setItem(PREFS_KEY, JSON.stringify(snapshot))
        } catch { /* the in-memory choice still applies */ }
        for (const listener of [...listeners]) listener()
        return snapshot
      }
      return {
        getSnapshot: () => snapshot,
        subscribe(listener) { listeners.add(listener); return () => listeners.delete(listener) },
        patch(values) { return publish({ ...snapshot, ...values }) },
        reset() { return publish(defaultPrefs()) },
      }
    }

    // The settings page renders inside the Host's settings shell, so it borrows
    // that shell's row rhythm and hairlines instead of inventing a second one.
    const settingsCss = `
      .wi-set{display:flex;flex-direction:column;max-width:640px}
      .wi-set-intro{margin:0 0 4px;font-size:12.5px;line-height:18px;color:var(--dsw-alias-label-tertiary)}
      .wi-set-row{display:flex;align-items:center;gap:16px;padding:12px 0;border-top:.5px solid var(--dsw-alias-border-l4)}
      .wi-set-row-wide{align-items:flex-start;flex-wrap:wrap}
      .wi-set-row-text{display:flex;flex:1;min-width:180px;flex-direction:column;gap:2px}
      .wi-set-row-label{font-size:13.5px;font-weight:500;line-height:20px;color:var(--dsw-alias-label-primary)}
      .wi-set-row-hint{font-size:11.5px;line-height:16px;color:var(--dsw-alias-label-tertiary)}
      .wi-set-swatches{display:flex;align-items:center;gap:8px}
      .wi-set-swatch{position:relative;display:inline-flex;flex:none;width:20px;height:20px;padding:0;border:.5px solid var(--dsw-alias-border-l4);border-radius:50%;background:transparent;cursor:pointer}
      .wi-set-swatch.is-on{outline:1.5px solid var(--dsw-alias-label-primary);outline-offset:2px}
      .wi-set-swatch:focus-visible{outline:var(--dsw-focus-ring-width) solid var(--dsw-focus-ring-color,var(--dsw-alias-state-business-primary));outline-offset:2px}
      .wi-set-swatch-custom{overflow:hidden}
      .wi-set-swatch-custom input{position:absolute;inset:0;width:100%;height:100%;padding:0;border:none;background:transparent;cursor:pointer}
      .wi-set-switch{position:relative;flex:none;width:36px;height:20px;padding:0;border:none;border-radius:999px;background:var(--dsw-alias-border-l4);cursor:pointer;transition:background .16s}
      .wi-set-switch.is-on{background:var(--dsw-alias-brand-primary)}
      .wi-set-switch:focus-visible{outline:var(--dsw-focus-ring-width) solid var(--dsw-focus-ring-color,var(--dsw-alias-state-business-primary));outline-offset:2px}
      .wi-set-knob{position:absolute;top:2px;left:2px;width:16px;height:16px;border-radius:50%;background:#fff;transition:transform .16s}
      .wi-set-switch.is-on .wi-set-knob{transform:translateX(16px)}
      .wi-set-preview{display:flex;align-items:center;gap:8px;padding:10px 12px;border-radius:var(--dsw-radius-md);background:var(--dsw-alias-bg-layer-3);font-size:15px;line-height:20px}
      .wi-set-preview-dot{display:inline-block;flex:none;width:8px;height:8px;border-radius:50%}
      .wi-set-reset{align-self:flex-start;margin:12px 0 4px;padding:4px 10px;border:.5px solid var(--dsw-alias-border-l4);border-radius:var(--dsw-radius-md);background:transparent;font:inherit;font-size:12px;line-height:18px;color:var(--dsw-alias-label-secondary);cursor:pointer}
      @media(hover:hover){.wi-set-reset:hover{background:var(--dsw-alias-interactive-bg-hover)}}
    `

    // Both preferences land in one generated sheet, so a subscriber only asks
    // for a repaint instead of knowing which rule moved.
    function presentationCss(preferences) {
      const completedColor = colorValue(preferences.completedColor)
      const completedWeight = preferences.completedBold === false ? 400 : 600
      const runningMotion = preferences.runningAnimation === false
        ? 'background-size:100% 2px;background-position:0 100%'
        : 'background-size:200% 2px;animation:wi-running-underline 1.35s linear infinite'
      return `
      ${workspaceRow}{position:relative}
      ${workspaceTitle}{font-size:15px;font-weight:600;line-height:20px}
      ${sessionRow}:has(.wi-session-completed)${sessionTitle}{color:${completedColor};font-weight:${completedWeight}}
      ${sessionRow}:has(.wi-session-running)${sessionTitle}{background-image:linear-gradient(90deg,transparent 0%,var(--dsw-alias-brand-primary) 35%,var(--dsw-alias-brand-primary) 65%,transparent 100%);background-repeat:no-repeat;${runningMotion}}
      .wi-session-decoration:empty{display:none}
      .wi-session-deferred{display:inline-flex;flex:none;align-items:center;justify-content:center;width:20px;height:20px;color:var(--dsw-alias-state-warn-primary);font-size:18px;font-weight:600;line-height:20px}
      .wi-toggle-slot{display:flex;flex:none;align-items:center}
      .wi-toggle-all{display:inline-flex;flex:none;align-items:center;justify-content:center;width:28px;height:28px;margin:0;padding:0;border:none;border-radius:var(--dsw-radius-sm);background:transparent;color:var(--dsw-alias-label-secondary);cursor:pointer}
      .wi-glyph{font-size:16px;line-height:1}
      @media(hover:hover){.wi-toggle-all:hover{background:var(--dsw-alias-interactive-bg-hover)}}
      .wi-toggle-all:focus-visible{outline:var(--dsw-focus-ring-width) solid var(--dsw-focus-ring-color,var(--dsw-alias-state-business-primary));outline-offset:0}
      @keyframes wi-running-underline{from{background-position:200% 100%}to{background-position:-200% 100%}}
      @keyframes wi-workspace-spin{from{transform:rotate(0deg)}to{transform:rotate(360deg)}}
      @media(prefers-reduced-motion:reduce){${sessionRow}:has(.wi-session-running)${sessionTitle}{animation:none;background-position:0 100%;background-size:100% 2px}}
      ${settingsCss}
      `
    }

    const prefs = createPrefsStore(typeof localStorage === 'undefined' ? undefined : localStorage)
    style.textContent = presentationCss(prefs.getSnapshot())
    document.head.appendChild(style)

    function errorMessage(error) {
      if (typeof error === 'string') return error
      if (error && typeof error.message === 'string') return error.message
      if (error && typeof error.error === 'string') return error.error
      return String(error || 'Unknown error')
    }

    function unwrap(result) {
      if (!result || result.ok !== true) throw new Error(errorMessage(result && result.error))
      return result.value
    }

    function remoteApi(host) {
      const call = async (method, ...args) => unwrap(await host[method](...args))
      return {
        getState: () => call('getState'),
        setSessionDeferred: (sessionId, deferred) => call('setSessionDeferred', sessionId, deferred),
      }
    }

    const localSchema = validate => {
      const parse = value => {
        if (!validate(value)) throw new TypeError('Invalid workspaceImprove Remote value')
        return value
      }
      return {
        parse,
        safeParse(value) {
          try { return { success: true, data: parse(value) } }
          catch (error) { return { success: false, error } }
        },
      }
    }
    const stringSchema = () => localSchema(value => typeof value === 'string')
    const booleanSchema = () => localSchema(value => typeof value === 'boolean')
    // Accept the previous Host's v1 response during linked/HMR upgrades. The
    // store immediately projects either shape to v2; a restarted Host is v2-only.
    const stateSchema = () => localSchema(value => value && (value.version === 1 || value.version === 2)
      && Array.isArray(value.deferredSessionIds))
    const strictCodec = (typeSymbol, create, decode = false) => ({
      mode: 'strict', typeSymbol, create,
      ...(decode ? { decode: value => create().parse(value) } : {}),
    })
    const parameter = (method, name, schema) => ({
      name, wire: name, source: 'json',
      codec: strictCodec(`${PACKAGE}#workspaceImprove/${method}:${name}`, schema),
    })
    const descriptor = (method, parameters = []) => ({
      id: `workspaceImprove/${method}`, namespace: NS, service: NS, method,
      invocation: { kind: 'direct' }, parameters,
      result: strictCodec(`${PACKAGE}#WorkspaceImproveState`, stateSchema, true),
    })
    const contribution = {
      package: PACKAGE,
      descriptors: [
        descriptor('getState'),
        descriptor('setSessionDeferred', [
          parameter('setSessionDeferred', 'sessionId', stringSchema),
          parameter('setSessionDeferred', 'deferred', booleanSchema),
        ]),
      ],
    }

    function createMarkerStore(api) {
      let snapshot = { version: 2, deferredSessionIds: [] }
      const listeners = new Set()
      const publish = next => {
        snapshot = {
          version: 2,
          deferredSessionIds: Array.isArray(next.deferredSessionIds) ? next.deferredSessionIds : [],
        }
        for (const listener of [...listeners]) listener()
        return snapshot
      }
      return {
        getSnapshot: () => snapshot,
        subscribe(listener) { listeners.add(listener); return () => listeners.delete(listener) },
        async refresh() { return publish(await api.getState()) },
        async setSessionDeferred(sessionId, deferred) {
          return publish(await api.setSessionDeferred(sessionId, deferred))
        },
      }
    }

    function rowKeySelector(kind, id) {
      const escaped = String(id).replace(/\\/g, '\\\\').replace(/"/g, '\\"')
      return `[data-row-key="${kind}:${escaped}"]`
    }

    // Only Sessions the browser renders as its own rows may raise a badge.
    // A subagent child or a side conversation has no row of its own, and its
    // completion flag is only cleared by becoming the main view, so counting
    // one would pin a stale badge to its Workspace for good (background
    // reviews do this constantly). A rewind child does own a row.
    function rowSessionIds(workspace, byId, archived) {
      return (workspace.sessionIds || []).filter(id => {
        const session = byId[id]
        return session !== undefined && !session.blank
          && session.origin !== 'subagent' && session.origin !== 'side' && !archived.has(id)
      })
    }

    // A completion belongs to the Session's own main Agent, never to one of its
    // subagents or side conversations. Require an explicit stop: an unknown
    // running state is not done.
    function isMainAgentCompletion(status) {
      return status?.running === false && !status?.pendingInteraction && status?.completionUnread === true
    }

    // Native Workspace rows expose aria-expanded. These CSS-only badges appear
    // only while that row is collapsed and disappear as soon as it expands.
    function workspaceStatusCss(workspaceSnapshot, sessionSnapshot, deferredSessionIds, statusSnapshot,
      completedColor = 'var(--dsw-alias-state-success-primary)', runningAnimation = true) {
      const archived = new Set(workspaceSnapshot.archivedSessionIds || [])
      const deferred = new Set(deferredSessionIds)
      const byId = sessionSnapshot.byId || {}
      let css = ''
      for (const workspace of workspaceSnapshot.items || []) {
        const flags = { running: false, deferred: false, completed: false }
        for (const sessionId of rowSessionIds(workspace, byId, archived)) {
          if (deferred.has(sessionId)) flags.deferred = true
          const status = statusSnapshot.get(sessionId)
          if (status?.running === true) flags.running = true
          else if (isMainAgentCompletion(status)) flags.completed = true
        }
        const badges = ['running', 'deferred', 'completed'].filter(kind => flags[kind])
        if (!badges.length) continue
        const base = `[data-sidebar-list-area] ${rowKeySelector('workspace', workspace.workspaceId)}[aria-expanded="false"]`
        css += `${base} > span:nth-of-type(3){padding-inline-end:${badges.length * 22 + 4}px}\n`
        const hover = []
        const focus = []
        for (const [index, kind] of badges.entries()) {
          const target = kind === 'running' ? '' : ' > span:nth-of-type(3)'
          const pseudo = kind === 'deferred' ? '::before' : '::after'
          const selector = `${base}${target}${pseudo}`
          const right = 8 + index * 22
          css += `${selector}{content:'';position:absolute;z-index:1;top:50%;right:${right}px;pointer-events:none;box-sizing:border-box;`
          if (kind === 'running') {
            // The ring is the same "still running" motion as the row underline,
            // so one preference governs both.
            css += `width:12px;height:12px;margin-top:-7px;border:2px solid var(--dsw-alias-brand-primary);border-top-color:transparent;border-radius:50%`
            css += `${runningAnimation ? ';animation:wi-workspace-spin .9s linear infinite' : ''}}\n`
            if (runningAnimation) css += `@media(prefers-reduced-motion:reduce){${selector}{animation:none}}\n`
          } else if (kind === 'deferred') {
            css += `content:'◷';width:18px;height:20px;margin-top:-10px;color:var(--dsw-alias-state-warn-primary);font-size:18px;font-weight:600;line-height:20px;text-align:center}\n`
          } else {
            css += `width:8px;height:8px;margin-top:-4px;border-radius:50%;background:${completedColor}}\n`
          }
          hover.push(`${base}:hover${target}${pseudo}`)
          focus.push(`${base}:focus-within${target}${pseudo}`)
        }
        css += `@media(hover:hover){${hover.join(',')}{display:none}}\n`
        css += `${focus.join(',')}{display:none}\n`
      }
      return css
    }

    // One bulk action per header: expand while any group is closed, otherwise
    // collapse. Every state other than a settled "expanded" counts as closed.
    function toggleExpands(expandedStates) {
      return expandedStates.some(state => state !== true)
    }

    function SessionDecoration({ sessionId, useSessionStatus, sessionList, store, t }) {
      useSyncExternalStore(store.subscribe, store.getSnapshot)
      const sessionSnapshot = useSyncExternalStore(sessionList.subscribe, sessionList.getSnapshot)
      const status = useSessionStatus(snapshot => snapshot.get(sessionId))
      const deferred = store.getSnapshot().deferredSessionIds.includes(sessionId)
      const session = sessionSnapshot.byId[sessionId]
      const mainAgent = session !== undefined && session.origin !== 'subagent' && session.origin !== 'side'
      const running = mainAgent && status?.running === true
      const completed = mainAgent && isMainAgentCompletion(status)
      return h('span', {
        className: `wi-session-decoration${running ? ' wi-session-running' : ''}${completed ? ' wi-session-completed' : ''}${deferred ? ' wi-session-deferred' : ''}`,
        title: deferred ? t('deferred') : undefined,
      }, deferred ? '◷' : null)
    }

    // A settings row pair: the label column explains, the control commits. The
    // switch renders as a real button so the keyboard and the screen reader see
    // the same thing the mouse does.
    function SettingsSwitch({ label, hint, checked, onToggle }) {
      return h('div', { className: 'wi-set-row' },
        h('div', { className: 'wi-set-row-text' },
          h('span', { className: 'wi-set-row-label' }, label),
          h('span', { className: 'wi-set-row-hint' }, hint)),
        h('button', {
          type: 'button',
          role: 'switch',
          'aria-checked': checked ? 'true' : 'false',
          'aria-label': label,
          className: `wi-set-switch${checked ? ' is-on' : ''}`,
          onClick: () => onToggle(!checked),
        }, h('span', { className: 'wi-set-knob' })))
    }

    // Two slider rails: settings for how the sidebar looks, without borrowing an
    // icon that only resolves inside the Host's own React tree.
    function WorkspaceImproveIcon({ size = 16 }) {
      return h('svg', {
        width: size, height: size, viewBox: '0 0 16 16', fill: 'none',
        'aria-hidden': 'true', focusable: 'false',
      },
      h('path', { d: 'M2 5.5h4.5M9.5 5.5H14M2 10.5h3.5M8.5 10.5H14', stroke: 'currentColor', strokeWidth: 1.4, strokeLinecap: 'round' }),
      h('rect', { x: 6.6, y: 3.9, width: 2.8, height: 3.2, rx: 1.1, fill: 'currentColor' }),
      h('rect', { x: 5.6, y: 8.9, width: 2.8, height: 3.2, rx: 1.1, fill: 'currentColor' }))
    }

    function WorkspaceImproveSettings({ prefs, translate }) {
      const preferences = useSyncExternalStore(prefs.subscribe, prefs.getSnapshot)
      const selected = preferences.completedColor
      const activeColor = colorValue(selected)
      const weight = preferences.completedBold === false ? 400 : 600
      const swatches = COMPLETED_COLORS.map(([id]) => h('button', {
        key: id,
        type: 'button',
        role: 'radio',
        'aria-checked': selected === id ? 'true' : 'false',
        'aria-label': translate(`color_${id}`),
        title: translate(`color_${id}`),
        className: `wi-set-swatch${selected === id ? ' is-on' : ''}`,
        style: { background: colorValue(id) },
        onClick: () => prefs.patch({ completedColor: id }),
      }))
      // The custom picker shares the swatch seat so the row keeps one rhythm; its
      // native input supplies the colour dialog.
      const custom = h('label', {
        key: 'custom',
        className: `wi-set-swatch wi-set-swatch-custom${HEX_COLOR.test(selected) ? ' is-on' : ''}`,
        title: translate('color_custom'),
        style: { background: HEX_COLOR.test(selected) ? selected : 'transparent' },
      }, h('input', {
        type: 'color',
        value: HEX_COLOR.test(selected) ? selected : '#00a56b',
        'aria-label': translate('color_custom'),
        onChange: event => prefs.patch({ completedColor: normalizeColor(event.currentTarget.value) }),
      }))
      return h('div', { className: 'wi-set' },
        h('p', { className: 'wi-set-intro' }, translate('settingsIntro')),
        h('div', { className: 'wi-set-row wi-set-row-wide' },
          h('div', { className: 'wi-set-row-text' },
            h('span', { className: 'wi-set-row-label' }, translate('completedColor')),
            h('span', { className: 'wi-set-row-hint' }, translate('completedColorHint'))),
          h('div', { className: 'wi-set-swatches', role: 'radiogroup', 'aria-label': translate('completedColor') }, ...swatches, custom)),
        h('div', { className: 'wi-set-row' },
          h('div', { className: 'wi-set-row-text' },
            h('span', { className: 'wi-set-row-label' }, translate('previewLabel'))),
          h('div', { className: 'wi-set-preview' },
            h('span', { className: 'wi-set-preview-dot', style: { background: activeColor } }),
            h('span', { style: { color: activeColor, fontWeight: weight } }, translate('previewTitle')))),
        h(SettingsSwitch, {
          label: translate('completedBold'), hint: translate('completedBoldHint'),
          checked: preferences.completedBold !== false,
          onToggle: value => prefs.patch({ completedBold: value }),
        }),
        h(SettingsSwitch, {
          label: translate('runningAnimation'), hint: translate('runningAnimationHint'),
          checked: preferences.runningAnimation !== false,
          onToggle: value => prefs.patch({ runningAnimation: value }),
        }),
        h('button', {
          type: 'button', className: 'wi-set-reset', onClick: () => prefs.reset(),
        }, translate('resetPrefs')))
    }

    // The sidebar exposes slots for Session rows but none for a section header,
    // so mount one control of our own between the Workspace label and the
    // inline search field. Clicks forward to the native rows, which keeps the
    // browser's own expansion store as the single source of truth.
    function createSectionToggle(translate) {
      let holder
      let button
      let observer
      let frame = 0
      let scheduled = false
      let disposed = false
      let painted = { label: null, kind: null }

      const rows = () => Array.from(document.querySelectorAll(workspaceRow))
      const isExpanded = row => row.getAttribute('aria-expanded') === 'true'
      const nextFrame = () => new Promise(resolve => requestAnimationFrame(() => requestAnimationFrame(resolve)))

      // The control is built with plain DOM: it lives outside the Workspace
      // browser's React tree, so it must not depend on that tree's context.
      // A stacked double chevron reads as "all of them", unlike the single
      // chevron that each Workspace row already uses for itself.
      function glyphPaths(kind) {
        return kind === 'expand'
          ? ['M7 6l5 5 5-5', 'M7 12l5 5 5-5']
          : ['M7 18l5-5 5 5', 'M7 12l5-5 5 5']
      }

      function paint(label, kind) {
        painted = { label, kind }
        if (button === undefined) return
        button.setAttribute('aria-label', label)
        button.setAttribute('title', label)
        const svg = button.firstElementChild
        if (svg === null || svg.children.length !== 2) return
        const [first, second] = glyphPaths(kind)
        svg.children[0].setAttribute('d', first)
        svg.children[1].setAttribute('d', second)
      }

      function createButton() {
        const node = document.createElement('button')
        node.type = 'button'
        node.className = 'wi-toggle-all'
        node.setAttribute('data-wi-toggle-all', 'true')
        node.onclick = activate
        const svg = document.createElementNS(SVG_NS, 'svg')
        for (const [name, value] of Object.entries({
          width: '16', height: '16', viewBox: '0 0 24 24', fill: 'none', stroke: 'currentColor',
          'stroke-width': '1.7', 'stroke-linecap': 'round', 'stroke-linejoin': 'round',
          'aria-hidden': 'true', focusable: 'false',
        })) svg.setAttribute(name, value)
        for (const d of glyphPaths('expand')) {
          const path = document.createElementNS(SVG_NS, 'path')
          path.setAttribute('d', d)
          svg.appendChild(path)
        }
        node.appendChild(svg)
        return node
      }

      // Rows may mount or unmount their children one group at a time, so the
      // pending set is re-read after every frame until it settles.
      async function activate(event) {
        event.preventDefault()
        event.stopPropagation()
        const current = rows()
        if (current.length === 0) return
        const expand = toggleExpands(current.map(isExpanded))
        for (let pass = 0; pass < 8; pass += 1) {
          const pending = rows().filter(row => isExpanded(row) !== expand)
          if (pending.length === 0) break
          for (const row of pending) row.click()
          await nextFrame()
        }
        sync()
      }

      function mount(header, anchor) {
        if (holder === undefined) {
          holder = document.createElement('span')
          holder.className = 'wi-toggle-slot'
          button = createButton()
          holder.appendChild(button)
        }
        // A hot reload mounts the new instance before the old one disposes, so
        // drop any slot this instance does not own instead of stacking two.
        for (const stale of header.querySelectorAll('.wi-toggle-slot')) {
          if (stale !== holder) stale.parentNode.removeChild(stale)
        }
        if (holder.parentNode !== header || (anchor !== null && holder.nextElementSibling !== anchor)) {
          header.insertBefore(holder, anchor)
        }
      }

      function hide() {
        if (holder !== undefined) holder.style.display = 'none'
      }

      function sync() {
        if (disposed) return
        const header = document.querySelector(workspaceHeader)
        const input = header === null ? null : header.querySelector('input')
        // The rail layout has no inline search, and the open search field
        // replaces the header actions, so the control stays out of the way.
        if (header === null || input === null) return hide()
        const current = rows()
        if (current.length === 0 || input.getAttribute('tabindex') === '0') return hide()
        let anchor = input
        while (anchor.parentElement !== null && anchor.parentElement !== header) anchor = anchor.parentElement
        mount(header, anchor.parentElement === header ? anchor : null)
        if (holder.style.display === 'none') holder.style.display = ''
        const expand = toggleExpands(current.map(isExpanded))
        const kind = expand ? 'expand' : 'collapse'
        const label = translate(expand ? 'expandAll' : 'collapseAll')
        if (painted.label !== label || painted.kind !== kind) paint(label, kind)
      }

      function schedule() {
        if (disposed || scheduled) return
        scheduled = true
        frame = requestAnimationFrame(() => {
          scheduled = false
          sync()
        })
      }

      function start() {
        if (disposed || typeof MutationObserver !== 'function') return
        observer = new MutationObserver(records => {
          for (const record of records) {
            if (!sectionMutation(record, holder)) continue
            schedule()
            return
          }
        })
        observer.observe(document.body, {
          childList: true, subtree: true, attributes: true, attributeFilter: ['aria-expanded', 'tabindex'],
        })
        sync()
      }

      function dispose() {
        disposed = true
        if (scheduled) cancelAnimationFrame(frame)
        scheduled = false
        if (observer !== undefined) observer.disconnect()
        observer = undefined
        if (button !== undefined) button.onclick = null
        button = undefined
        if (holder !== undefined && holder.parentNode !== null) holder.parentNode.removeChild(holder)
        holder = undefined
      }

      return { start, dispose }
    }

    return {
      // `uiSession.sessionStatus` is deliberately absent: it is a plain property
      // before DSH 0.3.0-rc.1, so a hard inject would keep this fiber pending
      // forever there. The namespace fiber attaches to it either way.
      inject: ['slots', 'remote', 'locale', 'contextMenus', 'workspaces', 'sessions', 'uiSession'],
      // Installing has to finish before this fiber counts as loaded. The Remote
      // mount and the namespace fiber both belong to it, so a fire-and-forget
      // start lets a hot reload install the next instance while this one is
      // still registering, and the Host then rejects the duplicate.
      async apply(ctx) {
        const localeDisposer = ctx.locale.register(NS, dictionaries)
        const translate = ctx.locale.bind(NS)
        let localeLive = true
        let namespaceFiber
        let remoteDisposer
        let trailingDisposer
        const localDisposers = []
        // Belt and braces: an instance whose teardown never ran still owns Host
        // registrations under these ids, and one duplicate used to take the row
        // markers down with them. Retire whatever is left before registering.
        const stale = globalThis.__dshWorkspaceImproveStale
        if (Array.isArray(stale)) {
          for (const dispose of stale.splice(0).reverse()) {
            try { dispose() } catch { /* the previous instance may be partial */ }
          }
        }
        globalThis.__dshWorkspaceImproveStale = localDisposers
        // Badges are rebuilt from the live snapshots; the preferences are read on
        // every paint so a settings change and a state change share one path.
        let badges = ''
        let refreshBadges
        const paint = () => {
          // A replacement drops the claimed sheet before this module loads, so a
          // detached node is repaired here instead of painted into nothing.
          if (!style.isConnected) document.head.appendChild(style)
          style.textContent = presentationCss(prefs.getSnapshot()) + badges
        }
        paint()
        // A colour or motion change has to rebuild the badges as well as the
        // stylesheet, so hand the notification to the Remote fiber once it exists.
        localDisposers.push(prefs.subscribe(() => {
          if (refreshBadges === undefined) paint()
          else refreshBadges()
        }))
        localDisposers.push(() => { style.textContent = '' })
        // A settings page of our own: these options only repaint the sidebar, so
        // they do not need a Host Config entry or a restart.
        localDisposers.push(ctx.slots.inject('settings.section', () => ctx.slots.register({
          name: 'settings.section', id: 'workspace-improve', order: 6,
          label: () => translate('settingsNav'),
          inject: () => ({ prefs, translate }),
        }, WorkspaceImproveSettings)))
        localDisposers.push(ctx.slots.inject('settings.section.icon', () => ctx.slots.register({
          name: 'settings.section.icon', id: 'workspace-improve', order: 6,
          label: () => translate('settingsNav'),
        }, WorkspaceImproveIcon)))
        // The header toggle is independent of the Host Remote fiber, so it is
        // live from the first paint instead of waiting for the mount round trip.
        const sectionToggle = createSectionToggle(translate)
        localDisposers.push(() => sectionToggle.dispose())
        sectionToggle.start()
        // One teardown for both paths: the fiber unloading, and an install that
        // only settled after the fiber had already unloaded. Every handle is
        // cleared before it is used, so a second call releases just what the
        // first one could not have seen yet.
        const teardown = async () => {
          refreshBadges = undefined
          if (globalThis.__dshWorkspaceImproveStale === localDisposers) globalThis.__dshWorkspaceImproveStale = undefined
          const trailing = trailingDisposer
          trailingDisposer = undefined
          if (trailing !== undefined) trailing()
          if (localeLive) {
            localeLive = false
            localeDisposer()
          }
          for (const dispose of localDisposers.splice(0).reverse()) dispose()
          const fiber = namespaceFiber
          namespaceFiber = undefined
          if (fiber !== undefined) await fiber.dispose()
          const remote = remoteDisposer
          remoteDisposer = undefined
          if (remote !== undefined) await remote()
        }
        let unloaded = false
        ctx.effect(() => async () => {
          unloaded = true
          await teardown()
        }, 'workspace-improve.presentation')

        try {
          const unmount = await ctx.remote.$mount(contribution)
          if (unloaded) {
            await unmount()
            return
          }
          remoteDisposer = unmount
          namespaceFiber = ctx.plugin({
            name: 'workspace-improve:remote-namespace',
            inject: ['remote.workspaceImprove'],
            async apply(remoteCtx) {
              const host = remoteCtx.get('remote.workspaceImprove')
              const store = createMarkerStore(remoteApi(host))
              // The marker state is one sidebar feature among several; a Host that
              // refuses to answer must not cost the row markers and the badges.
              try {
                await store.refresh()
              } catch (error) {
                console.warn('[workspace-improve] deferred state unavailable:', errorMessage(error))
              }
              if (unloaded) return

              localDisposers.push(ctx.slots.inject('contextMenu.icon', () => ctx.slots.register({
                name: 'contextMenu.icon', key: DEFERRED_MENU_ID,
              }, DeferredIcon)))

              // A refused menu contribution must not abort the rest of the fiber:
              // the entry costs one context-menu row, while aborting also removes
              // the row markers and the folded badges.
              try {
                localDisposers.push(ctx.contextMenus.register({
                  id: DEFERRED_MENU_ID, target: 'session', order: 170,
                  async resolve({ sessionId }, signal) {
                    try {
                      const state = await store.refresh()
                      if (signal.aborted) return []
                      const deferred = state.deferredSessionIds.includes(sessionId)
                      return [{
                        id: 'toggle', label: translate(deferred ? 'completeDeferred' : 'deferSession'),
                        failureLabel: translate('sessionOperationFailed'),
                        icon: { key: DEFERRED_MENU_ID },
                        run: async () => {
                          try {
                            await store.setSessionDeferred(sessionId, !deferred)
                            ctx.contextMenus.notify(translate(deferred ? 'deferredCompleted' : 'deferredMarked'), true)
                          } catch (error) {
                            ctx.contextMenus.notify(`${translate('sessionOperationFailed')}: ${errorMessage(error)}`, false)
                            throw error
                          }
                        },
                      }]
                    } catch (error) {
                      return [{
                        id: 'unavailable', label: `${translate('unavailable')}: ${errorMessage(error)}`,
                        disabled: true, icon: { key: DEFERRED_MENU_ID },
                      }]
                    }
                  },
                }))
              } catch (error) {
                console.warn('[workspace-improve] session menu unavailable:', errorMessage(error))
              }

              trailingDisposer = ctx.slots.inject('sidebar.session.row.trailing', () => ctx.slots.register({
                name: 'sidebar.session.row.trailing', id: 'workspace-improve-state', order: 40,
                locale: NS, inject: () => ({ store, sessionList: ctx.sessions.list }),
              }, SessionDecoration))

              // The Session status table is a plain property of `uiSession` before
              // DSH 0.3.0-rc.1 and a nested Cordis service since: a hard inject
              // would keep this fiber pending forever on 0.2.x, and a direct read
              // throws on 0.3.x without one. Take the service when it is already
              // active, the property when it exists, and otherwise wait for the
              // service with a child fiber that this namespace fiber disposes.
              let statusSource
              const NO_STATUS = new Map()
              const updateStyle = () => {
                if (unloaded) return
                badges = workspaceStatusCss(
                  ctx.workspaces.list.getSnapshot(),
                  ctx.sessions.list.getSnapshot(),
                  store.getSnapshot().deferredSessionIds,
                  statusSource === undefined ? NO_STATUS : statusSource.getSnapshot(),
                  colorValue(prefs.getSnapshot().completedColor),
                  prefs.getSnapshot().runningAnimation !== false,
                )
                paint()
              }
              const attachStatus = source => {
                if (unloaded || source === undefined) return
                statusSource = source
                localDisposers.push(source.subscribe(updateStyle))
                updateStyle()
              }
              refreshBadges = updateStyle
              localDisposers.push(
                store.subscribe(updateStyle),
                ctx.workspaces.list.subscribe(updateStyle),
                ctx.sessions.list.subscribe(updateStyle),
              )
              const activeStatus = ctx.get('uiSession.sessionStatus')
              if (activeStatus !== undefined) {
                attachStatus(activeStatus)
              } else {
                let propertyStatus
                try { propertyStatus = ctx.uiSession.sessionStatus } catch { propertyStatus = undefined }
                if (propertyStatus !== undefined) {
                  attachStatus(propertyStatus)
                } else {
                  remoteCtx.plugin({
                    name: 'workspace-improve:session-status',
                    inject: ['uiSession.sessionStatus'],
                    apply(statusCtx) { attachStatus(statusCtx.get('uiSession.sessionStatus')) },
                  })
                }
              }
              updateStyle()
            },
          })
          // ctx.plugin() hands back the fiber itself rather than a promise, so a
          // missing await here would report success before the slots exist.
          await namespaceFiber.await()
        } catch (error) {
          if (!unloaded) ctx.contextMenus.notify(`工作区展示优化加载失败 / Workspace presentation failed: ${errorMessage(error)}`, false)
        } finally {
          // A teardown that raced the mount released whatever existed then; this
          // covers anything it could not have seen yet.
          if (unloaded) await teardown()
        }
      },
    }
  },
})
