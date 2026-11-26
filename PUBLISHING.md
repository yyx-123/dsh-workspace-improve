# 上架说明

这份文档记录 dsh-workspace-improve 进入 DSH 插件市场需要做的事。仓库本身已经满足大部分代码侧要求，剩下的步骤需要 GitHub 与 npm 的账号权限。

## 一、市场收录的机制

插件市场（dshmarket）的目录来自 **awesome-dsh-plugin** 列表：

- 目录地址：`https://awesome-dsh-plugin.com/plugins.json`（由 awesome-dsh-plugin 仓库的 `data/plugins/*.yml` 生成）。
- DSH 0.2.1+ 也可在「插件 → 发现 → 索引源」添加 `https://cdn.jsdelivr.net/npm/dsh-plugin-catalog/index.json`。
- **上架 = 向 awesome-dsh-plugin 提一个只增加一个 yml 文件的 PR。** 不要往 dshmarket 仓库提条目。

收录规则（`contributing.md`）：

| 检查项 | 要求 | 本仓库状态 |
| --- | --- | --- |
| `dsh.bundle` manifest | `package.json` 里必须有 `dsh.bundle`（只有 `dsh.client` 不可安装） | ✅ `dsh.bundle.patch` 指向 `cordis.patch.yml` |
| 真实可用的代码 | 占位仓库 / 纯 README 不收 | ✅ |
| 仓库创建满 1 天 | CI 自动检查 | ✅ 2026-11-26 17:26 创建（24 小时门禁到 2026-11-27 17:26 解除） |
| 活跃维护 | 长期停更会被移除 | ✅ |
| `dsh-plugin` topic | 仓库需打上该 topic | ✅ `dsh-plugin`、`dsh` |
| 描述属实 | 按代码核对，夸大是打回主因 | ✅ |

npm 发布不是硬性门槛：没有 npm 版本的条目仍然列出，只是安装命令退化为 GitHub 源；发布后会获得一键安装与版本更新能力。首个版本 [`dsh-workspace-improve@2.0.0`](https://www.npmjs.com/package/dsh-workspace-improve) 已发布，`dsh plugin add dsh-workspace-improve` 可直接安装。

## 二、三步操作（1、2 已完成，3 待执行）

### 1. 建公开 GitHub 仓库（已完成）

仓库本地已经 `git init` 并完成首个提交（分支 `main`），`package.json` 的 `repository`/`homepage`/`bugs` 与 LICENSE 都已指向 `yyx-123`。在 GitHub 用 `yyx-123` 新建公开仓库 `dsh-workspace-improve`（不要勾选自动生成 README），然后：

```bash
cd /Users/yyx/IdeaProjects/dsh-workspace-improve
git remote add origin git@github.com:yyx-123/dsh-workspace-improve.git
git push -u origin main
```

在仓库设置里添加 topic：`dsh-plugin`、`dsh`。

> 创建时间必须满 24 小时才能过 CI。今天建仓、明天提 PR 是最快的节奏。

### 2. 发布 npm 包（已完成，首个版本 2.0.0）

首个版本已发布：<https://www.npmjs.com/package/dsh-workspace-improve>（`latest` = `2.0.0`，13 个文件、22.4 kB、解包 67.5 kB）。

```bash
cd /Users/yyx/IdeaProjects/dsh-workspace-improve
npm publish --access public            # 未开 2FA 会被 E403 拒绝
npm view dsh-workspace-improve version # 只看 metadata，不代表 tarball 可下载
```

两个已经踩过的坑，下次照抄：

- **2FA**：npm 现在要求发布必须满足 2FA。用 `npm publish --otp=<6 位码>`，或使用勾选 **Bypass two-factor authentication (2FA)** 的 Granular Access Token（`Packages and scopes → Read and write (publish and stage)`，`Organizations → No access`）。发布时把 token 写进一次性 `--userconfig` 文件，用完删除，不要落到 `~/.npmrc`。
- **异步落库**：`PUT` 返回 **202**，包名先出现一个 `0.0.0-stage` 占位版本；真实版本的 tarball 约 3–5 分钟后才返回 200。判断是否真的可安装，用 `curl -s -o /dev/null -w '%{http_code}' https://registry.npmjs.org/dsh-workspace-improve/-/dsh-workspace-improve-2.0.0.tgz`，而不是只看 `npm view`。

改动代码后升级 `version` 再发布；DSH 的市场用版本号判断可升级。

### 3. 向 awesome-dsh-plugin 提 PR

Fork `https://github.com/awesome-dsh-plugin/awesome-dsh-plugin`，新增一个文件：

`data/plugins/yyx-123__dsh-workspace-improve.yml`

```yaml
url: https://github.com/yyx-123/dsh-workspace-improve
name: yyx-123/dsh-workspace-improve
category: ui
description:
  en: Refines the DSH sidebar with workspace typography, configurable completed and running Session styles, an expand-all control, and persistent deferred Session markers.
  zh: 优化 DSH 侧边栏：工作区字形层级、可配置的完成态与进行中样式、一键展开/收起全部工作区，以及持久化的「稍后处理」标记。
icon: https://raw.githubusercontent.com/yyx-123/dsh-workspace-improve/main/assets/icon-512.png
```

注意：

- `category` 取 `ui`（可用值：`agi ui usage theme model identity session memory tools wsl browser vision voice docs skill workflow git notify dev security remote market fun`）。
- `description.en` 必填、单行、以句号结尾；含 `: ` 时必须加引号。
- 不要在 yml 里写注释。
- 文件名必须与 `url` 推出的 slug 一致（`owner__repo.yml`）。
- 一个 PR 只加自己的文件，不要手工改两个 README。

本地自检（CI 跑的是同一套校验）：

```bash
npm ci && node scripts/generate-readme.mjs
```

然后提交 PR，标题例如 `Add yyx-123/dsh-workspace-improve`。CI 会校验 manifest、仓库年龄、文件名与描述格式，维护者再读一遍仓库决定是否合并。合并后目录重新生成，通常一天内出现在市场里。

## 三、发布后验证

1. **市场页**：DSH → 插件市场 → 发现，搜索 `workspace`；或直接在「插件 → 添加插件」里输入包名。
2. **命令行安装**（用 App 自带 CLI，不要用系统里 0.1.0-rc.6 的 `dsh`）：

```bash
PATH="/Applications/DeepSeek Harness.app/Contents/Resources/runtime/primary-runtime/dependencies/pnpm/bin:$PATH" \
  "/Applications/DeepSeek Harness.app/Contents/Resources/runtime/cli/bin/dsh" \
  plugin --profile desktop add dsh-workspace-improve
```

3. **兼容性**：dshmarket 的 `verify.js` 会把插件判为 live / broken / incompatible / restart。本仓库 `engines.dsh` 为 `>=0.2.2-rc.5 <0.3.0-0`，宿主升级到 `0.3.x` 之前不会被判不兼容；到 `0.3` 时需要先发布适配版本。

## 四、后续版本注意

- 每次发布前跑 `npm run check && npm test`（当前 36 个用例）。
- 修改 `engines.dsh` 要实际验证新宿主版本，`verify.js` 一旦发现该字段就忽略 peer 依赖，范围写宽了不会报错，只会静默跑不起来。
- 市场卡片使用 GitHub 上的**位图**图标（png/jpg/jpeg/webp），矢量 SVG 不收。仓库里的 `icon.svg` 只用于 DSH 插件详情页；市场卡片用 `assets/icon-512.png`（由 `icon.svg` 等比放大加浅底，512×512），yml 里的 `icon:` 已指向它的 raw 地址。改了图标记得同步这张 png。
