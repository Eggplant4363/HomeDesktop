# 架构设计 — HomeDesktop

> 版本：v2.0 ｜ 更新：2026-11-04 ｜ 适用版本：v0.12.2
> 本版按当前代码（v0.12.2）重写；v1.0（2026-02-13）的插件 v1 模型已废弃，见 `PLUGIN_API.md`。

## 1. 分层

```
插件层
├─ plugins/                       仓库内置 18 个插件（开发期扫描，含 demo-*）
├─ src-tauri/resources/plugins/   随安装包分发的 14 个内置插件（builtin: true）
└─ <app_data>/plugins/            用户安装 / 插件市场安装的插件
   类型：icon | widget | provider（provider 下挂 light/switch/sensor 等子插件）
   每个插件 = 目录 + manifest.json（widget 运行时可带 widgetFile 脚本）

前端层 src/
├─ App.svelte                     网格/文件夹/搜索/编辑态/设置/Pad 单窗口状态
├─ core/                          布局与单元格状态、持久化、插件加载、组件运行时…
├─ components/                     Svelte 组件（磁贴/网格/弹窗/面板）+ tileResize 状态辅助
├─ features/                      具体小组件域逻辑（calendar 日历/农历、music 歌词），core 不感知
└─ widgets/                       13 个内置小组件；defs/*.def.ts 自描述 + index.ts glob 收集

壳层 src-tauri/（Rust + Tauri 2）
  窗口/托盘/全局热键/自启/通知/IME/媒体/剪贴板/网络/HA/市场/应用扫描/备份/日志
  对外暴露 invoke 命令，只做 I/O 与系统集成，业务规则下沉到 core crate

核心 crate crates/homedesktop-core/（纯逻辑，无 tauri 依赖）
  schema / migrate / discovery / persist / action / png
```

依赖方向严格单向：`前端 → 壳命令 → core crate`。core crate 不依赖 Tauri，
因此布局迁移、插件 manifest 解析、动作解析等规则可以在无 GUI 环境下单测。

## 2. 技术栈

| 层 | 选型 | 说明 |
|---|---|---|
| 壳 | Tauri 2（`protocol-asset`、`tray-icon`） | Windows 优先 |
| Rust 依赖 | `serde`/`serde_json`、`zip`、`ureq`（Socks/JSON）、`copypasta`、`sysinfo`、`base64`、`rustls` | 见 `src-tauri/Cargo.toml` |
| Tauri 插件 | `global-shortcut`、`dialog`、`autostart`、`notification` | 不用 `store`/`shell`：配置由 Rust 自己读写 JSON，启动应用由 Rust 直接执行 |
| Windows 系统 | `windows`（Win32 API）、`winreg` | IME 状态、键盘重复、任务栏/勿扰排除列表、开机自启 |
| 前端 | Svelte 5 + Vite 6 + TypeScript | 无 UI 框架、无全局状态库 |
| 前端依赖 | `@mdi/js`（图标）、`pinyin-pro`（搜索拼音匹配）、`@tauri-apps/api` | 见 `package.json` |
| 测试 | Vitest（前端 11 个文件 / 约 90 用例）、`cargo test -p homedesktop-core`（23 用例） | |

## 3. 数据与状态

