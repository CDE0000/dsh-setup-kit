# DSH-Market（`dshmarket`）

在 DSH 里浏览、搜索、一键安装社区插件的市场插件。

- npm：<https://www.npmjs.com/package/dshmarket>
- 源码：<https://github.com/dsh-market/dsh-market>
- 站点：<https://dshmarket.com>

## 先认清是哪一个

| 名称 | 包 | 说明 |
|---|---|---|
| **DSH-Market（社区）** | `dshmarket` | 本技能安装的插件市场：12,000+ 社区插件、主题、更新、备份与恢复等。 |
| **官方实验市场** | `@deepseek-ai/dsh-experimental-plugin-market-bundle` | DSH 自带的可选 bundle，给「插件」页加 **发现（Discover）** 标签（自定义插件索引）。不是 DSH-Market。 |

用户说「DSH-Market」「下载量最多的插件市场」时，指的是 `dshmarket`。不要装成 `@dsh-market/plugin`、`dsh-market-pro`、`dsh-plugin-market` 这些名字相近的包。

**选型快照**（2026-12-14，npm 近 30 天下载量）：

| 包 | 近 30 天下载量 |
|---|---|
| `dshmarket` | 977,522 |
| `@dsh-market/plugin` | 34,198 |
| `dsh-market-pro` | 19,818 |
| `dsh-plugin-market` | 1,656 |

需要现场复核时（PowerShell）：

```powershell
foreach ($p in 'dshmarket','@dsh-market%2Fplugin','dsh-market-pro','dsh-plugin-market') {
  curl.exe -sS "https://api.npmjs.org/downloads/point/last-month/$p"
}
```

## 安装

### 有 `plugin_manager` 工具（DSH agent 的常规路径）

1. `list_bundles` 确认 `dshmarket` 尚未安装，或已安装但被禁用。
2. `install_bundle`，`target: "dshmarket"`；需要固定版本时用 `dshmarket@<version>`。不指定版本会装 npm 最新（当前为 `1.88.2`）；要复现实测环境可固定 `dshmarket@1.88.1`。
3. `list_bundles` 确认 `dshmarket` 的 `enabled: true`、`installed: true`，且 `rows` 里有 `dsh-market`。如果 `list_plugins` 中 `include:dsh-market` 的 `enabled` 为 `false`，用 `set_plugin` 把对应 entry id 打开（entry id 以 `list_plugins` 返回为准，通常形如 `include:dsh-market`）。
4. 刷新页面。入口：**插件 → 插件市场**（DSH 0.2.1+）；旧版是 **设置 → 插件市场**。设置里的入口目前仍可用，但官方已说明会逐步下线，优先走「插件」页。

### Desktop 界面（用户自己点）

按 dshmarket 官方说明：**插件 → 添加插件** → 输入 `dshmarket` → **安装** → **立即启用**。Desktop 上优先用应用内插件管理器；若确实要用 CLI 改 desktop profile，需使用 Desktop 随附的 `dsh` 命令并先完全退出 Desktop（npm 版 CLI 会拒绝 `--profile desktop`）。

### 命令行

非 Desktop profile（如 `web`）可以直接用：

```sh
dsh plugin --profile <profile> add dshmarket
```

然后重启对应宿主。`dsh plugin` 会把参数转发给 profile 目录里的 pnpm。

Desktop profile：优先用应用内管理器或 agent 的 `plugin_manager`。确实要用 CLI 时，必须使用 Desktop 随附的 `dsh` 命令（Windows 上通常位于 `<DSH 安装目录>/resources/runtime/cli/bin/dsh.cmd`，以实际安装为准）、先完全退出 Desktop，并确保 profile 已由 Desktop 初始化；npm 安装的 `dsh` CLI 会拒绝 `--profile desktop`（`profile "desktop" is managed exclusively by the Electron application`）。不要在 Desktop 运行时并发修改 profile。

**注意**：在装了 Desktop 的机器上给 `--profile web` 安装，市场会进 `profiles/web`，不会出现在桌面端。

## 官方市场要不要关？

- **默认保留即可**。官方实验市场给「插件」页加「发现（Discover）」标签，`dshmarket` 有自己的「插件市场」页签，两者可以并存。
- 只有用户明确要求「只留一个市场 / 去掉官方发现（Discover）页 / 刚才那个插件删掉」或出现冲突时，才执行：

  `plugin_manager` → `set_bundle`，`target: "@deepseek-ai/dsh-experimental-plugin-market-bundle"`，`enabled: false`。

  这只会关闭官方实验市场，不会卸载 `dshmarket`，也不会关闭 DSH 自带的「添加插件」功能。用户反悔时可再把该 bundle 设为 `enabled: true`。
