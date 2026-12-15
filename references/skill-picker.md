# 技能选择入口（`dsh-skill-entry`）

一个纯客户端 DSH 插件：在输入框工具行 `＋` 旁增加「技能」按钮；点开列出当前会话可用的技能，选中后把 `/技能名 ` 插入草稿。它**不发送消息**，也**不代替你加载技能正文**——发出去才加载。

- 源码：本技能 `plugins/dsh-skill-entry/`（可直接安装）
- 包名：`@local/dsh-skill-entry`，实测版本 `1.0.0`
- 设计说明：`plugins/dsh-skill-entry/docs/DETAIL.md`

## 为什么需要它

DSH 0.3.0-rc.2 **已经内置** `/` 技能建议：在编辑器里输入 `/`，可从建议中选择技能（由 `@deepseek-ai/dsh-client-ui-skill` 注册的 `/` source 提供），也可以直接键入 `/name`。本插件提供的是另一个入口：输入框工具行 `＋` 旁的**常驻「技能」按钮**——不必先输入 `/`，点开即可用鼠标浏览、搜索当前会话技能并查看描述，选中后同样把 `/技能名 ` 插入草稿。列表跟随当前会话的 Agent 预设、工作区与已装技能变化。它只是一个输入辅助，不是新的技能来源，也不替代内置的 `/` 菜单。

## 工作原理（便于排障和定制）

| 部分 | 说明 |
|---|---|
| `package.json` | `dsh.bundle.patch` 指向 `cordis.patch.yml`；`dsh.client` 声明 `platform: "web"`、`immediately: true`、`inject: ["@deepseek-ai/dsh-client-ui-conversation"]`（客户端注入项），入口 `/.` 与 `./client`。 |
| Host `index.js` | 空 `apply()`，仅用于满足 bundle 需要一个 Host 行；不注册服务、工具或配置。 |
| Client `client.js` | 向 `conversation.input.left` 槽注册 `id: "skill-entry"`、`order: 20` 的控件；用 `createPortal` 把弹层挂到 `document.body`。 |
| 技能列表 | 通过页面的 `remote.skills.list({ sessionId })` 读取**当前会话**的技能目录；不自己扫描磁盘。 |
| 插入方式 | 优先用 `inputActions.captureInsertion()` / `insertText()`；失败再走 `appendDraft()`（会话绑定 + `requestDraftInitialization`）。两者都失败时提示用户手打 `/技能名`。 |
| 交互 | 支持搜索、`↑`/`↓`、`Enter`、`Esc`、点击外部关闭；`user-invocable` 的技能即使模型不可见也能被选中，并标「仅手动调用」。 |
| 语言 | `zh` / `en` 文案既注册到客户端 locale，也内置在 `client.js` 的 `MESSAGES` 作为兜底。 |

没有额外网络请求、没有文件写入、不读取凭据；它只消费页面已有的会话技能目录。

## 安装

### 有 `plugin_manager` 工具（推荐）

1. 把本技能的 `plugins/dsh-skill-entry/` 复制到一个**稳定的本地目录**，例如当前工作区的 `dsh-skill-entry/`。profile 会用 `link:` 指向它；**安装后不要删除这个目录**，否则插件失效。
2. `plugin_manager` → `install_bundle`，`target: "<该目录的绝对路径>"`。安装日志通常会显示 `+ @local/dsh-skill-entry 1.0.0 <- <路径>`。
3. 检查启用状态：`list_plugins` 中查找 entry `include:skill-entry`（或 `name: "@local/dsh-skill-entry"`）。若 `enabled` 为 `false`，用 `set_plugin` 把该 entry id 设为 `enabled: true`。
4. 刷新 DSH 页面。输入框 `＋` 旁应出现圆形「技能」按钮。

### 命令行

非 Desktop profile（如 `web`）如果本机有可用的 `dsh` 命令，可以直接：

```sh
dsh plugin --profile <profile> add <dsh-skill-entry 的绝对路径>
```

`dsh plugin` 把参数转发给 profile 目录里的 pnpm（本地目录会成为 `link:` 依赖）。随后重启宿主。

Desktop profile：优先用应用内管理器或 agent 的 `plugin_manager`。确实要用 CLI 时，必须使用 Desktop 随附的 `dsh` 命令、先完全退出 Desktop，并确保 profile 已由 Desktop 初始化；npm 安装的 `dsh` CLI 会拒绝 `--profile desktop`。不要在 Desktop 运行时并发修改 profile。