应用数据目录：`%APPDATA%\dev.homedesktop.app\`（`app_data_dir`，由 tauri identifier 决定）。
**不使用 `tauri-plugin-store`**，所有持久化都是 Rust 侧直接读写 JSON 文件。

| 文件/目录 | 内容 | 读写方 |
|---|---|---|
| `layout.json` | 桌面布局：`{ version: 3, pages: Cell[][] }` | `layout_load` / `layout_save` |
| `config.json` | 键值配置（扁平 key-value） | `config_get` / `config_set` |
| `plugins/<pluginId>/` | 用户安装的插件（zip 解压后） | `plugins_install` / `plugins_uninstall` |
| `homedesktop.log` | 运行日志（`log_write` 追加） | `log.rs` |
| 备份 zip | 由 `backup_export` 生成、`backup_import` 恢复 | `backup.rs` |

布局数据模型（`crates/homedesktop-core/src/schema.rs`，前端镜像见 `src/core/types.ts`）：

- `Layout { version: number; pages: Cell[][] }`，`version` 当前为 `3`。
- `Cell` 分两类：
  - `IconCell`：`{ kind: "icon", id, pluginId?, title, size, action?, emoji?, color?, iconPath?, iconImage?, showLabel?, x?, y? }`；
  - `FolderCell`：`{ kind: "folder", id, name, emoji, items, size?, x?, y? }`。
- 自 v3 起每个 cell 带自由坐标 `x`/`y`（拖拽落位），文件夹尺寸 `size` 可变。
- `migrate_layout` 负责旧版本升级：`version < 3` 时补默认坐标并写回 v3。

config.json 常用 key（前端 `src/core/config.ts` 与各模块约定）：

| key 前缀 | 用途 |
|---|---|
| `ui.fullscreen` | 是否以全屏 Pad 模式启动（`Alt+Space` 切换的通知框也读它） |
| `appearance.*` | 壁纸（纯色/图片）、透明效果等外观项 |
| `shortcuts.togglePad` / `shortcuts.search` | 全局热键，用户可自定义（`shortcuts_set` 校验冲突） |
| `plugin.marketUrl` | 在线插件市场索引 URL（为空用默认 jsDelivr 地址） |
| `proxy.*` | 网络代理（供天气/资讯/行情等联网小组件与 HA 使用） |
| `plugin.<pluginId>.<key>` | 插件级设置（`getPluginSetting`） |
| `cell.<cellId>.<key>` | 小组件实例级设置（`getCellSetting`，未设置时回退到插件级） |

## 4. 插件机制（v2）

**插件目录扫描顺序**（`src-tauri/src/plugins.rs::plugin_dirs` + core `discovery`）：

1. `app_data_dir/plugins`（用户安装/市场安装的插件，优先级最高）；
2. `resource_dir/plugins`（打包后随安装包分发的内置插件，即 `src-tauri/resources/plugins`）；
3. 开发期兜底：从 `exe` 所在目录与当前工作目录向上最多 6 层查找 `<dir>/plugins`，命中即加入（`tauri dev` 下 cwd 不固定）。

同一 `id` 的插件按上述顺序先到先得；`collect_plugins_with_builtin` 按目录优先级显式传入
`builtin` 标记——**用户数据目录以外的目录（含开发期兜底目录）** 的插件为 `builtin: true`
（前端据此禁止卸载）。

**manifest.json（v2）**：

```json
{
  "id": "dev.homedesktop.demo",
  "name": "演示插件",
  "version": "1.0.0",
  "type": "icon | widget | provider",
  "emoji": "🧩",
  "builtin": false,
  "actions": [{ "kind": "app", "path": "C:\\...\\app.exe" },
               { "kind": "command", "cmd": "cmd /c start ..." },
               { "kind": "system_apps" }],
  "widgetComponent": "__plugin__",
  "widgetFile": "widget.js",
  "widgetElement": "hd-demo-widget",
  "sizes": [{ "w": 2, "h": 1 }],
  "settings": [{ "key": "city", "label": "城市", "type": "text", "default": "北京" }],
  "plugins": [{ "id": "dev.homedesktop.ha.light", "name": "灯光", "type": "widget",
                "domain": "light", "widgetComponent": "homeassistant" }]
}
```

- `provider`：容器条目（不直接出现在添加菜单），其 `plugins[]` 子条目在发现阶段被展平为独立
  `PluginInfo`，并带上 `providerId` / `providerName` / `domain`；前端 `AddMenu` 按 provider 分组展示、
  共享 provider 级设置。
- `widgetComponent`：引用前端内置组件注册表中的组件名（注册表 = `src/widgets/defs/*.def.ts`
  自描述文件，`src/widgets/index.ts` 用 `import.meta.glob` 收集，注册键 = 文件名去掉 `.def.ts`）；
  `__plugin__` 表示用本插件的 `widgetFile` 运行时脚本渲染。
- `widgetFile`/`widgetElement`：插件自带的小组件脚本与自定义元素标签名（等价于 `widgetComponent="__plugin__"`）。

**内置小组件注册表**（`src/widgets/defs/`，13 个；新增内置组件 = 新增一个 `*.def.ts`，无需改框架代码）：

| 组件名 | 默认尺寸 | 组件名 | 默认尺寸 |
|---|---|---|---|
| `clock` | 2×1 | `clipboard` | 3×2 |
| `weather` | 2×1 | `pomodoro` | 2×2 |
| `calendar` | 2×2 | `anniversary` | 2×2 |
| `sysmonitor` | 2×1 | `marketquotes` | 3×2 |
| `todo` | 2×2 | `news` | 4×2 |
| `music` | 3×1 | `netmon` | 2×2 |
| `homeassistant` | 3×2 | | |

**插件小组件的运行时隔离**（`PluginWidgetHost` / `pluginWidgetHost.svelte.ts`）：

1. 主窗口通过 asset 协议读取 `widgetFile` 内容；
2. 内容被内联进 `srcdoc`，放进 `sandbox="allow-scripts"` 的 iframe 中执行
   （不赋予 `allow-same-origin`，插件无法访问主窗口 DOM / localStorage）；
3. 插件通过 `postMessage` 调用宿主桥 `window.__homedesktopPlugin`：
   `getSetting(cellId, key, fallback)` / `setSetting(cellId, key, value)` / `notify(title, body)`，
   读写键为 `cell.<cellId>.<key>`，`notify` 经 `app_notify` 发系统通知；
   插件 iframe 内点击（非 button/input/a 等交互元素、无 `data-hd-noopen`）会转发给宿主 → 打开设置菜单；
4. `widgetRuntime` 按 `cellId` 缓存实例；内置小组件按注册时的 `refreshMs` 后台刷新，插件自带小组件在 iframe 内自行管理刷新；
5. `pluginSettings` 统一管理「实例级 > 插件级 > manifest 默认值」的读取链。

**内置小组件的宿主契约**（`src/widgets/types.ts`）：一个 def 文件声明
`{ component, defaultSize, editable? }`，宿主只传 `cellId` 一个 prop。需要「按实例改标题」的
组件（如 HA）声明 `editable: true`——框架不再按组件名特判；组件可向 `widgetRuntime` 注册可选
`getName(data)`，由组件自己从数据推导实例名，宿主不感知其数据结构。

v1 的 `plugins:load_asset` / `entry` 动态 `<script src>` 方案已完全移除。

## 5. 关键数据流

```
manifest.json ──discovery──▶ Vec<PluginInfo> ──plugins_list──▶ 前端 PluginInfo[]
                                                              │
用户添加图标/小组件 ──layoutStore──▶ layout.json ──layout_load──┘
                                                              │
图标点击 ──launch_action / launch_cell──▶ Rust 执行 app/command/system_apps
                                                              │
小组件设置 ──config_get/set──▶ config.json（cell.* 回退 plugin.*）
                                                              │
插件小组件 ──iframe(srcdoc, sandbox)──▶ postMessage 桥 ──▶ Rust 命令
```

- 点击动作由 `launch_action`（任意 `ActionSpec`）与 `launch_cell`（按 cell id 取动作）执行，
  不经过 `tauri-plugin-shell`；`app` 直启进程，`command` 走 `cmd /c`，`system_apps` 拉起系统应用选择面板。
- 网络请求集中在 `network.rs`（`ureq` + 用户代理配置）：天气、资讯、行情、HA、web 图标抓取共用。
- 剪贴板：`clipboard.rs` 监听系统剪贴板并维护历史（`clip_state` / `clip_paste` / `clip_clear`）。

## 6. 窗口与系统集成

- 单窗口 Pad：无边框、全屏、不占任务栏（`WS_EX_TOOLWINDOW` + 清除 `WS_EX_APPWINDOW`），
  `Alt+Space` 全局热键 / 托盘菜单 / `⛶` 按钮 / `Esc` 均可切换；`ui.fullscreen` 记忆上次状态。
- 托盘：显示/隐藏 + 退出；开机自启（`autostart` 插件，写注册表）。
- 专注助手（勿扰）排除：NSIS 安装钩子（`src-tauri/nsis-hooks.nsh`）写入注册表 `QuietHours\FullScreenExclusionList`，全屏时不触发勿扰图标闪动；窗口显隐动画与页面滑动切换由 `src/core/windowFx.svelte.ts` 负责。
- IME：`ime_save` / `ime_restore` 在唤起/收起窗口时保存恢复输入法状态，避免抢焦点时输入法错乱。
- 媒体：Windows SMTC（`media_now_playing` / `media_control`），音乐小组件与歌词面板使用。
- 通知：`app_notify` 发系统通知；新版本/热键切换有轻提示。
- 备份：`backup_export` 打 zip、`backup_import` 恢复（包含 layout/config/插件数据）。

## 7. 插件分发与插件市场

- 本地安装：选择 zip → `plugins_install` 解压到 `app_data_dir/plugins/<id>/`，读完 manifest 后加入注册表；
- 本地市场：`market_scan` 扫描仓库 `plugins-dist/*.zip`（离线可用）；
- 在线市场：仓库 `Eggplant4363/HomeDesktopPlugins`（结构 `market/index.json` + `market/*.zip`），
  通过 jsDelivr CDN 以固定 commit SHA 访问（`market_remote_list` / `market_remote_install`，
  安装进度经 Tauri Channel 回传）；`plugin.marketUrl` 可换自定义索引；
- 仓库存放插件安装包（含 `manifest.json`）而不含源码；源码在各插件自己的仓库/本仓库 `plugins/`。
- **注意**：jsDelivr 对 `@main` 有约 12h 缓存，市场索引 URL 用固定 SHA，
  **插件 repo 每次更新 `market/` 后必须把 `market/index.json` 的 `base`、市场 README 中的 `base`
  与前端 `MarketList.svelte` 的 `DEFAULT_INDEX_URL` 同步到新 commit SHA**，否则应用读到旧索引。

## 8. 目录结构（v0.12.2）

```
HomeDesktop/
├─ crates/homedesktop-core/src/     # 纯逻辑 crate：schema/migrate/discovery/persist/action/png
├─ src-tauri/
│  ├─ src/                          # apps backup clipboard config ha ime layout log market
│  │                                # media network notify plugins shortcuts stats web lib main
│  ├─ resources/plugins/            # 打包内置插件（14 个目录，随 bundle.resources 分发）
│  ├─ capabilities/default.json     # Tauri 权限
│  ├─ icons/                        # 应用图标
│  ├─ tauri.conf.json               # 窗口/打包/资源清单
│  └─ nsis-hooks.nsh / build.rs
├─ src/
│  ├─ App.svelte / main.ts / styles.css
│  ├─ core/                         # 状态、持久化、插件加载、运行时、设置、搜索…
│  ├─ components/                   # Svelte 组件（磁贴/网格/弹窗/面板）+ tileResize 辅助
│  ├─ features/                     # 具体小组件域逻辑（calendar / music），core 不感知
│  └─ widgets/                      # 13 个小组件；defs/*.def.ts + index.ts glob 注册
├─ plugins/                         # 内置插件源码/清单（开发期扫描，含 demo-*）
├─ plugins-dist/                    # 本地市场 zip（demo-cmd/demo-timer/…）
├─ scripts/                         # run-pnpm.cjs（dev/build 前命令包装）
├─ docs/                            # PRD / 技术选型 / 架构 / 里程碑 / 插件 API / 当前状态
├─ package.json / vite.config.ts / tsconfig.json / svelte.config.js
└─ README.md / README.en.md / CHANGELOG.md
```

## 9. 构建与发布

- 前端：`corepack pnpm check` / `corepack pnpm test` / `corepack pnpm build`（Vite 产物进 `dist/`）；
- Rust：`cargo test -p homedesktop-core`；`cargo tauri dev` 开发（Vite 端口 1420）；
- 打包：`cargo tauri build`（NSIS 安装包，资源见 `tauri.conf.json: bundle.resources`）；
- CI：`.github/workflows/build.yml` 在推送 `v*` tag 时构建并创建 draft release；
- 版本策略：修复/小功能加 patch 或 minor，发布同步更新 `package.json`、`tauri.conf.json`、
  `src-tauri/Cargo.toml` 与 changelog。

## 10. 设计边界

- 不做：重型 UI 框架、全局状态库、ORM/数据库（JSON 足够）、多窗口。
- 插件权限：只能通过宿主桥访问设置/通知；小组件交互通过 iframe 隔离，不能直接改布局或读写文件。
- 网络：所有外部请求经 Rust `ureq`（统一代理配置），前端不直连外网。

## 变更记录

| 日期 | 变更 |
|---|---|
| 2026-02-13 | v1.0 初始版（插件 v1：`entry` 动态脚本 + `tauri-plugin-store`） |
| 2026-11-04 | v2.0 按 v0.12.2 现状重写：core crate、插件 v2（provider/iframe 沙箱/内置注册表 13 个）、
市场分发、真实命令与数据流 |
