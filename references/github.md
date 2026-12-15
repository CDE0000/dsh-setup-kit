# GitHub 连接器（`@lornatang/dsh-github`）

把 GitHub 官方 MCP 服务接入 DSH：在设置页完成授权后，agent 会得到一组 `mcp__github__*` 工具，可读取/写入仓库文件、查看和创建 Issue、PR、Actions 等。

- npm：<https://www.npmjs.com/package/@lornatang/dsh-github>
- 源码：<https://github.com/Lornatang/dsh-plugin/tree/main/packages/integrations/dsh-github>
- 实测基线：`0.1.16`（2026-12-15 时亦为最新）；Apache-2.0；要求 Node.js ≥ 22.19。

## 安装

### 有 `plugin_manager` 工具（推荐）

1. `list_bundles` 确认 `@lornatang/dsh-github` 是否已安装、是否被禁用。
2. `install_bundle`，`target: "@lornatang/dsh-github@0.1.16"`（或用户指定版本；先确认版本可用）。
3. `list_bundles` 确认 `enabled: true`、`installed: true`，行里有 `github`；若 `list_plugins` 中 `include:github` 被禁用，用 `set_plugin` 打开（entry id 以返回为准）。
4. 刷新页面；必要时重启 DSH。打开 **设置 → GitHub**。安装前没有「设置 → GitHub」是正常的，装好并加载后才出现。

### Desktop 界面（用户自己点）

**插件 → 添加插件** → 输入 `@lornatang/dsh-github` → 安装 → 启用；刷新/重启后进 **设置 → GitHub**。Desktop 上优先用应用内插件管理器；若确实要用 CLI 改 desktop profile，需使用 Desktop 随附的 `dsh` 命令并先完全退出 Desktop（npm 版 CLI 会拒绝 `--profile desktop`）。

### 命令行

非 Desktop profile（如 `web`）可以直接用：

```sh
dsh plugin --profile <profile> add @lornatang/dsh-github
```

然后重启宿主，在对应 profile 的 **设置 → GitHub** 中连接。

Desktop profile：优先用应用内管理器或 agent 的 `plugin_manager`。确实要用 CLI 时，必须使用 Desktop 随附的 `dsh` 命令、先完全退出 Desktop，并确保 profile 已由 Desktop 初始化；npm 安装的 `dsh` CLI 会拒绝 `--profile desktop`。不要在 Desktop 运行时并发修改 profile。

## 授权（由用户在设置页操作）

打开 **设置 → GitHub**，三种方式任选其一：

### 1. Connect with GitHub（设备授权，推荐）

1. 点蓝色的 **Connect with GitHub**（不是 **Connect with GitHub CLI**）。
2. 页面进入等待状态，随后显示 **8 位一次性验证码**（不是个人访问令牌）。
3. 在打开的 GitHub 页面登录并输入验证码、确认授权。**设备授权默认会请求 8 个 scope**：`repo`、`read:org`、`workflow`、`read:user`、`notifications`、`read:project`、`gist`、`security_events`（实际范围受账号/组织策略限制）。`oauthScopes` 配置只能在此之上追加，**不能缩小**默认范围；如果用户只想要最小权限，改用下面的 Personal Access Token（`repo`、`read:org`、`workflow`）。
4. 回到 DSH，状态变为 **Connected**；失败或取消会保留原有连接。

### 2. Connect with GitHub CLI

前提：DSH 宿主上已安装 `gh` 并执行过 `gh auth login`。桥接通过 `gh auth token` 读取当前 `github.com` 令牌；令牌不会写入 profile。没有 `gh` 时不要点这个按钮，直接失败。

### 3. Connect with token（个人访问令牌，设备授权不可用时的稳定替代）

在浏览器打开 <https://github.com/settings/tokens/new>：

1. 确认登录的是要连接的账号；**Note** 填 `DSH GitHub`；**Expiration** 按需选（如 30 天）。
2. 勾选权限：`repo`（整项，含仓库读写）、`read:org`、`workflow`。
3. 生成并复制 `ghp_` 开头的令牌（只显示一次）。
4. 回到 **设置 → GitHub**，粘贴到 **Or use a GitHub personal access token** 的输入框，点 **Connect with token**。

**不要把令牌发到聊天里，也不要写进文件/仓库。** 如果误发，立刻到 GitHub 撤销并重新生成。

## 验证

- 设置页显示 **Connected** 及可用工具数量。
- 调用 `mcp__github__get_me`：应返回登录账号与基本信息。
- 再做一次只读调用，如 `mcp__github__search_repositories` 或 `mcp__github__get_file_contents`，确认能读到目标仓库。
- 只读脚本：`node scripts/verify-toolkit.mjs --expect github` 会检查安装与**是否存在凭据文件**；它无法验证实时连接，连接状态以 `get_me` 为准。

