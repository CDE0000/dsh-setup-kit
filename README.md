# dsh-setup-kit — DSH 增强三件套

把 DeepSeek Harness（DSH）里三个常用增强能力整合成一个可安装、可复用、可自检的 **DSH Skill**：

| 能力 | 提供什么 | 形态 | 实测基线 |
|---|---|---|---|
| **DSH-Market** | 在 DSH 里浏览、搜索、一键安装社区插件 | npm 插件 `dshmarket` | 1.88.1（npm 最新 1.88.2） |
| **技能选择入口** | 输入框 `＋` 旁的「技能」按钮；列出当前会话可用技能，选中后插入 `/技能名` | 仓库内置本地插件 `plugins/dsh-skill-entry/` | 1.0.0 |
| **GitHub 连接器** | 接入 GitHub 官方 MCP；agent 可读写仓库、Issue、PR、Actions | npm 插件 `@lornatang/dsh-github` | 0.1.16 |

> 这不是把三个插件打成一个插件包，而是一个**安装/配置/验证/排障一体化**的技能：它知道该装什么、装到哪个 profile、怎么确认装好，并把自研的技能选择入口源码直接内置在仓库里。三个能力彼此独立，可按需只装其中一项。

在 Windows 11 + DSH Desktop 0.3.0-rc.2 上实测（2026-12-14/15），使用真实 GitHub 账号完成过授权、仓库读取与文件上传验证。

> 技能选择入口的定位：DSH 0.3.0-rc.2 已内置 `/` 技能建议（输入 `/` 从建议中选择）；本仓库的插件额外提供输入框 `＋` 旁的常驻「技能」按钮，免输入 `/` 即可浏览、搜索和用鼠标选择。

## 安装到 DSH

仓库根目录就是技能目录（入口是 [SKILL.md](SKILL.md)）。把仓库放到 DSH 会扫描的技能根目录，例如：

- 用户级：`~/.dsh/skills/dsh-setup-kit/`
- 项目级：`<项目根>/.dsh/skills/dsh-setup-kit/`（或 `<项目根>/.agents/skills/dsh-setup-kit/`）

```powershell
git clone https://github.com/CDE0000/dsh-setup-kit "$HOME\.dsh\skills\dsh-setup-kit"
```

DSH 的 Standard / Creator 预设会通过 `@deepseek-ai/dsh-skill-filesystem` 扫描这些目录；如果你用的是没有挂载它的自定义预设，技能不会出现——换用 Standard/Creator，或在预设里挂载 `@deepseek-ai/dsh-skill-filesystem`。放入后当前会话的下一轮技能目录就会出现 `dsh-setup-kit`（实测无需重启；新会话也会直接看到）。

在 DSH 里可以直接说：

> 使用 dsh-setup-kit，帮我把插件市场、技能选择入口和 GitHub 连接器装好。

或手打 `/dsh-setup-kit`。技能会先检查现状，再只安装缺失项；GitHub 授权会引导你在设置页完成，令牌不经过聊天。

> Agent Skills 兼容格式：本仓库使用标准的 `SKILL.md`（YAML frontmatter 的 `name` + `description`）与 `references/`、`scripts/` 布局，其他支持该格式的客户端可按各自的安装方式安装本仓库。

## 使用示例

| 你的需求 | 可以直接这样说 |
|---|---|
| 一次配齐三项 | 使用 dsh-setup-kit，装好 DSH-Market、技能选择入口和 GitHub 连接器 |
| 只装插件市场 | 使用 dsh-setup-kit，只安装 DSH-Market，选下载量最多的那个 |
| 只装技能按钮 | 使用 dsh-setup-kit，把技能选择入口装到输入框旁边 |
| 连接 GitHub | 使用 dsh-setup-kit，连接我的 GitHub 仓库；如果设备授权打不开就改令牌 |
| 只看现状 | 使用 dsh-setup-kit，检查三件套是否都装好了 |
| 排查问题 | 使用 dsh-setup-kit，GitHub 设置页看不到 / 技能按钮没出现 / 市场入口找不到 |

## 仓库结构

