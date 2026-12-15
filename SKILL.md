---
name: dsh-setup-kit
description: 当用户要在 DeepSeek Harness（DSH）中配好「社区插件市场 DSH-Market + 输入框技能选择入口 + GitHub 仓库连接器」，或单独安装、修复、验证其中任意一项时使用。包含已实测的插件版本、安装顺序、验证方法与常见故障处置。
---

# DSH 增强三件套

把三个彼此独立、可单独选用的 DSH 能力一次配好：

| 能力 | 作用 | 主要产物 |
|---|---|---|
| **DSH-Market** | 在 DSH 里浏览、搜索、一键安装社区插件 | npm 插件 `dshmarket` |
| **技能选择入口** | 在输入框 `＋` 旁加「技能」按钮，列出当前会话可用技能，选中后插入 `/技能名` | 本地插件 `plugins/dsh-skill-entry/` |
| **GitHub 连接器** | 接入 GitHub 官方 MCP，让 agent 读写仓库、Issue、PR、Actions | npm 插件 `@lornatang/dsh-github` |

三项互不依赖：用户只要其中一项，不要顺手装另外两项。**先确认现状再安装，能复用就不重装。** 只在用户明确要求改动 DSH 或其 profile 时执行安装；第三方插件会在 DSH 主进程执行代码，安装前向用户确认来源、版本与用途。

## 0. 先确认环境与现状

1. **认出 profile**：DSH Desktop 通常是 `desktop`；`dsh web` 通常是 `web`。以 `DSH_PROFILE` / `DSH_PROFILE_DIR` 为准；没有环境变量时看 `~/.dsh/profiles/` 下的目录名。Desktop 与 `dsh web` 的 profile 不通用，装错位置在另一个入口看不到。
   DSH Desktop 随附的 CLI 命令通常在 `<安装目录>/resources/runtime/cli/bin/dsh.cmd`（Windows，以实际安装为准）；Desktop 上优先用应用内管理器或 `plugin_manager`。
2. **查已装内容**：有 `plugin_manager` 时用 `list_bundles` / `list_plugins`；没有时读取 `<profileDir>/package.json` 的 `dsh.profile.bundles` 与 `dependencies`，以及 `cordis.patch.yml` 中的 `disabled` 行。也可运行随技能提供的自检：`node scripts/verify-toolkit.mjs`（只读；支持 `--json`、`--profile`、`--dsh-home`、`--expect`，需要 Node 18+）。
3. **给用户一个现状结论**：哪项已装、哪项缺失、是否要全部安装。缺什么装什么；不要把 `dshmarket` 和官方市场插件互相搞混。

## 1. DSH-Market（社区插件市场）

- 包名是 **`dshmarket`**（一个词，没有短横线）；实测基线 `1.88.1`（npm 最新 `1.88.2`）。官方实验性市场 `@deepseek-ai/dsh-experimental-plugin-market-bundle` 提供的是「发现（Discover）」自定义索引页，**不是**同一个东西。
- **安装**：
  - 有 `plugin_manager`：`install_bundle` → `target: "dshmarket"`（需要锁定版本时写 `dshmarket@<version>`）。
  - Desktop 界面：**插件 → 添加插件** → 输入 `dshmarket` → 安装 → 立即启用。
  - 命令行：非 Desktop profile 可直接 `dsh plugin --profile <profile> add dshmarket` 后重启。Desktop profile 优先用应用内管理器；若确实用 CLI，需用 Desktop 随附的 `dsh` 命令并先完全退出 Desktop（npm 版 CLI 会拒绝 `--profile desktop`）。**不要**给 `--profile web` 安装后期待它出现在桌面端。
- **入口**：DSH 0.2.1+ 在 **插件 → 插件市场**；旧版在 **设置 → 插件市场**；设置里若仍有入口，那是正在下线的旧入口。装好后刷新页面。
- **官方市场**：默认不用动。仅当用户明确要求「只保留一个市场 / 去掉官方发现（Discover）页」或出现冲突时，才 `set_bundle` 把 `@deepseek-ai/dsh-experimental-plugin-market-bundle` 设为 `enabled: false`；这不是 dshmarket 的安装前提，也不会卸载 dshmarket。
- **选型依据**（2026-12-14 的 npm 近 30 天下载量）：`dshmarket` 977,522；`@dsh-market/plugin` 34,198；`dsh-market-pro` 19,818；`dsh-plugin-market` 1,656。用户要「下载量最多」时按此选，但安装前应现场用 npm 数据复核。
- 详细步骤、`/find-plugin`、可点击安装卡片与排障见 [references/market.md](references/market.md)。

## 2. 技能选择入口（输入框旁的「技能」按钮）

- 源码就在本技能 `plugins/dsh-skill-entry/`。DSH 0.3.0-rc.2 **已经内置** `/` 技能建议：在编辑器输入 `/` 可从建议中选择技能。本插件额外提供输入框 `＋` 旁的**常驻「技能」按钮**，不输入 `/` 也能浏览、搜索并按描述选择。它是纯客户端 UI 插件（Host 半边是空壳），不改技能目录，也不发送消息：点按钮 → 列出当前会话可用技能 → 选中后把 `/技能名 ` 插入草稿。
- **安装**：
  1. 把 `plugins/dsh-skill-entry/` 复制到**不会被随手删除**的稳定目录（例如当前工作区的 `dsh-skill-entry/`）。profile 用 `link:` 指向它，删掉目录插件就失效。
  2. 有 `plugin_manager`：`install_bundle` → `target: "<该目录的绝对路径>"`；然后确认 `list_plugins` 中 `include:skill-entry` 的 `enabled` 为 `true`，若为 `false` 用 `set_plugin` 打开。安装、启用后刷新页面。
  3. 验证：输入框 `＋` 旁出现「技能」按钮；`cordis_inspect` 的客户端 `Slots` 查询 `conversation.input.left`，占用者中应有 `skill-entry` 且 `active: true`。