### 重新安装/更新插件源码

- 修改源码后无需重新构建（插件是手写 ESM/浏览器模块，无构建步骤）；刷新页面通常即可看到新版客户端，若仍显示旧版则重启 DSH。
- 如果改过 `package.json` 的 `name`，同步修改 `client.js` 顶部的 `id`、`cordis.patch.yml` 的 `name` 与 profile 依赖，否则模块 ID 会不一致。

## 验证

1. 界面：刷新后输入框 `＋` 旁出现「技能」按钮；点开能看到当前会话技能（如 `dsh-doc`、`dsh-setup-kit` 等，取决于会话和已装技能）。
2. 选择一项：草稿里应出现 `/技能名 `（带尾随空格），面板关闭；发送后按正常斜杠命令加载技能。
3. 运行时：
   - `list_plugins`：`include:skill-entry` 为 `enabled: true`、`fiberPhase: active`；
   - `cordis_inspect` → 客户端 `Slots.listSubTree`，`root: "conversation.input.left"`：`occupants` 中应有 `{ id: "skill-entry", order: 20, active: true }`。
4. 只读脚本：`node scripts/verify-toolkit.mjs --expect skill-picker`。

## 定制

都在 `plugins/dsh-skill-entry/client.js`：

| 想改什么 | 位置 |
|---|---|
| 按钮相对位置 | `slots.register` 里的 `order: 20`（同槽的 `agent-preset` 为 0；越大越靠右） |
| 按钮图标 | `SparkleGlyph` 的 SVG path；或替换成与 `＋` 一致的纯加号 |
| 按钮/面板文案 | `MESSAGES.zh` / `MESSAGES.en`；`locale/zh.json`、`locale/en.json` 是插件页标题与描述 |
| 按钮底色/尺寸 | `button` 的 `style`（当前 32×32 圆形，使用 `--dsw-specific-selector` 等主题变量） |
| 面板宽度/高度 | 面板 `style` 里的 `width` / `maxHeight` |

可继续做的方向（当前**未实现**，需要自己改代码并测试）：选完直接发送、常驻快捷键（如 `Ctrl+J`）、常用技能置顶、按 Agent 预设过滤。直接发送会改到会话输入/提交路径，务必保留原有的「仅插入」行为或做成开关。

改完刷新页面；如改了 Host 半边或清单，按 DSH 插件管理方式重载/重启。

## 卸载

1. `plugin_manager` → `remove_bundle`（`target: "@local/dsh-skill-entry"`），或在 **插件** 页面移除/停用「技能选择入口」。
2. 确认已移除后，再删除工作区里的 `dsh-skill-entry/` 目录。顺序反过来会让 profile 留下坏链接。

## 排障

| 现象 | 可能原因 | 处置 |
|---|---|---|
| 刷新后没有「技能」按钮 | 插件未启用；页面未刷新；Host 版本/槽位变化 | `list_plugins` 看 `include:skill-entry` 是否 `enabled` 且 `active`；刷新/重启；`Slots` 查 `conversation.input.left` 是否有 `skill-entry` |
| 插件加载失败 | 源目录被删或移动；`client.js` 语法错误 | 看 DSH 日志/浏览器控制台；确认 `node_modules/@local/dsh-skill-entry` 链接目标存在；改回后刷新 |
| 列表为空 | 全新会话还没发第一条消息；子 Agent 会话；确实没有可用技能 | 先发一条消息再打开；子 Agent 属正常；确认会话技能目录 |
| 列表加载失败 | 页面拿不到技能目录 remote；会话未就绪 | 点「重试」；刷新；确认当前是普通会话（非子 Agent） |
| 选中后没插入 | 草稿正在提交/被锁定；输入区结构变化 | 按提示手打 `/技能名`；等提交结束再试；检查 `insertFailed` 提示 |
| 面板位置不对 | 输入框停靠位置/缩放变化 | 插件按按钮 `getBoundingClientRect()` 计算位置并限制在视口内；确认没有额外 CSS 覆盖 |

## 安全边界

- 本插件不发送消息、不写文件、不联网；它只读取当前会话技能目录并改草稿。
- 复制的源码属于本技能；安装前可先看 `client.js` 确认没有意外逻辑。
- 不要把 `node_modules` 或 profile 目录提交到仓库；`dsh-skill-entry` 只需要 `package.json`、`index.js`、`client.js`、`cordis.patch.yml`、`locale/`、`icon.svg`、`docs/`。