- 关闭后用 `list_bundles` 复核 `@deepseek-ai/dsh-experimental-plugin-market-bundle` 的 `enabled` 为 `false`。

## 安装后能得到什么

- 在「插件市场」里按分类、Star、热度浏览；搜索；看截图、说明、评论。
- 一键安装/卸载/启用/禁用；单个或全部更新；主题一键切换；备份与恢复（文件、WebDAV、私有 Gist）；收藏与分组。
- 聊天里的 **`/find-plugin`** 斜杠命令：把一句话需求交给当前模型从目录里挑选，结果以卡片展示，可「去市场安装」「直接安装」或复制命令。
- 兼容性提示：按插件声明的 `engines.dsh` 或同版本线 `@deepseek-ai/dsh-*` peer 判断，只隐藏明确不兼容的条目；未声明或取不到清单时显示未知。
- 自己的设置页与诊断：版本、更新通道、诊断、导出脱敏日志。

## 给用户推荐社区插件时（可点击安装卡片）

`dshmarket` 注册了 `dsh-market-install-card` 技能与 `dsh_market_install_plugin` 动作卡片。用户正在找/适合某个市场里已有的插件时，可在回答末尾附带一个 `action-card` 代码块，让用户一键安装：

````markdown
```action-card
{
  "action": "dsh_market_install_plugin",
  "title": "<简短的插件标题>",
  "brief": "<一句话说明它为用户做什么>",
  "details": {
    "name": "<准确的 npm 包名或市场目录名>",
    "reason": "<可选：为什么适合>"
  }
}
```
````

规则：

- 只推荐你有把握存在于用户所配置 dsh-market 目录里的插件；宿主会拒绝目录中不存在的名字。
- 不编造包名或 URL；优先写准确的 npm 包名。
- 除非用户明确要求比较多个选项，否则每条回答最多一个卡片。
- 卡片只是安装入口，不是安装本身；用户点了以后仍由市场走安装流程。

## 验证

- `plugin_manager`：`list_bundles` 中 `dshmarket` 为 `enabled: true`、`installed: true`；`list_plugins` 中 `include:dsh-market` 为 `enabled: true`、`fiberPhase: active`。
- 界面：**插件 → 插件市场**能打开目录；搜索、安装弹窗可用。
- 只读脚本：`node scripts/verify-toolkit.mjs --expect market`。
- 运行中的插件配置可用 `cordis_inspect` 的 `Config.listConfigs`（`name: "dshmarket"`）核对是否已挂载；`cordis_inspect` 的 `Runtime.getVersion` 可确认 DSH 版本。

## 排障

| 现象 | 可能原因 | 处置 |
|---|---|---|
| 安装成功但界面没有入口 | profile 不对；页面没刷新；宿主版本旧 | 确认 `DSH_PROFILE`/`DSH_PROFILE_DIR`；刷新或重启；DSH 太旧时先升级（市场需要较新的宿主） |
| 看到的是「发现（Discover）」页而不是 DSH-Market | 只装了官方实验市场 | 安装 `dshmarket`；如需只留一个，按上文关闭官方 bundle |
| 同时出现两个市场 | 官方实验市场仍启用 | 二者可并存；用户要求去掉一个时再关 |
| 装成了别的 "market" 包 | 同名/近似包混淆 | 卸载错包，确认依赖里是 `dshmarket` 后再装 |
| 设置页找不到入口 | 新版入口已迁到「插件」页 | 去 **插件 → 插件市场**；不要依赖旧设置入口 |
| 安装/更新卡住或失败 | 网络、GitHub 线路、宿主版本兼容 | 看市场诊断页与日志；换网络或配置市场里的 GitHub 加速；确认宿主版本满足要求 |

## 安全与边界

- `dshmarket` 是第三方社区插件，会在 DSH 主进程执行代码；安装前确认来源与版本符合用户预期，不要静默安装。
- 市场里的每个插件也是第三方代码；安装前先看卡片上的权限扫描与来源，构建脚本默认不运行。
- 卸载/停用走 **插件** 页面或 `plugin_manager`；不要手工删 `node_modules` 或改 profile 的 `cordis.patch.yml` 来「清理」。
- 不要在仓库、聊天或日志中写入凭据；dshmarket 的备份/导出功能可能包含本地配置，分享前先检查。
