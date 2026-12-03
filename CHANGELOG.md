# Changelog

## 2.0.1 — 2026-12-03

- Restrict running and completed Session title decorations to the Session's own main Agent, excluding subagent Sessions.
- Require an explicit main-Agent stop before showing completed titles or collapsed Workspace completion badges; unknown running states no longer count as completed.

## 2.0.0 — 2026-11-26

- Add a **Workspace presentation** settings section: completed color (five theme presets plus a custom picker), completed weight, and the running-title animation. Preferences live in `localStorage`, apply immediately and survive reloads.
- Add an expand/collapse-all control to the workspace block header, between the title and the inline search field.
- Drop duplicate header controls left behind by a hot reload.
- Finish installing (Remote mount and namespace fiber) before the fiber counts as loaded, so a hot reload can no longer double-register; a refused context-menu contribution is logged instead of aborting the row markers and the collapsed badges.
- Collapsed Workspace badges always come from the live snapshots, so folding a Workspace paints its badge without waiting for an unrelated state change.
- Collapsed workspace status no longer counts subagent Sessions, whose completion-unread flag can never be cleared.
- The **稍后处理** context-menu entry now renders the same clock glyph as the row marker.
- Marketplace metadata: scoped `engines.dsh` range, `publishConfig`, icon, repository and author fields, bilingual README.