```text
.
├── SKILL.md                      # 技能入口：流程、边界、决策
├── README.md                     # 本文件
├── LICENSE                       # MIT
├── references/
│   ├── market.md                 # DSH-Market：选型、安装、入口、安装卡片、排障
│   ├── skill-picker.md           # 技能选择入口：原理、安装、验证、定制、排障
│   └── github.md                 # GitHub 连接器：授权、配置、验证、安全、排障
├── plugins/
│   └── dsh-skill-entry/          # 可直接安装的技能选择入口插件源码（无构建步骤）
├── scripts/
│   └── verify-toolkit.mjs        # 只读自检脚本（无第三方依赖）
└── tests/
    └── verify-toolkit.test.mjs   # 自检脚本测试
```

## 自检

`scripts/verify-toolkit.mjs` 只读 DSH profile 的 `package.json`、`cordis.patch.yml`、`node_modules` 与 GitHub 凭据文件是否存在；不读取令牌内容、不联网、不写文件。

```powershell
# 检查当前/默认 profile（DSH_PROFILE_DIR → DSH_PROFILE → desktop）
node scripts/verify-toolkit.mjs

# 只检查其中几项
node scripts/verify-toolkit.mjs --expect market,skill-picker

# 指定 profile，或输出 JSON
node scripts/verify-toolkit.mjs --profile web
node scripts/verify-toolkit.mjs --json
```

退出码：`0` 全部期望组件已安装；`1` 有组件缺失、被禁用，或 `disabled` 值无法静态判断（如 `!!js` 表达式）；`2` 用法错误或 profile 无法读取。

Profile 解析优先级：`--profile-dir` > `--profile` > `--dsh-home`（配合 `DSH_PROFILE` 或默认 `desktop`）> `DSH_PROFILE_DIR` > `DSH_PROFILE` > `~/.dsh/profiles/desktop`。显式参数优先于环境变量；只读或切换 profile 时可用 `--profile-dir` 直接指定目录。

它**不验证 GitHub 的实时连接**（只看凭据文件是否存在）；连接状态用 `mcp__github__get_me` 验证，或在 DSH 的 **设置 → GitHub** 查看。

`cordis.patch.yml` 只做精简解析（顶层 block list、两空格缩进），复杂/flow-style patch 请以 `plugin_manager` 的 `list_plugins` 为准。

运行测试：

```powershell
node --test tests/verify-toolkit.test.mjs
```

## 安全边界

- 第三方插件会在 DSH 主进程执行代码；安装前核对来源、版本与用户意图，不静默安装。
- 令牌只应输入 DSH 设置页；不写入聊天、仓库、日志或截图。GitHub 凭据由插件加密保存在 `<profile>/data/`，不要提交。
- 不把 `.dsh/`、profile 目录、`node_modules/` 或任何 `.credentials.yaml` 提交到 Git。
- Desktop profile 优先用应用内插件管理器。不要用 `dsh plugin --profile web add ...` 修 Desktop 的问题（会装进 `profiles/web`）；确实要用 CLI 管理 desktop profile 时，需使用 Desktop 随附的 `dsh` 命令并先完全退出 Desktop，npm 版 CLI 会拒绝 `--profile desktop`。
- GitHub 设备授权默认申请 8 个 scope（`repo`、`read:org`、`workflow`、`read:user`、`notifications`、`read:project`、`gist`、`security_events`），只能追加不能缩小；最小权限场景请改用 PAT（`repo`、`read:org`、`workflow`）。
- 版本与入口会随 DSH 升级变化；升级后按技能里的验证步骤复核。

## 许可证

[MIT](LICENSE) © 2026 CDE0000。仓库内置的 `plugins/dsh-skill-entry/` 源码与技能本体使用同一许可。

## 相关链接

- DSH：<https://github.com/deepseek-ai/deepseek-harness>
- DSH-Market：<https://github.com/dsh-market/dsh-market> · <https://www.npmjs.com/package/dshmarket>
- dsh-github：<https://github.com/Lornatang/dsh-plugin/tree/main/packages/integrations/dsh-github> · <https://www.npmjs.com/package/@lornatang/dsh-github>
- 技能选择入口的说明：`plugins/dsh-skill-entry/docs/DETAIL.md`

## 已验证记录

- 2026-12-14/15，Windows 11，DSH Desktop 0.3.0-rc.2（profile `desktop`），Node 24.22.3。
- 当前 profile 自检 `3/3` 通过；`verify-toolkit` 测试 14 项全部通过。
- 技能放入 `<项目>/.dsh/skills/dsh-setup-kit/` 后出现在 DSH 会话技能目录。
- GitHub 连接器已用真实账号验证：`get_me`、`search_repositories`、`get_file_contents`、创建仓库与推送文件。