- 列表是**会话级**的：换 Agent 预设或工作区后会自动刷新；全新会话在第一条消息前可能短暂为空；子 Agent 会话没有技能目录，列表为空是正常现象。
- 想改按钮位置、图标、文案，或增加「选完直接发送」、快捷键、置顶等，改 `plugins/dsh-skill-entry/client.js` 即可，刷新页面（必要时重启 DSH）生效。细节与排障见 [references/skill-picker.md](references/skill-picker.md)。

## 3. GitHub 连接器

- 包名 `@lornatang/dsh-github`；实测基线 `0.1.16`。它把 GitHub 官方 MCP 服务接入 DSH，工具以 `mcp__github__*` 暴露，并在设置页增加 GitHub 连接页（第三方包，Apache-2.0）。
- **安装**：有 `plugin_manager` 时 `install_bundle` → `target: "@lornatang/dsh-github@0.1.16"`（或用户指定的版本；先确认）；安装后启用、刷新/重启，打开 **设置 → GitHub**。
- **授权由用户在设置页自己操作**，不要替用户填令牌，也不要把令牌发到聊天里：
  1. **Connect with GitHub**（推荐）：点蓝色按钮，页面显示 8 位一次性验证码，在 GitHub 上登录并确认。**默认会申请 8 个 scope**：`repo`、`read:org`、`workflow`、`read:user`、`notifications`、`read:project`、`gist`、`security_events`（实际范围受账号/组织策略限制；`oauthScopes` 只能追加、不能缩小）。若用户只要最小权限，改用下一条的 Personal Access Token。别点成 **Connect with GitHub CLI**（需要本机安装并登录 `gh`）。
  2. 设备授权页打不开、一直 404 或看不到验证码时，改用 **Personal Access Token**：在 GitHub 生成 `ghp_` 令牌（`repo`、`read:org`、`workflow`），粘贴到 **Settings → GitHub** 的令牌框并点 **Connect with token**。
- **验证**：连接后调用 `mcp__github__get_me` 应返回账号；再用 `search_repositories` 或 `get_file_contents` 做一次只读读取。设置页状态应为 Connected。
- 凭据由插件加密保存在 `<profile>/data/dsh-github-*.json`（密钥来自系统凭据存储或 `DSH_GITHUB_ENCRYPTION_KEY`），**不要读取、复制或提交**；写操作仍受 DSH 审批策略约束。
- 详细步骤、无界面/无 keyring 场景、权限与排障见 [references/github.md](references/github.md)。

## 4. 最后验证与交付

- 运行 `node scripts/verify-toolkit.mjs` 做只读自检（默认三项都期望通过；只装了一部分时用 `--expect market,github` 之类）。它只读 profile 的 `package.json`、`cordis.patch.yml`、`node_modules` 与 GitHub 凭据文件是否存在，不读取令牌内容。
- 有 `plugin_manager` / `cordis_inspect` 时再核对：`list_bundles` 的 `enabled`/`installed`、`list_plugins` 的行状态、`Slots` 的 `skill-entry`。
- 交付时逐项说明：装了什么版本、入口在哪、哪些需要用户手动点（GitHub 授权、刷新/重启）、验证结果、未验证项。不要把「已安装」说成「已授权」，也不要把「已加载」说成「已测试所有功能」。

## 安全边界

- 只改用户明确要求的项；不要为了「顺手」禁用官方插件、删除本地目录或改 profile 里的其他配置。
- 第三方插件在 DSH 主进程执行代码：安装前核对包名、版本、来源；优先官方/知名来源；不安装来源不明的同名包。
- 不把令牌、凭据、私有仓库内容写进仓库、日志或聊天；不提交 `.dsh`、profile 目录或 `node_modules`。
- 不要用 `dsh plugin --profile web add ...` 去修 Desktop 的问题（会装进 `profiles/web`）；Desktop 优先用应用内管理器，确实用 CLI 管理 desktop 需 Desktop 随附命令并先完全退出 Desktop。
- 版本会变化：`dshmarket` 与 `@lornatang/dsh-github` 的实测版本仅作基线；升级前先看兼容性，安装后按上面步骤复核。

## 资源

| 文件 | 用途 |
|---|---|
| `references/market.md` | DSH-Market 安装、选型、入口、安装卡片与排障 |
| `references/skill-picker.md` | 技能选择入口的原理、安装、验证、定制与排障 |
| `references/github.md` | GitHub 连接器、授权方式、验证与排障 |
| `plugins/dsh-skill-entry/` | 可直接安装的技能选择入口插件源码 |
| `scripts/verify-toolkit.mjs` | 三件套只读自检脚本 |
| `tests/` | 自检脚本的测试 |