## 默认能力与配置

- 工具名：`mcp__github__<name>`；默认工具集 `context,repos,issues,pull_requests,users,actions`。
- 写操作（服务端未标 `readOnlyHint: true` 的工具）仍会走 DSH 审批；只读工具与审批策略由 DSH 原有设置决定。
- 凭据加密保存在 `<profile>/data/dsh-github-<serverName>-<hash>.json`，密钥来自系统凭据存储（`@napi-rs/keyring`）或 `DSH_GITHUB_ENCRYPTION_KEY`（标准 Base64 的 32 字节）；无明文回退。**不要读取、复制或提交**该目录。
- 需要改配置时，在 profile 的 `cordis.patch.yml` 里覆盖 `id: github` 的 `config`：

  | 字段 | 默认值 | 说明 |
  |---|---|---|
  | `serverName` | `github` | 工具前缀与凭据身份 |
  | `url` | `https://api.githubcopilot.com/mcp/` | GitHub MCP 端点；除回环 HTTP 外必须 HTTPS |
  | `toolCallTimeoutMs` | `60000` | 连接、发现和工具调用的超时毫秒数 |
  | `toolsets` | `context,repos,issues,pull_requests,users,actions` | 传给服务端的工具集 |
  | `readOnly` | `false` | 设为 `true` 时只请求只读工具 |
  | `credentialSource` | `saved` | `saved` / `env`（`GITHUB_TOKEN`）/ `gh` |
  | `oauthClientId` | 内置应用 ID | 改用自建 OAuth App 时填写；需启用 Device Flow |
  | `oauthScopes` | 空 | 设备授权**额外**申请的 scope（逗号/空格分隔，须为 GitHub 合法 scope）；只在默认 8 项之上追加，不能减少 |

- 无界面宿主：`credentialSource: env` 并在 DSH 进程环境中提供 `GITHUB_TOKEN`，或 `credentialSource: gh`；无系统凭据存储时，保存连接前需设置持久的 `DSH_GITHUB_ENCRYPTION_KEY`，重启后保持相同密钥与 profile 路径。

## 排障

| 现象 | 可能原因 | 处置 |
|---|---|---|
| 点了按钮马上报错 / 提示需要 `gh` | 点成了 **Connect with GitHub CLI**，本机没有安装或登录 `gh` | 改点 **Connect with GitHub**（蓝色按钮），或直接用 PAT |
| 看不到 8 位验证码 | 还在请求/等待中；点了 CLI；页面被刷新 | 留在 DSH 页面等几秒，状态变为 Waiting for GitHub authorization 后才会出现验证码；别刷新 |
| 设备授权页登录后 404 | 当前账号/网络无法打开 GitHub 设备授权页 | 不要再反复重试设备流；改用 **Personal Access Token** |
| 安装后设置里没有 GitHub | 没刷新/重启；bundle 被禁用；装到了别的 profile | 确认 profile 与 `list_bundles`；启用并刷新/重启 |
| 连接失败或工具缺失 | 网络、账号/组织策略、令牌权限、工具集或 DSH 日志 | 查设置页报错与日志；核对权限与 `toolsets`；重试连接 |
| 写操作被拒绝 | DSH 审批策略或 GitHub 权限不足 | 检查审批通道/策略与令牌权限；插件不会代替用户批准 |
| 安全密钥存储不可用 | 系统凭据存储被锁 | 解锁 keyring，或设置持久的 `DSH_GITHUB_ENCRYPTION_KEY` |
| 已存凭据无法解密 | 换过密钥或移动了 profile 路径 | 恢复原密钥与路径，或在设置页断开后重新连接 |
| 断开后令牌仍有效 | **Disconnect** 只删本地凭据并注销工具，不撤销 GitHub 令牌 | 需要彻底失效时，到 GitHub 设置里撤销该令牌/授权 |

## 安全与边界

- 第三方插件，会在 DSH 主进程运行并持有 GitHub 访问权限；安装前确认来源与版本。
- 设备授权默认申请 8 个 scope（见上），比 PAT 方案宽；要向用户如实说明，最小权限场景优先 PAT。
- 令牌只应输入 DSH 设置页；不要放进聊天、环境变量截图、仓库或脚本。
- `readOnly: true` 可作为只读场景的额外保护（但仍受账号权限约束）。
- 不要把 `data/` 下 `dsh-github-*.json`、`.credentials.yaml` 或整个 profile 提交到 Git。
- 每个 profile 只运行一个 DSH 进程；不要多进程同时写同一 profile 的凭据。
- 断开/卸载：先在 **设置 → GitHub** 点 Disconnect，再移除 bundle；`remove_bundle` 只卸载插件，不撤销上游凭据。
