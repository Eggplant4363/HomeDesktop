# 变更日志 — HomeDesktop

> 按 skill `product-driven-project` P5 要求维护：代码与文档同步记录。
> 本文件即本项目长期记忆（Memory）：每轮迭代/每个 bug 修复/每个产品决策都记录于此。

## 版本策略（2026-02-13 用户授权自主决定）

- **小版本（patch，x.y.z+1）**：小功能叠加、bug 修复、体验优化（如 v0.4.1）
- **大版本（minor/major，x.y+1 或 x+1.0）**：大的功能变更、核心交互改变（如 v0.5.0、v1.0.0）
- 由开发自主判断归类并决定版本号；发布流程固定：release/x.y.z 分支 → 版本号 → 合并 → 标签 → CI 构建 → 草稿 Release

## 2026-12-13（发布 v0.12.4：紧凑模式拖拽锁死修复）✅

- **问题**：用户反馈 1×8 的 Web 快捷方式图标"大小没法改、也移动不了"。
- **根因**：该图标高度 8 格 > 可视行数 `maxRows` → 布局进入 `needsPacked` 紧凑流式排布；
  而 `Grid.svelte` 的 `beginDrag()` 对紧凑模式一刀切 `return`，锁死**全盘**拖拽；
  同时缩放拖拽手柄落在可视区域之外够不到。
- **修复**：
  - `Grid.svelte` `beginDrag()` 改为只拒绝超规单元本身（`cw > cols || ch > maxRows`），其余磁贴恢复正常拖拽。
  - `tileResize.svelte.ts` 新增 `maxRows` 选项，`onResizeMove` 每次移动时按 `getOpts().maxRows` 钳制高度到可视行数（不再捕获过期值）。
  - `IconTile/WidgetTile/FolderTile` 透传 `maxRows` prop（getter 形式，避免响应式告警）。
- **涉及文件**：`src/components/Grid.svelte`、`src/components/tileResize.svelte.ts`、`src/components/IconTile.svelte`、`src/components/WidgetTile.svelte`、`src/components/FolderTile.svelte`、`src/core/stores.test.ts`（回归测试）。
- **验证**：Vitest 13 文件 / 115 用例全绿；svelte-check 0 错 0 警；新增 2 条回归测试（缩小后移动不再被行数钳死）。

## 2026-12-09（发布 v0.12.3：移动/缩放逻辑修复 / 小组件 bug 修复 / zip-slip 加固）✅

- **移动/缩放逻辑（7 类修复）**：
  - 文件夹内拖动"弹回"：FolderView 显示恒用 packed 流式坐标、无视拖拽写入的 x/y；
    显示/拖拽增量/幽灵偏移/画布宽高全部与持久化坐标同源（`effX/effY`）。
  - 跨页拖动参考系重置：边缘翻页后 `cellById` 落空 → 尺寸退化 1×1、原点归零；
    Grid 补拖拽起点快照，同页增量、跨页改指针绝对落点。
  - 宽度感知钳制：`setCellPosition`/`setIconPosition`/`moveCellAcrossPages` 原按 `cols-1` 钳制不认单元宽度，
    宽单元可溢出右缘；现按自身 w/h 钳制，交换后双方各自钳制。
  - 死循环兜底：`addCell`/`paginateOverflow` 对超出单页容量（窗口窄/列数少）的单元会无限建页（应用冻结），
    现兜底放置/留在原页。
  - 缩放步进统一整格：Icon/Widget 原 0.5 格步进与持久化取整、README「整数倍」矛盾（0.25 格即触发）。
  - 文件夹内改大小修错范围：`resizeEnd`/设置弹窗原只修主网格页；新增 `repairFolderOverlaps` +
    `repairAfterSizeChange`（文件夹内修文件夹内），文件夹内图标宽度钳制 `FOLDER_COLS`。
- **小组件**：行情 `fxRates/coinsPrice` 补 `$state`（刷新后不更新）；番茄/网络/资讯/行情定时器改 `$effect`
  （秒表慢约 100 倍、刷新周期配置不生效）；纪念日 KEY 改 `$derived`；5 处可点击元素补 a11y（svelte-check 回 0 警告）。
- **安全**：market.rs zip 解压补 `starts_with(plugin_dir)` 兜底（zip-slip：绝对路径/盘符穿越）。
- **Rust 质量**：clippy lib/bin 清零（sort_by_key/div_ceil/map_or/op_ref/unsigned_abs、doc 分段、stats 结构体初始化）。
- **文件**：`src/core/cellOps.svelte.ts`、`src/core/folderOps.svelte.ts`、`src/core/layoutActions.svelte.ts`、
  `src/core/stores.svelte.ts`、`src/components/{Grid,FolderView,IconTile,WidgetTile,EditDialogs}.svelte`、
  `src/components/tileResize.svelte.ts`、`src/widgets/*`（6 个）、`src-tauri/src/{market,apps,ha,layout,shortcuts,stats}.rs`。
- **测试**：`stores.test.ts` +9 回归用例（钳制/交换/死循环兜底/文件夹修复）；vitest 13 files / **113 tests** 全过；
  svelte-check **0 错误 0 警告**；`cargo clippy` lib/bin 0 警告；`cargo test -p homedesktop-core` 23/23。

## 2026-11-05（发布 v0.12.2：右键菜单 / 系统拖入 / 磁贴按钮分档 / 插件解耦重构）✅

- **能力**：右键任意磁贴弹出类型化菜单；文件夹视图内的磁贴、插件小组件 iframe 内的右键（桥转发 `ctx`）同样可弹出；
  空白处右键弹出桌面菜单。菜单 fixed 定位、靠近屏幕边缘时自动翻转、Esc / 窗口缩放 / 失焦自动关闭，分组之间画细分隔线。
- **菜单内容**：
  - 文件夹：打开、重命名/换图标、调整大小、解散文件夹（内容回到桌面）、删除（含内部图标）
  - 桌面图标：打开、打开所在位置（`explorer /select`）、打开方式…（`OpenAs_RunDLL`）、复制路径、自定义、
    插件/实体设置、移入文件夹、从桌面移除
  - 小组件：刷新数据、自定义标题/图标、调整大小、插件/实体设置、移入文件夹、移除小组件
  - 文件夹内磁贴：打开/刷新、自定义、插件设置、移到桌面、删除图标
  - 空白区：添加图标或小组件、整理图标（编辑模式）、进入/退出编辑模式、外观设置、上一页/下一页（多页时）
- **文件**：新增 `src/core/cellMenu.svelte.ts`（按类型装配菜单项）、`src/core/shellActions.svelte.ts`（打开所在位置/打开方式/复制文本）；
  `src/core/tileMenu.svelte.ts` 增加分组与 `openMenuAt`（边界翻转）；`TileActionMenu.svelte` 渲染分组分隔线；
  `folderOps.svelte.ts` 新增 `dissolveFolder`；`layoutActions.svelte.ts` 新增 `compactPage`；
  `Grid.svelte` / `FolderView.svelte` 挂 `oncontextmenu`；`PluginWidgetHost` + `WidgetTile` 增加 iframe 右键转发；
  `src-tauri/src/apps.rs` 新增 `reveal_path` / `open_with` 并在 `lib.rs` 注册。
- **验证**：`svelte-check` 0 error（9 个既有 warning）；`vitest` 13 files / 104 tests；`cargo check` 通过；dev 热更新无报错。

### 系统拖入：文件 / 应用 / 文件夹直接生成桌面图标 📥

- **能力**：从资源管理器 / 桌面把文件、应用（exe / 快捷方式）、文件夹拖进窗口，松开即在落点生成图标；
  图标取系统真实图标（复用 `app_icon`，`.lnk` 自动解析目标文件图标），双击按系统默认方式打开。
- **交互**：拖拽悬停时整窗虚线高亮 + 底部「松开 · 添加到桌面」提示；一次拖入多个文件时首个按落点放置、
  其余自动填入空位；文件夹视图打开时拖入则直接放进当前文件夹。
- **去重**：按路径（不区分大小写）比对整个布局（含文件夹内），已存在的跳过并在 toast 中提示数量。
- **落点定位**：`Grid` 度量后把磁贴 / 间距 / 列数 / 画布位置写入 `core/gridGeom.svelte.ts`；
  Tauri 原生 drag-drop 的物理像素坐标经 `devicePixelRatio` 换算后映射到最近格子，被占用则退化为首个空位。
- **文件**：新增 `src/core/externalDrop.svelte.ts`、`src/core/gridGeom.svelte.ts`、`src/core/dropTitle.ts`（+单测）；
  改 `src/App.svelte`（`getCurrentWebview().onDragDropEvent` + 拖拽遮罩）、`src/components/Grid.svelte`（同步几何）、
  `src-tauri/src/apps.rs`（`extract_icon_png` 支持 `.lnk` 目标图标，COM 在阻塞线程内初始化）。
- **验证**：`svelte-check` 0 error；`vitest` 12 files / 97 tests；`cargo check` 通过。

### 小磁贴操作按钮分档 + 「⋯」操作菜单 🎛

- **问题**：编辑模式下磁贴右上角固定 4 个 22px 操作按钮（移入文件夹/自定义/设置/删除），按钮条宽 100px；
  而磁贴宽度由 `appearance.tileSize` 决定（40–120，默认 84，常见 52），1×1 小磁贴仅 40–120px 宽
  → 按钮条越出磁贴、压到相邻磁贴（文件夹视图同样受影响）。
- **根因**：按钮条宽度固定、磁贴宽度可变，二者无联动；`.widget-tile` 还有 `overflow: hidden`，
  小尺寸时按钮被直接裁掉（部分按钮不可见）。
- **修复（容器查询分档，CSS `@container` + `container-type: inline-size`）**：
  - ≤60px：只显示「⋯」20px（全部操作走弹出菜单）
  - 61–99px：「⋯」+「×」20px
  - 100–119px：全部按钮 20px 紧凑
  - ≥120px：全部按钮 22px、间距恢复 4px
- **新交互**：小磁贴点「⋯」弹出磁贴操作菜单（`TileActionMenu`），菜单用 `position: fixed` 挂到
  `App.svelte` 根节点（避开 `.widget-tile overflow:hidden` 与编辑抖动 `transform` 形成的包含块），
  自动按视口边界收敛/翻转到按钮上方；Esc、窗口 resize、窗口失焦关闭；菜单项 = 该磁贴实际可用的
  移入文件夹 / 自定义 / 插件设置 / 删除。
- **文件**：新增 `src/core/tileMenu.svelte.ts`、`src/components/TileActionMenu.svelte`；
  改 `IconTile/WidgetTile/FolderTile`（`container-type` + 分档 + `tileActions` 菜单数据）、
  `core/editorState.svelte.ts`（关闭全部浮层时一并关闭菜单）、`App.svelte`（挂载 `<TileActionMenu />`）。
- **验证**：`svelte-check` 0 error；`vitest` 11 files / 90 tests 通过；`vite build` 通过；
  dev 实测 tileSize 52px：小磁贴仅「⋯」、按钮条不再越界；2×1 组件磁贴（126px）四个按钮完整落在磁贴内。

### 重构：插件解耦与设计原则优化 🚧

- **动机**：解耦审计发现「加一个内置小组件」需要改 4 处框架代码（注册表、默认尺寸、HA 特判、文档），
  且 `core/` 持有具体小组件语义（HA 数据形状、歌词全局状态、日历/农历逻辑）——违反 OCP/SRP/DIP。
- **前端注册表自治**：新增 `src/widgets/types.ts` + `src/widgets/defs/*.def.ts`（13 个，一个组件一个文件），
  `src/widgets/index.ts` 改为 `import.meta.glob` 收集；新增内置组件 = 新增 def 文件（OCP）。
- **契约显式化**：`WidgetDefinition{ component, defaultSize, editable? }`；`WidgetTile` 不再按
  `widgetComponent === "homeassistant"` 特判，改为 `def.editable`（DIP）。
- **域逻辑下沉**：`src/core/{calendar,lunar}.ts` → `src/features/calendar/`；
  `src/core/{lyrics,lyricsState}.svelte.ts` + `src/components/LyricsPanel.svelte` → `src/features/music/`；
  core 不再认识具体小组件语义（SRP）。
- **数据形状不外泄**：`widgetRuntime` 新增可选 `getName(data)` 钩子；`layoutActions` 取实例名改为
  `getWidgetInstanceName(cellId)`，不再强转 HA 的 `{friendlyName}[]` 结构（ISP/DIP）。
- **Rust 发现层收敛**：`discovery.rs` 三处 `PluginInfo` 构造收敛为 `plugin_info_from` /
  `provider_info_from` / `sub_plugin_from`；`scan_plugin_dir(dir, builtin, …)` 显式接收 builtin
  （推断逻辑只剩调用方一处），并新增 provider 展平单测 `scan_plugin_dir_flattens_provider_sub_plugins`。
- **验证**：`svelte-check` 0 error；`vitest` 11 files / 90 tests 通过；`cargo test -p homedesktop-core`
  23 passed；`vite build` 通过；功能与界面行为不变。

## 2026-09-11（发布 v0.12.1：框架重构，无行为变化）🔧

- **内容**（自 v0.12.0，纯内部结构重构，功能与界面行为不变）：
  - 🧩 **前端分层**：App.svelte 2147 → 501 行，拆出 `core/editorState`（弹窗/编辑器状态、toast、确认框、删除动效）、
    `core/windowFx`（窗口显隐动画、页面滑动）、`core/layoutActions`（增删改/拖放/启动/插件安装/备份）、
    `core/appSettingsActions`（外观/系统/代理）、`core/iconImage`（图片图标）
  - 🧩 **弹窗组件化**：新增 `SettingsDialog` / `EditDialogs` 组件
  - 🔗 **消除回调钻透**：Grid 回调 20 → 1、FolderView 10 → 1，改为直接调用动作模块
  - 🗂 **状态分层**：`stores.svelte.ts` 701 行拆为 `layoutStore` / `cellOps` / `folderOps`（保留门面，既有 import 路径不变）
  - 🦀 **Rust 分层**：core crate 拆 `schema`/`migrate`/`discovery`/`persist`/`action`/`png`（lib.rs 1222→580 行）；
    src-tauri 拆 `layout`/`market`/`web`（plugins.rs 858→72 行）
  - ♻️ **共用缩放逻辑**：三磁贴重复的 ⤡ 拖拽缩放收敛为 `components/tileResize.svelte.ts`
- **验证**：`svelte-check` 0 error；`vitest` 11 files / 90 tests 通过（与重构前基线一致）；
  `cargo test -p homedesktop-core` 22 passed；各阶段 `tauri dev` 实机启动正常
- **发布流程**：release/v0.12.1 分支 → 版本号 0.12.0→0.12.1 → 合并回 main → 打标签 v0.12.1 → CI 自动构建并创建草稿 Release
## 2026-09-09（发布 v0.12.0：六款新小组件 + 剪贴板/网络 Rust 后端）✅

- **内容**（自 v0.11.3）：
  - 📋 **剪贴板历史**（clipboard）：后台常驻监听系统剪贴板（copypasta），任何应用复制都自动收录；点击条目即再复制供粘贴；可清空/移单
  - 🍅 **番茄钟**（pomodoro）：专注/休息循环，兼倒计时与秒表，专注/休息时长可在设置调整
  - 📈 **行情速览**（marketquotes）：汇率(frankfurter)与 BTC/ETH/SOL/BNB(CoinGecko) 小卡片，CNY/USD 一键折算
  - 📰 **资讯聚合**（news）：cnBeta/少数派/36氪/GitHub 等多个 RSS 源经 rss2json 代理，标题+相对时间，点击默认浏览器打开
  - 📶 **网络监控**（netmon）：系统各网卡实时上行/下行速率（sysinfo + managed 采样）
  - 🎂 **纪念日/倒数日**（anniversary）：记录重点日期（每年重复或一次性），显示还剩/已过多少天
  - 出厂即自带（加入 resources/plugins 打包）；主市场索引指向新增 6 插件的提交
- **发布流程**：release/v0.12.0 分支 → 版本号 0.11.3→0.12.0 → 合并 → 标签 v0.12.0 → CI 草稿 Release
## 2026-09-03（发布 v0.11.3：删除图标平滑消失动效 + 简化尺寸操作）✅

- **内容**（自 v0.11.2）：
  - ✨ **删除图标动效**：删除确认后图标平滑"微放大 → 缩小 + 淡出"消失（不再散块/彩块）
  - ✂️ **简化尺寸调整**：去掉 ⇲"设置尺寸"弹窗按钮，只保留 ⤡ 拖拽手柄调大小（一个入口即可）；已存尺寸不变
  - 🐛 布局修复关联：可逆的只读窗口适配（分辨率变化不保存、恢复还原布局)
- **发布流程**：release/v0.11.3 分支 → 版本号 0.11.2→0.11.3 → 合并回 main → 打标签 v0.11.3 → CI 自动构建并创建草稿 Release
## 2026-08-27（发布 v0.11.2：拖拽全面修复）✅

- **内容**（自 v0.11.1）：
  - 🐛 **修复待办等小组件无法拖动**：小组件内部按钮（列表项/勾选等）不再拦截拖拽按下事件（只忽略磁贴自身的操作按钮）；编辑模式下网格 touch-action: none，触屏拖动优先于小组件内部滚动
  - 🐛 **窗口变化自动适配**：分辨率/窗口缩放（含 pad ↔ 全屏切换）时自动把横向/纵向越界或重叠的图标移入当前窗口（不再需要紧凑重排、编辑模式拖拽始终可用）
  - 🐛 拖拽落点/改尺寸后自动修复残留重叠（多格重叠只交换第一个的问题）
- **发布流程**：release/v0.11.2 分支 → 版本号 0.11.1→0.11.2 → 合并回 main → 打标签 v0.11.2 → CI 自动构建并创建草稿 Release
## 2026-08-27（发布 v0.11.1：cmd 黑窗 + 图标重叠/超屏修复）✅

- **内容**（自 v0.11.0）：
  - 🐛 **修复打开应用/文件/文件夹时弹出黑色 cmd 窗口**（Windows `cmd /C start` 加 `CREATE_NO_WINDOW`，后台静默执行）
  - 🐛 **修复图标重叠**：拖拽落点只与第一个重叠单元交换、多格重叠残留 → 落点/调尺寸后自动把重叠图标移到同页空闲位（repairPageOverlaps）；启动时一次性修复历史遗留的重叠/超屏图标
  - 🐛 **图标不允许超出屏幕**：拖拽钳制在可视区内（拖不出屏幕下方）；隐藏纵向/横向滚动；分辨率变小导致的越界由显示层紧凑重排可逆处理（不保存）
- **发布流程**：release/v0.11.1 分支 → 版本号 0.11.0→0.11.1 → 合并回 main → 打标签 v0.11.1 → CI 自动构建并创建草稿 Release
## 2026-08-25（发布 v0.11.0：分辨率保持布局 + 图片图标 + 文件夹内启动修复）✅

- **内容**（自 v0.10.0）：
  - 🖥️ **分辨率/窗口变化不再打乱布局**：不再自动重排并持久化（旧行为会永久改序）；任一页图标越界时仅**显示层**按原顺序（行→列）逐页紧凑重排——**每页独立、页内滚动、不跨页不混排**，页1图标永远在页1；分辨率恢复后存储布局精确还原（不修改、不保存坐标）
  - 🖼️ **图片图标**（自定义图标弹窗"🖼 来自图片…"）：选任意图片作为图标，自动压缩到 ≤256px 存 data URL，圆角显示与应用图标同尺寸；优先级 图片 > 借用系统图标 > emoji；布局 schema 新增 iconImage 字段
  - 🐛 **修复**：文件夹内的图标（网页快捷方式/应用/文件）点击启动报 `cell not found`（launch_cell 只遍历顶层、不查文件夹 items）
- **发布流程**：release/v0.11.0 分支 → 版本号 0.10.0→0.11.0 → 合并回 main → 打标签 v0.11.0 → CI 自动构建并创建草稿 Release
## 2026-08-25（发布 v0.10.0：文件夹改造 + 统一图标标准 + 文件快捷方式 + 智能家居自定义）✅

- **内容**（自 v0.9.0）：
  - 📁 **文件夹改造**：大文件夹不再显示图标预览（只显示文件夹图标，尺寸与应用图标一致）；去掉"N 个图标"数量；打开/关闭过渡改为与应用窗口一致的淡入缩放；文件夹内点空白返回上一层
  - 📐 **统一图标设计标准**（iconStandard.ts）：emoji 图标字号=应用图标同尺寸；标签 13px/500 全局一致；圆角统一；网格间距滑块上限 12→30
  - 📄 **文件/文件夹快捷方式**（系统应用插件）：面板新增"选文件/选文件夹"，点击用默认程序/资源管理器打开；文件自动获取系统文件类型图标（docx/pdf/图片等）
  - 🏷️ **图标显示名称开关**：自定义图标弹窗"名称"右侧 👁 显示 / 🙈 隐藏（每图标独立）
  - 🏠 **智能家居自定义**（与系统图标同一套 📝 弹窗）：自定义名称 / emoji 图标 / 开状态颜色 / 隐藏名称，不再到实体选择界面改图标
  - 🐛 **修复**：文件夹尺寸重启后重置为 1×1（Rust 布局 schema 缺 folder.size，往返丢失）；网页快捷方式标题/图标抓取阻塞主线程导致冻结（改 async + spawn_blocking）
- **发布流程**：release/v0.10.0 分支 → 版本号 0.9.0→0.10.0 → 合并回 main → 打标签 v0.10.0 → CI 自动构建并创建草稿 Release
## 2026-02-13（发布 v0.9.0：拼音搜索 + 搜索过滤动画 + 全页搜索）✅

- **内容**（自 v0.8.0）：
  - 🔤 **拼音搜索**（`pinyin-pro`）：输入拼音（keting/kt）或拼音首字母即可命中中文名称（客厅灯/卧室灯等），覆盖顶部搜索、全局面板、文件夹搜索、智能家居实体名；拼音带缓存加速
  - 🎬 **搜索过滤动画**：搜索时命中的图标从**左上角依次紧凑排列**，带 0.28s 缓动过渡（过滤/变形效果）；清除搜索平滑归位
  - 🌐 **全页全局搜索**：搜索覆盖所有页面内容，命中项全部汇集到前面（不再只搜当前页）
  - 📦 新依赖：pinyin-pro
- **发布流程**：release/v0.9.0 分支 → 版本号 0.8.0→0.9.0 → 合并回 main → 打标签 v0.9.0 → CI 自动构建并创建草稿 Release
## 2026-02-13（发布 v0.8.0：插件搜索名接口 + 滚轮翻页 + 智能家居搜索）✅

- **内容**（自 v0.7.0）：
  - 🔍 **插件搜索名注册接口**（`registerSearchNames(pluginId, entries)`）：插件/小组件可注册额外可搜索名称；HomeAssistant 把全部实体友好名注册进搜索（"客厅灯/卧室灯"等任意实体可搜到）
  - 🕵️ **搜索双入口命中**：顶栏搜索框（网格过滤）+ 全局搜索面板（SearchPanel）均包含注册的智能家居名称，点击/回车自动定位并闪现对应小组件
  - ⌨️ **IME（输入法）搜索修复**：组词期间 `bind:value` 不提交 + 搜索过滤卸载 widget 清掉注册名 → 输入法搜不到；改为注册名粘性常驻 + 防空覆盖 + compositionend 强制取最终值
  - 🐛 **搜索时"连接中"闪烁**：HA 小组件重挂时从运行时缓存立即恢复状态，不再闪加载
  - 🖱️ **鼠标滚轮翻页**：复用滑动页切换动画（两段式滑出/滑入），400ms 防抖，可滚动小组件上不拦截
  - 📝 文档：主界面截图更新 + 新增英文 README
- **发布流程**：release/v0.8.0 分支 → 版本号 0.7.0→0.8.0 → 合并回 main → 打标签 v0.8.0 → CI 自动构建并创建草稿 Release
## 2026-02-13（发布 v0.7.0：插件提供商系统 + HomeAssistant 全面升级）🚀

- **内容**（自 v0.6.2）：
  - 🧩 **提供商系统（插件二级菜单）**：一个提供商可提供多个子插件（如 HomeAssistant → 💡灯/🔌开关/📊传感器）；AddMenu 二级菜单展开、提供商级共享配置（地址/令牌一处填写全子插件生效）；核心库支持 SubManifest 展平
  - 🏠 **HomeAssistant 智能家居全面升级**：
    - 设置菜单**自动拉取实体**勾选添加（新增 ha_entities 命令，按域过滤）
    - **MDI 图标选择器**（预设网格 + 自定义图标名，@mdi/js 内联 SVG，不依赖字体文件）
    - 实体**自定义显示名称**（空=恢复原名）
    - **大圆形状态图标**：开=实心琥珀色 FFC107 白图标，关=灰色；点击切换（乐观更新即时变色，不被轮询回翻）
  - 🎨 **统一图标设计标准**（iconStandard.ts）：所有插件图标同尺寸、居中、图标-文字间距一致
  - 🔲 **网格重构**：移动最小单位=网格大小（间距不干扰吸附）；增量式拖动（抓取位置不影响，拖一格动一格）；网格间距滑块（不影响图标大小）；调整尺寸改整格吸附
  - 🐛 **修复**：布局保存静默失败（拖拽调整尺寸产生小数尺寸导致 Rust 反序列化失败 → 布局永不落盘/重启还原）；WebView2 下图标状态更新残留
  - 📦 新依赖：@mdi/js（Material Design Icons 图标库）
- **发布流程**：release/v0.7.0 分支 → 版本号 0.6.2→0.7.0 → 合并回 main → 打标签 v0.7.0 → CI 自动构建并创建草稿 Release
## 2026-02-13（发布 v0.6.2：日历农历 + 待办字体优化）✅

- **内容**（自 v0.6.1）：
  - 📅 **日历农历**：新建农历转换库（经典查表法 1900-2100，干支年/月名/日名/闰月，单测 6/6）；日历组件每个日期下方显示农历（初一显月名、春节/中秋/端午/除夕等节日红字），头部显示农历干支年月
  - 🔤 待办组件字体整体调大（列表 12px、详情 14px 等，可读性优化）
- **发布流程**：release/v0.6.2 分支 → 版本号 0.6.1→0.6.2 → 合并回 main → 打标签 v0.6.2 → CI 自动构建并创建草稿 Release
## 2026-02-13（发布 v0.6.1：待办级联完成 + 提醒设置 + 视觉优化）✅

- **内容**（自 v0.6.0）：
  - ✅ 待办**级联完成**：全部子任务完成 → 父任务自动完成（逐级向上）；取消子任务父任务自动取消；父任务勾选级联后代
  - ⏰ **提醒设置**：截止日期+时间（预设时间胶囊 09:00~22:00 + 双列滚动自定义），提前量选项（不提醒/准时/5分/15分/30分/1小时/1天），到点系统通知
  - 🎨 视觉优化：圆形勾选按钮（主题色）、时间选择器随主题（color-scheme + 自定义控件）、层级仅靠缩进区分
  - ⚠️ 快捷键冲突提示：保留默认键位，注册失败时设置页显示警告（不影响启动）
  - 🔧 修复原生时间选择器白色背景、子任务层级缩进错位
- **发布流程**：release/v0.6.1 分支 → 版本号 0.6.0→0.6.1 → 合并回 main → 打标签 v0.6.1 → CI 自动构建并创建草稿 Release
## 2026-02-13（发布 v0.6.0：待办插件全面升级 + 系统集成修复）✅

- **内容**（自 v0.5.1）：
  - **✅ 待办插件 v2**：可视化日期时间选择器（月历网格 + 今天/明天/下周快捷 + 时间）；**多级子任务**（递归、展开折叠、子任务进度）；**到时提醒**（截止日期+时间，到点系统通知一次，改期重排）；详情弹层（文本/优先级/可视化时间/删除）；递归进度/排序/过滤/清空
  - **🔧 修复**：任务栏按钮残留（清除 WS_EX_APPWINDOW）；全屏时**勿扰（专注助手）图标闪动**（加入 FullScreenExclusionList，NSIS 安装钩子自动注册）
  - 恢复真全屏（覆盖整个屏幕）
- **发布流程**：release/v0.6.0 分支 → 版本号 0.5.1→0.6.0 → 合并回 main → 打标签 v0.6.0 → CI 自动构建三平台并创建草稿 Release
## 2026-02-13（发布 v0.5.1：滑动修复 + 市场索引更新）✅

- **内容**（自 v0.5.0）：
  - **修复**：应用显示后未按住鼠标页面跟着滑动——指针状态残留（普通点击/窗口隐藏/pointercancel 未清理 pointerId），pointermove 增加 `e.buttons === 0` 守卫 + 完整重置
  - **在线市场索引更新**：音乐控制插件上架（DEFAULT_INDEX_URL → HomeDesktopPlugins@37220b5）
- **发布流程**：release/v0.5.1 分支 → 版本号 0.5.0→0.5.1 → 合并回 main → 打标签 v0.5.1 → CI 自动构建并创建草稿 Release
- **后续优化**（用户反馈）：任务栏按钮随窗口显示/隐藏出现/消失且比动画慢半拍 → 直接在 Rust 设置 **WS_EX_TOOLWINDOW**（tauri skipTaskbar 配置/API 在 wry 上未实际生效）；全屏启动器由托盘/快捷键控制，任务栏与 Alt-Tab 均不再出现该窗口
## 2026-02-13（发布 v0.5.0：音乐控制 + 歌词 + 滑动切页等）✅

- **内容**（自 v0.4.1）：
  - **🎵 音乐控制插件**（dev.homedesktop.music）：通过 Windows SMTC 显示当前播放（封面/标题/歌手/来源应用），上一曲/播放暂停/下一曲控制；跳曲后自动播放（针对 AmcfyMusic 等播放器状态失步的"延迟踢击"方案）；单行紧凑布局（2×1/3×1/5×1）
  - **🎤 歌词**：LRCLIB 免费接口获取同步歌词，逐行卡拉OK式高亮 + 自动居中滚动；精确匹配失败自动搜索兜底；请求 8s 超时 + 标题横跳防抖
  - **滑动切页**：鼠标左滑/右滑、触屏左右滑动切换页面（跟手阻尼 + 两段式滑入动画）
  - **画布溢出自动分页**：内容放不下自动放到下一页，杜绝滚动条；网格 overflow-y: hidden 硬性兜底
  - **添加图标体验**：自动跳到放置页；入场特效（缩放弹出，设置→特效 可开关）
  - **窗口显示/隐藏过渡**：淡出缩放 + 淡入（macOS 风格，设置→特效 可开关）
  - **自定义 exe 添加**：系统应用面板选择任意 exe，自动提取图标
  - 设置面板隐藏滚动条；全局 JS 错误捕获写入日志
- **修复**：addCell 漏 import 导致添加无反应；build.rs 复制 WebView2Loader.dll 触发 dev 无限重建；dev 残留 vite 占用 1420 端口
- **发布流程**：release/v0.5.0 分支 → 版本号 0.4.1→0.5.0 → 合并回 main → 打标签 v0.5.0 → CI 自动构建三平台并创建草稿 Release
## 2026-02-13（画布溢出自动分页：绝不出现滚动条）

- **需求**（用户提出）：内容放不下时不要再显示进度条（滚动条），应该自动放到下一页
- **实现**：
  - `fitCellsToCols` 适配后仍有单元超出视口行数 → 按位置顺序**自动移到下一页**空位（放不下继续往后，直到新建页），不再压缩重排
  - 新增单元 `addCell`：当前页放不下 → 自动放到下一页（手机桌面习惯）
  - Grid 度量同步 `activePageRows`（视口可容纳行数）到 stores；网格容器 `overflow-y: hidden` 硬性兜底（拖拽瞬间越界只裁剪、绝不显示滚动条）
- **验证**：重启后仅 1 次适配 + 1 次保存（此前旧压缩逻辑启动时循环 10+ 次不收敛）；第 1 页 16 个单元 maxBottom=4 全部在视口内，多出的日历组件自动移到第 2 页
- **后续修复**：添加小组件"点了没反应"——`addCell` 引用 `activePageRows` 但漏 import（vite dev 不做类型检查，svelte-check 才暴露）；已补 import 并给 handleAdd 加 try/catch + toast + 全局 JS 错误捕获（main.ts），今后任何前端运行时错误都会写入日志便于定位
- **后续优化**：添加图标/新建文件夹时若被自动放到下一页，**应用自动切换到该页**（用户能立刻看到图标加到了哪里，符合手机桌面习惯）；`addCell` 返回实际放置页码，测试补充"当前页放满→下一页并返回页码"
- **后续优化**：添加图标**入场特效**——新图标从 15% 缩放弹出（弹性缓动，1.6s 后自动清除）；设置 → 特效 面板可单独开关（persisted 于 config.json appearance.effects.iconAdd）
- **调整**（用户反馈）：去掉光环扩散，只保留缩放弹出；特效开关放设置里单独的区域
- **后续优化**：**窗口显示/隐藏过渡特效**（macOS 风格）——隐藏时淡出 + 轻微缩放（200ms），显示时淡入；托盘/Alt+Space 的隐藏改为发事件给前端播完动画再真正隐藏；设置 → 特效 可单独开关（effects.windowAnim）
- **调整**（用户反馈）：设置面板隐藏竖向滚动条（scrollbar-width: none + ::-webkit-scrollbar display:none，滚轮仍可滚动）
- **后续优化**：**鼠标左滑/右滑、触屏左右滑动切换页面**（手机桌面习惯）——按住左右拖动手感跟手（阻尼跟随），松手达阈值两段式滑出/滑入动画切页，未达回弹；仅正常模式生效（编辑模式拖拽图标不受影响），滑动后抑制图标点击/空白隐藏误触
- **后续优化**：系统应用面板新增"**选择自定义 exe 位置…**"——文件对话框选任意 .exe，自动取文件名并提取应用图标加入桌面（borrow 模式同样可用）
- **新插件：🎵 音乐控制**（dev.homedesktop.music）——通过 Windows SMTC（系统媒体传输控制）显示当前播放的音乐（封面/标题/歌手/来源应用），提供**上一曲 / 播放暂停 / 下一曲**按钮；封面经 SMTC 缩略图读取为 data URL（≤2MB，PNG/JPEG 魔数识别）；专用 MTA 工作线程 + 通道（避免阻塞主线程）；非 Windows 平台命令返回"不支持"提示；顺带修复 build.rs 复制 WebView2Loader.dll 触发 tauri dev 无限重建循环（内容相同跳过）
- **修复**（用户反馈）：点击下一曲/上一曲后不自动播放——AmcfyMusic 等播放器 SMTC 跳曲后状态与音频失步（报 Playing 但无声）。对策：跳曲成功后等 1.5s（播放器加载曲目），再做"暂停→播放"踢击强制重启音频引擎（最多 3 轮，实测 1 轮即恢复自动播放）；保留状态变化追踪日志便于排查播放器兼容性
- **新功能：🎤 歌词**（用户提出）——音乐小组件新增歌词按钮，打开全屏歌词面板（LRCLIB 免费接口，无需密钥）：SMTC timeline 提供播放进度（MediaInfo 增加 position/duration），LRC 逐行解析，**随播放逐行高亮 + 自动居中滚动**（卡拉OK式）；精确匹配失败自动搜索取时长最接近版本；纯音乐/未找到有对应提示
## 2026-02-13（发布 v0.4.1：网页图标缓存与稳定性修复）✅

- **内容**（自 v0.4.0）：
  - **网页图标磁盘缓存**：按网址抓取一次并缓存（icons/web/），之后直接读缓存不再联网；图标尊重各实例已保存的网址（此前回退默认百度）
  - **崩溃修复**：抓取中文页面时 UTF-8 截断越界 panic；图标大小上限 300KB → 4MB（大图标站点可显示）
- **发布流程**：release/v0.4.1 分支 → 版本号 0.4.0→0.4.1 → 合并回 main → 打标签 v0.4.1 → CI 自动构建并创建草稿 Release
## 2026-02-13（发布 v0.4.0：网页快捷方式 + 自动隐藏）✅

- **内容**（自 v0.3.0）：
  - **网页快捷方式插件**（🌐 web-shortcut）：自定义网址、点击用默认浏览器打开；自动获取**网站图标**（页面声明 icon → favicon.ico/png，自签证书站点也支持，data URL 方案）与**网站标题**（Rust 抓取 + 免证书校验）
  - **自动隐藏**：启动外部应用/网页后隐藏本应用；点击页面空白区域隐藏（Alt+Space 唤出）
  - 在线市场 11 个插件（jsDelivr 分发）
  - 动作 {设置键} 占位符能力（插件可配置动作）
- **发布流程**：release/v0.4.0 分支 → 版本号 0.3.0→0.4.0 → 合并回 main → 打标签 v0.4.0 → CI 自动构建三平台并创建草稿 Release
## 2026-02-13（网页插件：网站图标 + 自动获取网站标题）✅ 用户验收通过

- **需求**（用户提出）：网页快捷方式可以获取网站图标、网站标题
- **实现**：
  - **网站图标**：新组件 FaviconIcon —— 读取实例 url → 显示网站 favicon（兜底链 /favicon.ico → /favicon.png → emoji，不依赖第三方服务）；含 url 设置项的插件图标自动生效
  - **网站标题**：Rust 命令 web_fetch_title（ureq 拉取 HTML，提取 &lt;title&gt;，实体解码/去空白/限长 60）→ 添加网页图标或修改网址时自动把图标名设为网站标题
- **验证**：cargo check 通过；svelte-check 0/0；vitest 83/83；GitHub/百度标题提取实测正常
- **后续修复**（用户实测反馈迭代）：① 无 /favicon.ico 的站点 → 解析页面 link rel=icon 声明图标；② 自签证书站点（OpenWrt 路由器）→ Rust 免证书校验抓取 + 转 data URL（WebView 加载远程图不跳过证书校验）；③ FaviconIcon 响应式（改网址自动重抓图标）
## 2026-02-13（网页快捷方式插件：自定义网址）✅

- **需求**（用户提出）：增加一个"添加网站 URL"的插件并发布到 GitHub
- **实现**：
  - 新插件 dev.homedesktop.web-shortcut（网页（自定义网址）🌐）：设置项 url（网址），点击用默认浏览器打开
  - 动作占位符支持：launch_cell 对插件动作的 path/cmd 支持 {设置键}（如 {url}）→ 用实例设置（cell.<cellId>.url）替换，缺省回退 manifest 默认值（plugins.rs::resolve_placeholders）
  - 已上架在线市场（HomeDesktopPlugins，jsDelivr 分发）
- **验证**：cargo check 通过
## 2026-02-13（发布 v0.3.0：自由摆放 + 仅全屏）✅

- **内容**（自 v0.2.1）：
  - **自由摆放（v3）**：主页面 + 文件夹内拖拽任意定位，吸附网格、占用即交换、不自动重排；旧布局自动迁移分配坐标
  - **仅全屏模式**：启动即全屏（窗口 fullscreen + 启动兜底），移除窗口模式（⛶ 切换/Esc 退出）
  - **网格自适应列数**：按窗口宽度计算列数，画布恰好铺满；越界/重叠单元自动移回空位（含高度边界压缩，消除滚动条）；移除页面内 ＋ 占位，统一顶栏 ＋
  - 多项修复：全屏启动卡死（setFullscreen 不阻塞）、添加按实际尺寸找位、fit 后自动持久化
- **发布流程**：release/v0.3.0 分支 → 版本号 0.2.1→0.3.0 → 合并回 main → 打标签 v0.3.0 → CI 自动构建三平台并创建草稿 Release
## 2026-02-13（仅全屏模式 + 网格自适应列数）⏳ 待验收

- **需求**（用户提出）：① 图标被窗口截掉一半 → 网格列数按窗口大小自适应（能放下的最小列数）；② 直接按全屏开发，不做窗口模式
- **实现**：窗口 fullscreen: true 启动即全屏（移除 ⛶ 切换/Esc 退出/全屏记忆）；Grid 按窗口宽度动态计算列数（画布恰好铺满窗口），activePageCols 同步给 stores；窄窗口保留横向滚动兜底
## 2026-02-13（自由摆放：主页面 + 文件夹内）⏳ 待验收

- **需求**（用户提出）：支持自由摆放，主页面与文件夹内部都可；吸附网格、不自动重排
- **实现**：
  - 布局 schema **v2 → v3**：Cell/IconItem 增加 x/y（网格坐标，serde 缺省）；core 迁移 v1→v3 幂等（旧布局按 PAGE_COLS=12 / FOLDER_COLS=6 虚拟网格分配坐标）
  - 渲染：主页面（Grid）与文件夹（FolderView）改为**虚拟画布 + 绝对定位**（不再 CSS grid 流式排布）；画布宽度固定 12/6 列，高度随内容；＋ 按钮自动放在首个空位
  - 拖拽：编辑模式拖动 → 单元跟随指针 → 落点**吸附网格**（虚线幽灵框预览）→ 目标槽被占用**交换位置**；悬停文件夹可拖入；边缘翻页跨页移动带坐标
  - stores：setCellPosition / setIconPosition（占用即交换）、addCell / addIconToFolder / moveIconToFolder 自动找空位、moveCellAcrossPages 改为 (id, x, y)
- **验证**：core 22/22、vitest 82/82、svelte-check 0 错误 0 警告
## 2026-02-13（发布 v0.2.1：小版本更新）✅

- **内容**（自 v0.2.0）：网络代理设置、在线市场索引 SHA 固定、移动图标仅限编辑模式、图标区黑框修复
- **发布流程**：release/v0.2.1 分支 → 版本号 0.2.0→0.2.1 → 合并回 main → 打标签 v0.2.1 → CI 自动构建三平台并创建草稿 Release
## 2026-02-13（交互修复：移动仅限编辑模式 + 图标区黑框）✅ 用户验收通过

- **移动仅限编辑模式**（用户要求"非编辑模式下不能移动"）：桌面网格与文件夹内，鼠标拖动只在 ✎ 编辑模式拾取；非编辑模式点击正常启动；触屏长按仍为进入编辑模式的入口
- **图标区外圈黑框修复**（用户反馈：空白处按键出现黑色边框）：网格容器 tabindex=-1 点击聚焦后，再按键触发 Chromium 默认 focus ring → 禁用 .grid 的 outline（含 :focus/:focus-visible），图标自身键盘焦点描边保留
## 2026-02-13（网络代理设置）✅

- **需求**（用户提出"添加代理的功能"，此前已规划）：应用内可配置网络代理，用于在线市场等网络请求
- **实现**：
  - 设置面板新增「网络代理」区块：模式（不使用 / HTTP / SOCKS5）+ 地址 + 端口 + 可选用户名密码，一键保存
  - 持久化：config.json 的 proxy.mode / proxy.host / proxy.port / proxy.username / proxy.password
  - Rust：ureq 升级 socks-proxy feature；market_agent() 按配置构造 Agent（Proxy::new 支持 user:pass@）；market_remote_list / market_remote_install 统一走该 Agent；代理信息写入操作日志
  - 无代理（mode=none）时行为与之前完全一致
- **验证**：cargo check 通过；svelte-check 0 错误 0 警告
## 2026-02-13（发布 v0.2.0：在线插件市场）✅

- **新功能**：在线插件市场（GitHub 仓库 HomeDesktopPlugins，jsDelivr CDN 分发；市场页新增在线页签；plugin.marketUrl 可配置）
- **修复**：在线安装卡死（URL 斜杠 + 异步化 + 下载进度显示）；卸载确认框/toast 被弹层遮挡（z-index 分层修正）
- **发布流程**：release/v0.2.0 分支 → 版本号 0.1.0→0.2.0 → 合并回 main → 打标签 v0.2.0 → CI 自动构建三平台并创建草稿 Release
## 2026-02-13（修复：在线安装卡死 + 卸载不可用）✅

- **问题**（用户实测反馈）：
  1. 市场在线安装点击后**卡住**：下载 URL 少斜杠（base trim 掉结尾 / 后直接拼文件名 → marketdemo-notepad-...），请求 404/超时 42s；且命令是**同步**的，阻塞主线程 → 整个 UI 冻结
  2. 插件**卸载不了**：卸载操作本身正确，但被冻结的 UI 吞掉点击；且 dev 模式下项目 plugins/ 目录存在同名插件，卸载用户副本后列表仍显示（变为"内置"标记）
- **修复**：
  - plugins.rs：URL 拼接改为 {base}/{file}（统一一个分隔符）；market_remote_list/market_remote_install 改为 **async + spawn_blocking**（下载在阻塞线程池执行，不卡 UI）；新增 **IPC Channel 下载进度**（received/total，64KB 分块推送）
  - MarketList.svelte：在线安装显示**进度标签**（"安装中 45%"；无 Content-Length 时显示"安装中…"），防连点
  - App.svelte：卸载后若 dev 目录仍有同名插件，toast 明确提示"用户副本已卸载（开发目录仍有同名内置插件）"
- **验证**：cargo check 通过；svelte-check 0 错误 0 警告；修复后 URL 实测 200
## 2026-02-13（产品决策：规划"应用内代理设置"功能，未实现）

- **需求**（用户提出，原话大意："后续可以在软件里面设置一个代理的功能"）：应用内可配置网络代理，用于在线市场下载等网络请求
- **背景**：在线市场默认走 jsDelivr CDN（raw.githubusercontent 在国内网络不可达）；代理功能可让用户用自己的代理访问任意市场源
- **方案要点（待实现）**：设置面板加代理配置（类型 HTTP/SOCKS5、地址、端口、可选用户名密码）；Rust 侧 ureq Agent 应用代理；持久化到 config.json；已记入 PRD「明确不做」清单（规划后续）
- **状态**：⏳ 规划中，未排期
## 2026-02-13（在线插件市场：GitHub 仓库拉取安装）✅

- **需求**（用户提出）：插件市场建一个 GitHub 仓库（HomeDesktopPlugins），应用可以从仓库下载插件。
- **实现**：
  - 新仓库 **https://github.com/Eggplant4363/HomeDesktopPlugins**（公开）：market/index.json 索引 + 插件 zip 包（demo-timer / demo-cmd）
  - 后端：新增 market_remote_list(url)（拉取索引，标记已安装）+ market_remote_install(base, file)（下载 zip 到本地 market/ 后复用安装链路；64MB 上限、文件名防穿越）；HTTP 客户端用 **ureq 2**
  - 前端：MarketList 拆为 **本地市场 / 在线市场** 双页签；在线页签一键安装
  - **网络适配**：raw.githubusercontent.com 在国内网络不可达（实测 000）→ 默认索引走 **jsDelivr CDN**（实测 200）；zip base 自动跟随索引目录；支持配置 plugin.marketUrl 覆盖
- **验证**：cargo check 通过；svelte-check 0 错误 0 警告；vitest 83/83；jsDelivr 索引与两个 zip 均 200
## 2026-02-13（发布 v0.1.0 Release）✅

- **发布**：打标签 0.1.0 → workflow 新增标签触发 + release 任务（softprops/action-gh-release），三平台构建后自动创建**草稿 Release**
- **修复**：bundle 产物上传路径 bug —— 产物在工作区根 	arget/release/bundle/（cargo workspace 共享 target），原路径 src-tauri/target/... 匹配不到文件 → 三平台安装包从未上传（CI 日志 No files were found... No artifacts will be uploaded）；改为 	arget/release/bundle/**/* + 	arget/*/release/bundle/**/*（覆盖 mac 交叉目标）
- **产物**（8 个，全部上传成功）：Windows NSIS exe + MSI、macOS aarch64 dmg、Linux deb/rpm/AppImage（+ deb 内部 tar.gz×2）

## 2026-02-13（发布到 GitHub + CI 三平台全绿）✅

- **发布**：仓库 https://github.com/Eggplant4363/HomeDesktop （私有，SSH 密钥 id_ed25519_homedesktop，提交身份 Eggplant4363）；README 重写（功能清单/插件示例/打包说明）+ 主界面截图 + MIT LICENSE
- **CI 修复历程**（build.yml，三平台矩阵 Windows/macOS/Linux）：
  1. Windows 缺 WebView2Loader.dll（exe 静态导入）→ 构建前从 NuGet（Microsoft.Web.WebView2）拉取
  2. macOS/Linux 编译失败：windows 0.61 的无条件依赖把 windows-future 0.2.1 拖进依赖树，其 bindings.rs 在非 Windows 引用 windows_core::imp::IMarshal/marshaler（上游 bug，无 0.2.2 修复版）；winreg 0.55 在非 Windows 直接 compile_error! → 两个依赖都改为 [target.'cfg(windows)'.dependencies]，apps.rs::scan_registry_app_paths 加 cfg 门控 + 非 Windows 空实现（stats.rs 原有 cfg 桩）
  3. macOS/Linux 仍失败：tauri.conf.json bundle.resources 引用 resources/WebView2Loader.dll，仅 Windows 由 build.rs 从 target 复制 → DLL 入库（1.0.3650.58，与发布产物一致；Windows 上 build.rs 仍用 webview2-com-sys 生成版覆盖）
- **结果**：三平台 Actions 全绿（Windows NSIS/MSI、macOS dmg、Linux deb/AppImage 产物自动上传 artifact）
# 变更日志 — HomeDesktop

> 按 skill `product-driven-project` P5 要求维护：代码与文档同步记录。
> 本文件即本项目长期记忆（Memory）：每轮迭代/每个 bug 修复/每个产品决策都记录于此。

## 2026-02-13（插件通知能力：系统右下角 toast）✅ 用户验收通过

- **需求**（用户提出）：给插件加**通知能力**（不是界面按钮）——比如倒计时到点时在桌面右下角弹通知。
- **实现**：
  - 后端：接入 **`tauri-plugin-notification`**（`lib.rs` 注册 `.plugin(tauri_plugin_notification::init())`）；新增 **`app_notify(title, body)`** 命令（`src-tauri/src/notify.rs`，经 `NotificationExt` 弹 Windows toast，成功写操作日志 `系统通知: …`）；capabilities 增加 `notification:default`
  - 插件桥：`window.__homedesktopPlugin.notify(title, body)`（shim + 宿主 `handleBridgeMessage` 的 `notify` 分支 → `invoke("app_notify")`，成功回包 `true`）
  - 示例：`demo-timer` 倒计时**到点发一次**通知（实例标志位防重，目标秒数变化重置）；manifest 新增设置 **`enableNotify`（到点通知，默认开）**；widget.js/manifest 同步到 `plugins/`（dev 扫描）并重新打包 `demo-timer-1.0.0.zip`（市场种子同步更新）
- **文档**：`PLUGIN_API.md` 桥 API 表新增 `notify` 行 + 通知能力说明
- **验证**：cargo check 通过；vitest 83/83（新增 `handleBridgeMessage` notify 用例）；svelte-check 0 错误 0 警告

### 修复（用户实测没看到通知）
- **根因 ①**：`enableNotify` 设置类型误写为 `"boolean"` → 设置类型合法值是 `text|number|select|toggle`，manifest 解析失败（日志 `unknown variant 'boolean'`）→ 改为 **`"toggle"`**（`plugins-dist/` 与 `plugins/` 两处 + 文档示例）
- **根因 ②**：用户数据目录 `%APPDATA%\dev.homedesktop.app\plugins\dev.homedesktop.demo-timer\` 里是**旧版插件**（无 notify 的旧 widget.js）→ 直接覆盖更新用户副本（widget.js + manifest.json），并重新打包 zip + 更新市场种子
- 重启 dev 验证：invalid manifest 错误消失、`插件小组件已挂载(iframe): dev.homedesktop.demo-timer`（加载新版 widget.js）

## 2026-02-13（插件独立页面：已安装 / 市场 双页签）✅ 用户验收通过

- **需求**（用户提出）：插件单独做一个页面——一个"已安装"、一个"市场"。
- **实现**：
  - 新增 **`PluginsPanel.svelte`**：单页两个页签——**已安装**（插件列表：类型/版本/内置标记 + 更新/卸载，卸载仍走确认框）/**市场**（复用新抽出的 `MarketList`：浏览/刷新/安装）
  - 入口统一：**＋ 菜单「🧩 插件管理（已安装 / 市场）…」**；设置里原"插件列表 + 市场按钮"合并为一个「🧩 打开插件管理…」按钮
  - 卸载后列表同步（plugins store 响应式）、市场每次打开重扫（状态同步）
  - 删除废弃的 MarketPanel（逻辑并入 MarketList/PluginsPanel）
- **验证**：svelte-check 0 错误 0 警告、vitest 80/80

## 2026-02-13（再次打包发布：含 M16 插件 v2 + 沙箱 + 市场）

- 全量 release 构建（含 M16 全部：插件 v2 自定义小组件、iframe 沙箱、本地插件市场）：**NSIS 1.56MB / MSI 2.19MB / 绿色 exe 4.15MB**
- **静默安装实测**：`$INSTDIR` 含 exe + WebView2Loader.dll + 6 个内置插件（calendar/clock/sysmonitor/system-apps/todo/weather）；安装版运行正常（窗口响应）
- 产物已更新到 `release-packages/`（安装版实测目录 `.install-test/` 可自行运行）

## 2026-02-13（插件市场交互优化：独立面板 + 卸载状态同步）

- **需求**（用户提出）：① 市场要有按钮直接打开；② 卸载后市场列表要同步显示"未安装"。
- **实现**：
  - 新增独立 **`MarketPanel.svelte`** 面板（浏览/刷新/安装）；**＋ 菜单新增「🛒 打开插件市场…」按钮**，设置里「插件市场」区块也改为「打开插件市场…」按钮
  - 面板**每次打开重新扫描** → 在设置里卸载插件后重开市场，状态自动同步为"未安装"；安装成功也立即刷新状态
- **验证**：svelte-check 0 错误 0 警告、vitest 80/80

## 2026-02-13（插件市场目录：本地 market/ 浏览安装）

- **需求**：插件 v2 进阶第 2 步——本地插件市场。
- **Rust**：`market_scan` 命令——扫描 app 数据目录 `market/*.zip`，逐个读取 zip 内 manifest（core `ManifestInfo` 补 emoji 字段）列出 名称/版本/类型/是否已安装；`market_install` 复用现有 `plugins_install`
- **前端**：设置面板新增「插件市场（本地目录）」区块——显示市场目录路径、🔄 刷新列表、每个包 [安装]（已安装显示标签）；打开设置自动刷新
- **使用方式**：把 zip 插件包放进 `%APPDATA%\dev.homedesktop.app\market\` → 设置里点安装（已放 demo-timer / demo-cmd 两个示例包）
- **验证**：cargo check 通过、svelte-check 0 错误 0 警告、vitest 80/80；已重启 dev（tauri-dev45）

## 2026-02-13（Bug 修复：沙箱 iframe 内倒计时空白）

- **根因**：sandbox iframe（无 same-origin）内用 `<script src=asset://…>` **跨源加载 asset 被沙箱阻挡** → 插件代码没执行 → 空白。
- **修复**：改为**主窗口 fetch 读取插件 JS 内容**（同源 asset 与壁纸一致），**内联进 srcdoc**（`</script>` 转义防截断）；沙箱内不再有外部脚本加载。
- **验证**：svelte-check 0 错误 0 警告、vitest 80/80（新增转义测试）；已重启 dev（tauri-dev44）

## 2026-02-13（M16 进阶：插件 iframe 沙箱隔离）

- **安全升级**：插件自带小组件 JS 改为在 **sandbox iframe**（`allow-scripts`、无 same-origin）内运行——**无法访问主应用上下文、无法直接 invoke 系统命令**（之前与 command 动作同级权限）
- **桥重构**：iframe 内 shim 定义 `window.__homedesktopPlugin`，经 postMessage 转发 get/set 设置；宿主 `handleBridgeMessage` 响应；**插件开发 API 不变**（demo-timer 无需改动）
- **点击联动**：iframe 内点击（非交互元素，可加 `data-hd-noopen` 跳过）转发给宿主 → 打开设置菜单
- **验证**：svelte-check 0 错误 0 警告、vitest 79/79（新增 srcdoc 构造测试）；已重启 dev（tauri-dev43）
- 文档：PLUGIN_API §5.4 更新沙箱说明；PLUGIN_V2_DESIGN 待补充沙箱实施记录

## 2026-02-13（M16：插件 v2 进阶）✅ 用户验收通过（日志佐证：插件小组件已挂载）

- **manifest 新字段** `widgetFile`/`widgetElement`（+ `PluginInfo.dir`）：core 同步 + 测试；旧插件不受影响
- **宿主机制**：`pluginWidgetHost`（asset URL 用官方 convertFileSrc 编码 + 作用域运行时放行 dev 插件目录 + 脚本去重加载 + 元素实例化 + `window.__homedesktopPlugin` 设置桥）
- **交互**：点击小组件 = 打开设置（内部交互元素不触发）；倒计时示例目标秒数变化即重新计时
- **示例插件**：`plugins-dist/demo-timer-1.0.0.zip`「⏱️ 倒计时」
- **验证**：core 25/25、vitest 78/78、svelte-check 0/0；日志确认 `插件小组件已挂载: dev.homedesktop.demo-timer hd-timer-widget`

## 2026-02-13（M16 交互：点击小组件打开设置 + 倒计时改时间重开始）

- **需求**（用户提出）：点击插件小组件时设置定时时间。
- **实现**：
  - `WidgetTile` 正常模式点击 → 打开该插件设置菜单（Enter 键盘同样可用）；**点击落在组件内部按钮/输入框等交互元素时不触发**（待办等带控件的小组件不受影响）
  - 示例倒计时 `widget.js`：**目标秒数变化时重新开始倒计时**（设置新时间立即从头计）
- **验证**：svelte-check 0 错误 0 警告、vitest 78/78；已重启 dev（tauri-dev42）

## 2026-02-13（Bug 修复：插件脚本仍加载失败 → asset URL 格式）

- **二次根因**：放行作用域后仍失败——手拼的 `asset://localhost/<原始路径>` 是**未编码**格式；Tauri 2 的 asset 协议要求 **`convertFileSrc` 生成的编码格式**（项目内壁纸正是用 convertFileSrc 才正常）。
- **修复**：`pluginWidgetUrl` 改用官方 `convertFileSrc`（含 URL 编码）；纯路径拼接抽为 `pluginWidgetPath`（可单测）；宿主新增 `加载插件脚本: <url>` 诊断日志。
- **验证**：svelte-check 0 错误 0 警告、vitest 78/78；已重启 dev（tauri-dev41）

## 2026-02-13（Bug 修复：插件自带小组件脚本加载失败）

- **现象**（用户报告）：添加倒计时插件显示"插件脚本加载失败"。
- **根因**：asset 协议作用域只覆盖 `$APPDATA/**`；**dev 模式插件目录在项目根 `plugins/`（不在 APPDATA 下）**，`asset://` 加载被安全策略拒绝（zip 装到用户数据目录的不受影响）。
- **修复**：启动时 `plugins::allow_asset_scope` 把所有插件目录（用户数据/资源/dev 项目根）**动态加入 asset 协议作用域**（`allow_directory` 递归放行）。
- **验证**：cargo check 通过；已重启 dev（tauri-dev40）

## 2026-02-13（M16：插件 v2 进阶——zip 插件可携带自定义 JS 小组件）🚧 已实现待验收

- **manifest 新字段**：`widgetFile`（插件目录内 JS 文件）+ `widgetElement`（自定义元素标签名），`widgetComponent` 占位 `"__plugin__"`；core `Manifest`/`PluginInfo` 新增 + `PluginInfo.dir`（插件目录绝对路径）；旧插件不受影响（+2 例 core 测试）
- **宿主机制**：`pluginWidgetHost.svelte.ts`——`assetUrlFor`（路径→asset 协议 URL，防双斜杠）+ `loadPluginScript`（全局去重只加载一次）+ `createPluginElement`（cell-id 属性注入）；注入 **`window.__homedesktopPlugin` 桥**（`getSetting`/`setSetting` 读写实例设置）；`WidgetTile` 新增插件组件分支 → `PluginWidgetHost.svelte`（加载失败显示重试）
- **示例插件**：`plugins-dist/demo-timer-1.0.0.zip`「倒计时」——自定义元素（shadow DOM 自带样式）+ manifest（settings 目标秒数），已同步到 dev 项目 plugins/ 便于开发调试
- **文档**：PLUGIN_API.md 新增 §5.4（插件自带小组件：字段/写法/桥 API/安全提示）
- **验证**：core 测试 25/25、cargo check、svelte-check 0 错误 0 警告、vitest 78/78（新增 assetUrlFor 2 例）；已重启 dev（tauri-dev39）

## 2026-02-13（M15：重新打包发布）✅ 完成并验证

- **重新 `tauri build`**（含 M6–M14 全部新功能）：NSIS 安装包 1.55MB / MSI 2.18MB / 绿色 exe 4.13MB
- **修复打包缺口**：clock/weather 的 manifest 此前只存在于 dev 的项目根目录，未进发布包（安装版会没有时钟/天气小组件）——补进 `resources/plugins/` + `bundle.resources` 后重建，发布包内置插件 6 个（clock/weather/calendar/sysmonitor/todo/system-apps）
- **静默安装实测**：NSIS `/S` 安装到临时目录 → `$INSTDIR` 含 homedesktop.exe + **WebView2Loader.dll**（nsis-hooks 生效）+ `resources/plugins/` 6 个插件目录；安装版运行正常（窗口响应、应用数据完好）
- **说明**：release 构建日志按需求默认关闭（homedesktop.log 不生成），运行验证以"进程/窗口/资源齐全"为准
- **产物**（`release-packages/`）：`HomeDesktop_0.1.0_x64-setup.exe`、`HomeDesktop_0.1.0_x64_en-US.msi`、绿色 `homedesktop.exe` + `WebView2Loader.dll`

## 2026-02-13（M14：性能优化——图标请求并发限制）

- **问题**：系统应用面板一次挂载会并发发起上百个 `app_icon` 请求，洪泛 IPC 与后端线程池（之前"刷新慢/卡"的诱因之一）
- **修复**：`appIcons.loadAppIcon` 加**并发信号量（同时最多 6 个）**，其余排队；同路径仍去重、磁盘缓存仍生效，图标渐进式显示
- **验证**：svelte-check 0 错误 0 警告、vitest 76/76

## 2026-02-13（M15：重新打包发布）🚧 构建中

## 2026-02-13（M13 补充：导入时可选"覆盖 / 合并"）

- **需求**（用户询问后选择）：导入备份时让我选——覆盖 or 合并（避免"备份后新增的图标被覆盖掉"）
- **合并语义**：core 新增 `merge_layout`（**按图标 id 去重**，含文件夹内：保留当前布局，追加备份中当前不存在的单元到对应页/新页）+ `merge_config`（按键合并、备份胜出）；+3 例 core 测试
- **Rust**：`backup_import` 增加 `mode` 参数（"merge"=合并，其余=覆盖）
- **前端**：导入备份 → 先选文件 → 弹「导入方式」选择（覆盖导入 / 合并导入 / 取消），说明文字讲清两者区别
- **验证**：core 测试 22/22、cargo check、svelte-check 0 错误 0 警告、vitest 76/76；已重启 dev（tauri-dev38）

## 2026-02-13（M13：布局/配置导出导入）🚧 已实现待验收

- **导出**：`backup_export` 命令把 layout.json + config.json 合并写为单个备份文件（含 app 标识/版本/时间戳）；设置面板「数据备份」→ 📤 导出备份…（保存对话框）
- **导入**：`backup_import` 校验备份文件（app 标识 + layout 存在；layout 走 v1→v2 迁移）→ 先备份当前文件为 .bak → 写回 layout.json + config.json → 返回摘要（页数/单元/配置键数）；前端提示后自动 `location.reload()` 全量生效
- **非法文件**：格式错误 / 非本应用备份 → 明确报错提示
- **验证**：cargo check 通过、svelte-check 0 错误 0 警告、vitest 76/76；已重启 dev（tauri-dev37）

## 2026-02-13（Bug 修复：应用图标重启后变成首字母）

- **现象**（用户报告）：重启应用后，桌面应用图标变成首字母（头像回退），不显示真实图标。
- **排查**（日志/实证定位）：
  - Rust 侧磁盘缓存**确认正常**：`DefaultHasher` 跨进程稳定（实测 3 次同值），360zip/AnxReader/Foxmail 三个路径的缓存 PNG 全部存在且有效（1709-2894B）；重启时 `app_icon` 命中缓存返回 data URL
  - 问题在前端：`appIcons` 缓存用了 `$state(new Map())`——**$state 的 Map 代理在模块级可能不触发模板重渲染**（项目其他响应式全是对象/数组，唯独此处用 Map），导致 data URL 已写入缓存但 `{#if appIcons.get(path)}` 不更新，一直显示头像
- **修复**：`appIcons` 改为 `$state<Record<string, string>>` 普通对象（与 pluginSettings 一致，已被验证实时生效）；AppIcon 改用 `appIcons[path]`；新增诊断日志 `app_icon 结果: <path> -> N bytes / null`
- **验证**：svelte-check 0 错误 0 警告、vitest 76/76；干净重启后日志确认 `app_icon 结果: …anx_reader.exe -> 2302 bytes`（data URL 已入前端缓存）
- **经验沉淀**：`$state` 响应式缓存用**普通对象/数组**，避免 Map/Set 代理在模块级失效的坑

## 2026-02-13（M12：小组件扩充——日历 / 系统监控 / 待办）🚧 已实现待验收

- **日历** `CalendarWidget`：月历视图（周日起始），左右翻月，今天高亮；月历网格计算抽为纯函数 `calendar.ts`（+3 例单测）
- **系统监控** `SysMonitorWidget`：CPU/内存使用率 + 进度条；Rust `sys_stats` 命令（Windows：GetSystemTimes 两次采样差值算 CPU、GlobalMemoryStatusEx 算内存），widgetRuntime 每 3 秒后台刷新（切页不重载）；非 Windows 返回 None 显示"…"
- **待办清单** `TodoWidget`：本地存储 `todo.<实例>.items`（config.json），**按实例独立**；添加/勾选完成/删除
- **内置插件**：新增 3 个 manifest（calendar/sysmonitor/todo，widgetComponent 映射注册表；dev `plugins/` + 发布 `resources/plugins/` 并加入 bundle.resources）
- **验证**：cargo check 通过、svelte-check 0 错误 0 警告、vitest 76/76（新增日历 3 例）；已重启 dev（tauri-dev34）
- **过程记录**：首次重启插件仍 6 个——日志定位到 `invalid plugin manifest: missing field`，新 manifest 缺必填 `actions` 字段（core Manifest 要求）；补 `"actions": []` 后插件 9 个 ✅（dev35 日志佐证）

## 2026-02-13（M11：插件管理——卸载/更新）🚧 已实现待验收

- **内置标记**：core `PluginInfo` 新增 `builtin` 字段（serde 省略 false）+ `collect_plugins_with_builtin`（按来源目录索引标记：索引 0=用户数据目录可卸载，其余=内置）——插件列表可区分"内置 / 用户安装"
- **卸载**：新命令 `plugins_uninstall`（删除用户数据 `plugins/<id>/`，内置插件拒绝）；前端确认框（删除类操作统一确认）→ 卸载后 `removeCellsByPlugin` **自动清理桌面上该插件的图标**（页面 + 文件夹内）→ 刷新列表
- **更新**：复用 zip 安装（`plugins_install` 覆盖旧目录），设置面板每行「更新」按钮
- **设置面板「插件」区块**：列出所有插件（emoji/名称/类型/版本/内置标记），用户安装的显示 [更新][卸载]
- **验证**：core 测试 19/19（新增来源标记 + builtin 序列化）、cargo check、svelte-check 0 错误 0 警告、vitest 73/73（新增 removeCellsByPlugin 2 例）；已重启 dev（tauri-dev33）

## 2026-02-13（M10：全局搜索面板）🚧 已实现待验收

- **快捷键唤起**：`shortcuts.rs` 升级为多动作系统——新增 `search` 动作（默认 **Ctrl+Space**，可配置），按下后 Rust 发 `homedesktop:search` 事件，前端监听打开/关闭面板；`shortcuts_set` 命令增加 `action` 参数（togglePad / search）
- **搜索面板** `SearchPanel.svelte`：居中浮层，**跨「桌面图标/文件夹 + 插件 + 系统应用」**搜索；↑↓ 选择、Enter 激活、Esc/点背景关闭；应用结果显示真实图标（复用 app_icon 磁盘缓存）
- **激活行为**：桌面图标 → 走正常启动（含系统应用插件拦截）；文件夹 → 打开文件夹视图；插件 → 执行插件动作；系统应用 → 新增 `launch_path` 命令直接启动（不经过桌面布局）
- **设置**：快捷键区块新增「打开全局搜索」配置行
- **验证**：cargo check 通过、svelte-check 0 错误 0 警告、vitest 71/71；已重启 dev（tauri-dev32）
> **产品约定（用户 2026-02-13 提出）**：**所有删除操作都必须弹确认框**（页面/图标/文件夹/文件夹内图标…），统一走 App 的通用确认框。

## 2026-02-13（删除操作全部加确认）

- **通用确认框**：App 新增 `confirmAction` 状态 + `askConfirm(title, message, onConfirm)`/`runConfirm`——所有删除统一弹「标题 + 说明 + 取消/删除（红色）」。
- **覆盖范围**：
  - 删除页面（−）✅（上轮已加，本轮并入通用框）
  - 删除图标（编辑模式 ×）→ 确认「删除图标「xxx」？」
  - 删除文件夹（×）→ 确认「删除文件夹「xxx」？文件夹内 N 个图标将一并删除」
  - 删除文件夹内图标 → 确认（FolderView ondelete 改为传 folderId+iconId，由 App 统一处理）
- **验证**：svelte-check 0 错误 0 警告、vitest 71/71
> **验收约定（用户 2026-02-13 提出）**：每个用户可操作的功能必须写**操作日志**（如"文件夹内重排: …"），
> 验收时以**运行时日志（%APPDATA%\dev.homedesktop.app\homedesktop.log）为证据自行判断是否生效**，不依赖口头确认。

## 2026-02-13（Bug 修复：切换页面按钮"消失"= 误删页 + 防误删保护）

- **现象**（用户报告）：点底部 ‹/› 切换页按钮几次后，按钮组消失了。
- **根因**（日志定位）：`删除页面 1` + `layout_save: 1 页`——页面真的被删了（2 页→1 页，按钮组只在 >1 页时显示）。删除按钮「−」紧挨在 › 右边，快速点切换时**误触 −**，把当前页（含内容）静默删掉了。
- **修复**：
  - **删除页面前弹确认框**：「删除第 N 页？该页所有图标将被移除且无法撤销」[取消/删除]（红色删除按钮）
  - **layout 自动备份**：`layout_save` 写前把旧 layout.json 复制为 `layout.json.bak`（单槽位，意外删除可手动恢复）
- **验证**：cargo check 通过、svelte-check 0 错误 0 警告、vitest 71/71；已重启 dev（tauri-dev31）
- **说明**：本次误删的第 1 页内容当时没有备份，无法恢复（备份从本次修复起生效）

## 2026-02-13（性能：应用图标加载加速）

- **根因**（用户报告"应用图标有时候刷新比较慢"）：`app_icon` 是**同步命令**（占 UI 主线程），每次都要重新 SHGetFileInfo + GetDIBits + PNG 编码；首次打开应用面板要串行提取上百个图标；重启后内存缓存丢失全部重提
- **修复**（`apps.rs`）：
  - `app_icon` 改为 **async**，GDI 提取放 `tauri::async_runtime::spawn_blocking`（阻塞线程池，不卡 UI）
  - **磁盘持久化缓存**：提取成功后写入 `%APPDATA%\dev.homedesktop.app\icons\<path hash>.png`，下次（含重启后）直接读文件秒出
- **验证**：cargo check 通过；已重启 dev（tauri-dev30）

## 2026-02-13（M9：图标自定义）🚧 已实现待验收

- **layout schema 扩展**（M9 前提）：IconCell 新增可选字段 `emoji/color/iconPath`；**Rust Cell::Icon + IconItem 同步**（serde default + skip），往返持久化不丢字段（core 测试含自定义字段往返断言）
- **编辑模式 📝 按钮**：图标 tile 新增"自定义"按钮 → 弹窗：
  - **重命名**（标题）
  - **换 emoji**（12 个预设 + 手输，留空=回退插件默认）
  - **换颜色**（8 色预设圆点，留空=透明）
  - **借用系统应用图标**：🎨 打开系统应用面板（新增 borrow 模式）选一个应用，用它的真实图标
- 渲染：`IconCell.iconPath` → 真实系统图标；`color` → 彩色圆角底；`emoji` 覆盖插件 emoji；`updateIconAppearance` 统一更新（空字符串=清除）
- **验证**：cargo check 通过、core 测试 17/17（含自定义字段往返）、svelte-check 0 错误 0 警告、vitest 71/71（新增 M9 store 测试 3 例）
- **注意**：改 schema 后必须重启 dev（旧二进制持久化会丢新字段）——已重启（tauri-dev29）

## 2026-02-13（M8：文件夹交互补全）✅ 用户验收通过（日志佐证：文件夹内重排 / 编辑文件夹）

- **文件夹内拖拽排序**：`FolderView` 增加 Pointer Events 拖拽（鼠标移动>4px 即拖；触屏长按 350ms 进入编辑并拾取）——拖到另一图标前/后出现指示条，空白处释放追加到末尾；`reorderIconInFolder(folderId, dragId, targetId|null, pos)` 持久化
- **文件夹编辑**：编辑模式文件夹 tile 新增 📝 按钮 → 弹窗改名称 / 换 emoji（含 12 个预设 emoji 快捷选择）；`renameFolder` / `setFolderEmoji`
- **验证**：svelte-check 0 错误 0 警告、vitest 68/68（新增 M8 store 测试 4 例）；运行时日志确认用户实际操作（拖拽重排 + 两次改名保存）

## 2026-02-13（插件设置改为按实例独立）

### 再修复：设置仍不马上生效（用户二报）
- **新根因**：① 设置菜单文本/数字输入框用 `onchange`（**失焦/回车才触发保存**）——用户输入完直接看小组件，保存根本没执行；② 前一次修复依赖"设置菜单主动刷新"，但刷新时机被 onchange 卡住
- **修复**：
  - 文本/数字输入改为 **`oninput`**（每敲一个字即保存，实时更新设置缓存）
  - 刷新**防抖 500ms**（连续输入只刷一次）：保存后清掉该实例缓存 → 触发该实例刷新
  - `refreshWidget` 改为返回 `boolean`（是否真正执行拉取），保存后日志记录"刷新完成/未执行"，便于排查
- **诊断日志**（dev 可见于 homedesktop.log）：天气实例挂载 id、天气拉取的城市、设置保存后刷新结果
- **验证**：svelte-check 0 错误 0 警告、vitest 64/64（新增 widgetRuntime 实例隔离 4 例）；干净重启 dev 日志确认"天气实例挂载: <cellId> 城市=济南"按实例工作

## 2026-02-13（插件设置改为按实例独立）

### 补充修复：设置保存后不立马生效（用户报告）
- **根因**：天气的"城市"在**数据拉取时**读取——改城市只更新了设置缓存，天气数据要等 30 分钟定时刷新（或重开应用）才用新城市重新拉取，所以看起来"没生效"（时钟的开关是响应式派生，本来就即时）
- **修复**：`PluginSettingsMenu.save` 保存后**立即触发该实例刷新**——先 `delete widgetCache[instanceId]`（避免短暂显示旧数据），再 `refreshWidget(instanceId)`（图标插件无 widget 模块时是 no-op）
- **验证**：svelte-check 0 错误 0 警告、vitest 60/60

## 2026-02-13（插件设置改为按实例独立）

- **需求**（用户报告）：桌面放了多个天气小组件，改其中一个的城市，所有天气都跟着变（都变成济南）——希望**每个插件生成的图标有独立的实例设置**。
- **根因**：设置原来按插件 id 全局共享（`plugin.<id>.<key>`），所有同插件图标共用一个配置。
- **实现**：
  - `pluginSettings.svelte.ts` 新增实例级 API：`getCellSetting`/`setCellSetting`/`peekCellSetting`，键 `cell.<cellId>.<key>`；**未设置时回退插件级默认**（兼容旧共享配置 `plugin.<id>.<key>`），改一个实例只影响它自己
  - 小组件按实例工作：`WidgetTile` 把 `cellId` 传给组件；天气/时钟读实例设置
  - **天气数据缓存按实例隔离**：`registerWidget` 的 id 用实例 id（cellId），不同城市的天气小组件各刷各的、互不影响（原按插件 id 共享缓存）
  - `PluginSettingsMenu` 按实例保存（App 传入 `settingsTarget` cellId）
- **文档**：PLUGIN_API §5.2/§5.3 更新为按实例 API 示例
- **验证**：svelte-check 0 错误 0 警告、前端 vitest 60/60（新增 pluginSettings 实例隔离 4 例）

## 2026-02-13（Bug 修复：设置面板点击即关闭）

- **现象**（用户报告）：点快捷键录入区域，设置面板立刻消失，无法修改快捷键。
- **根因**：外观设置面板遮罩 `onclick={() => (showSettings = false)}` 是**任意点击都关闭**（其他设置项如主题/背景点一下也会误关）；快捷键录入需要面板保持打开，所以最先暴露。
- **修复**：
  - App.svelte 设置遮罩改为**仅点击背景关闭**（`e.target === e.currentTarget`，与插件设置菜单/添加菜单一致）
  - ShortcutRow 键盘监听改为**捕获阶段**（`window.addEventListener(..., true)`）：录制中按 Esc/组合键先于面板的 Esc 关闭逻辑处理，Esc 只取消录制、不再连带关闭面板
- **验证**：svelte-check 0 错误 0 警告、vitest 56/56

## 2026-02-13（M7：可配置全局快捷键）

- **快捷键不再写死**：`lib.rs` 不再用 builder 预注册 Alt+Space，改为 setup 时按配置动态注册（`shortcuts.rs`：`load_toggle` 读配置 `shortcuts.togglePad`，缺失/非法回退默认 `alt+space`）
- **动态修改**：命令 `shortcuts_set`——先注册新键（被其他应用占用则报错、旧键保持不变）→ 注销旧键 → 持久化，立即生效
- **设置面板「快捷键」区块**：`ShortcutRow.svelte`（点击进入"按下组合键…"录制态，Esc 取消），保存显示格式化（"Alt + Space"）+ 错误提示；`shortcuts.ts` 纯函数（`normalizeCombo`/`comboLabel`/`comboFromEvent`）+ 4 例单测
- 明确不做（用户确认）：图标级快捷键、翻页/搜索聚焦等其他动作
- 验证：cargo check 通过、svelte-check 0 错误 0 警告、前端 vitest 56/56

## 2026-02-13（M6：Launchpad 全屏 Pad）

- **全局快捷键 = Pad 开关**（`lib.rs` global-shortcut handler 改造，默认 Alt+Space）：窗口隐藏 → 显示并进全屏 Pad；全屏中 → 隐藏（Pad 消失）；窗口模式 → 进全屏
- **顶栏 ⛶ 按钮**：窗口模式 ⇄ 全屏 Pad 切换（`getCurrentWindow().setFullscreen`）；**Esc** 全屏中退出回窗口
- **记忆上次状态**：`system.ts` 读写配置 `ui.fullscreen`；启动时若上次为全屏 → 直接进全屏 Pad；窗口尺寸变化（含 Rust 热键触发的全屏切换）经 `onResized` 同步前端状态并自动记忆
- 规划文档：PRD 新增两个 P1 功能、milestones M6/M7 定稿（形态=同一张桌面铺满；快捷键仅 Pad 开关，不做图标级快捷键）
- 验证：cargo check 通过、svelte-check 0 错误 0 警告、前端 vitest 52/52

## 2026-02-13（编辑模式操作统一）

- **小组件 tile 补齐 📁 移入文件夹按钮**：`WidgetTile` 新增 `onmove`（图标/小组件/文件夹视图统一按钮布局：⇲ 📁 ⚙ ×）
- **文件夹视图内图标补齐 📁**：`FolderView` 新增 `onmove` 并传给 IconTile/WidgetTile → App `handleMove`
- **`moveIconToFolder` 支持文件夹之间移动**：源查找扩展到文件夹 items（文件夹 A → B），且不能移进自己所在的文件夹；新增 2 例测试
- 规则说明（有意为之的部分）：⚙ 设置仅当**插件声明了 settings** 才显示（应用无插件设置 → 无 ⚙）；文件夹固定 1×1、不可嵌套 → 无 ⇲/📁，仅 × 删除
- 验证：svelte-check 0 错误 0 警告、前端 vitest 52/52

## 2026-02-13（系统应用插件化 + 真实图标）

### 「添加系统应用」改造成内置插件（用户需求）
- **manifest 新增动作 `system_apps`**：core `ActionKind::SystemApps`（serde "system_apps"）；后端 `execute_action` 不执行该动作（由前端处理）；core 测试 16/16
- **内置插件「📱 系统应用」**（`plugins/system-apps/manifest.json` + 发布包 `resources/plugins/system-apps/` 随 bundle.resources 分发）：manifest 声明 `kind:"system_apps"`，像普通插件一样加入桌面；点击 → 前端拦截打开系统应用面板
- **系统应用面板** `SystemAppsPanel.svelte`：扫描注册表 App Paths + 开始菜单快捷方式，搜索过滤；启动拦截在 App.svelte `handleLaunch`（图标自带动作/插件动作任一为 system_apps 即打开面板）
- **槽位替换**（用户优化 2）：点击「系统应用」图标 → 面板选中应用 → `replaceCellWithApp`（stores）**原位替换**该图标（标题/pluginId/启动动作就地更新，页面与文件夹内均支持，位置不变）；想要多个应用就放多个「系统应用」图标
- **＋ 菜单移除应用区块**（用户优化 1）：AddMenu 删除「应用（系统已安装）」列表，添加应用统一走「系统应用」插件；真实图标改为面板/桌面图标按需懒加载
- **真实系统图标**：
  - Rust `app_icon` 命令（`apps.rs`）：Windows SHGetFileInfo 取 HICON → GetDIBits 取 32bpp 像素（颜色位图自带 alpha 则直用，否则 1bpp 掩码补透明）→ core `encode_rgba_png`（新增 image crate png 特性，纯函数可单测）→ base64 data URL；非 Windows 返回 None
  - 前端 `appIcons.svelte.ts`（$state Map 缓存 + 并发去重）、`AppIcon.svelte`（真实图标懒加载，加载中/失败回退首字母头像）；IconTile / AddMenu / SystemAppsPanel 统一接入
- 文档：PLUGIN_API.md §3 新增 `system_apps` 动作与内置插件示例；README 更新
- 验证：cargo check 通过、core 测试 16/16、svelte-check 0 错误 0 警告、前端 vitest 50/50

## 2026-02-13（插件开发者 API 文档）

- **新增 `docs/PLUGIN_API.md`**：面向第三方插件开发者的完整 API 文档——插件是什么/扫描顺序、manifest v2 全部字段、actions（app/command）、settings 统一设置菜单声明、widget 开发（组件注册表 + widgetRuntime 缓存/定时刷新 + 读取插件设置）、分发与安装（zip 规范 + 校验规则）、完整示例、版本历史
- **示例安装包升级 v2**：`plugins-dist/demo-cmd/manifest.json` 升级到 2.0.0（新增 `sizes` 1×1 + `settings` 打开地址/自动打开），重新打包为 `plugins-dist/demo-cmd-2.0.0.zip`（zip 根含 manifest.json，已校验内容），删除旧 1.0.0 zip；README 插件市场条目指向新包与 API 文档

## 2026-02-13（插件统一 API：尺寸声明 + 设置菜单）

### 插件 API v2（小米/安卓 widget 设计）
- **manifest 新增 `sizes`**：插件声明支持的尺寸档（如时钟/天气：2×1、2×2、4×2；图标类固定 1×1）——**切换大小只能选插件声明的那几档**（编辑模式 ⇲ 弹层按插件过滤）
- **manifest 新增 `settings`**：插件声明可配置项（`{key,label,type,options,default}`，type: text/number/select/toggle）——**框架提供统一设置菜单**（安卓风格：编辑模式点 ⚙）
- core：`SettingSpec/SettingType/SettingOption` + Manifest/PluginInfo 增加 `sizes/settings`（含默认值解析）；core 测试 13/13
- 前端：`pluginSettings.svelte.ts`（统一键值存储 `plugin.<id>.<key>` + $state 缓存响应式）、`PluginSettingsMenu.svelte`（统一渲染表单）；tile 编辑模式新增 **⚙ 设置按钮**（插件声明了 settings 才显示）
- 应用图标（非插件）固定 1×1；添加 widget 默认尺寸 = 插件 sizes[0]
- **内置插件接入**：
  - 时钟：sizes 三档 + 设置「显示秒/显示日期」开关（实时生效）
  - 天气：sizes 三档 + 设置「城市(文本)/温度单位(下拉 摄氏/华氏)」；天气配置从小组件内 ⚙ 迁移到统一设置菜单（旧 `weather.city` 配置自动迁移）
- 验证：svelte-check 0 警告、前端 44/44、core 13/13；应用已重启

## 2026-02-13（编辑模式 — 苹果风格）

### 编辑模式（用户需求：进入编辑模式后才出现缩放/删除等操作）
- **进入**：顶栏 **✎ 编辑**按钮（鼠标）；**触屏长按图标**（350ms，iOS 同款：进入编辑并拾取拖拽）
- **编辑模式表现**：
  - 所有图标**抖动**（wiggle 动画，苹果风格）
  - 每个图标**常显操作按钮**：⇲ 缩放 / 📁 移入文件夹 / × 删除（不再依赖悬停）
  - 可拖拽排序/移入文件夹/跨页（编辑模式下触屏小幅移动即拾取）
  - **点击图标不启动**（正常模式才启动）；文件夹不可打开
- **退出**：顶栏 **✓ 完成**按钮
- 正常模式：图标干净（无悬停按钮），点击即启动
- 实现：`stores.ui.editMode`（Svelte 模块 $state 不能整体重新赋值，用对象属性）；IconTile/WidgetTile/FolderTile 新增 `editMode` prop
- 验证：svelte-check 0 警告、前端 44/44；应用已重启

## 2026-02-13（小组件定时机制 + 深浅色独立壁纸）

### ① 小组件运行时（框架级机制，解决"切页重载"）
- **业界参考**：Android AppWidget / iOS WidgetKit——小组件数据由宿主统一管理，生命周期与页面切换解耦
- 新增 `src/core/widgetRuntime.svelte.ts`：
  - `registerWidget({id, refreshMs, fetch})`：插件声明刷新周期，全局调度器每分钟检查、过期即**后台刷新**（与页面切换无关）
  - `widgetCache`（$state）：数据缓存常驻模块级，**切页不丢**；组件挂载直接渲染缓存，刷新后自动更新
- `WeatherWidget` 重构：注册 30 分钟周期；挂载先渲染缓存（无网络请求），过期才后台刷新；改城市即时刷新

### ② 深浅色独立壁纸（Android 13+/iOS 同款方案）
- `appearance` 改为 `backgrounds: { dark, light }` 分开存储；`getCurrentBackground()` 按当前主题取
- 设置时作用于**当前主题**（UI 标注"当前为 X 主题"）；旧配置自动迁移（单背景 → 深色）
- 验证：svelte-check 0 警告、前端 44/44；应用已重启（日志确认前端加载、主题 light、迁移生效）

## 2026-02-13（安装包 WebView2Loader.dll 问题修复 ✅）

### 问题
- 安装版（NSIS）启动报"找不到 WebView2Loader.dll"：exe **静态导入**该 DLL，进程启动时必须与 exe 同目录
- tauri 的 `bundle.resources` 把 DLL 放到 `resources/` 子目录（exe 加载器不会去那里找）→ 安装后无法启动

### 修复（三层配合）
1. `build.rs`：在 `tauri_build::build()` **之前**把 webview2-com-sys 生成的 DLL 复制到 `src-tauri/resources/`（tauri-build 会校验 resources 路径，顺序必须在先）
2. `bundle.resources: ["resources/WebView2Loader.dll"]`：DLL 打进安装包（resources/ 目录）
3. **`nsis-hooks.nsh` + `bundle.windows.nsis.installerHooks`**：安装完成后把 DLL 从 `resources/` 复制到**安装根目录（exe 同目录）**
- 注：曾尝试 webview2-com-sys 的 `dynload` feature（0.38 已移除），已回退
- **验证**：静默安装 → exe 同目录出现 WebView2Loader.dll（156.6KB）→ **安装版启动成功**（~27MB）；release-packages 已更新；现有安装 `D:\Software\HomeDesktop` 已手动补齐 DLL 立即可用

## 2026-02-13（新版本打包完成 ✅）

- **release 重新打包成功**（含全部 P2 功能 + 日志系统 + 三项修复）：
  - `bundle/nsis/HomeDesktop_0.1.0_x64-setup.exe` — **1.35 MB**
  - `bundle/msi/HomeDesktop_0.1.0_x64_en-US.msi` — 2.0 MB
  - `release/homedesktop.exe` — 3.79 MB，实测运行正常（~28MB 内存）
- **release 日志关闭验证**：release 启动后日志文件不写入（init 清空后因级别 OFF 不再生成）✅

## 2026-02-13（修复全部验收通过 ✅）

- 用户确认：托盘左键菜单、壁纸、图标尺寸三项问题**全部修复验证通过**（尺寸根因为 `.drop-wrap` 包裹层导致 grid span 失效，已修复并实测：1x2/2x2/4x3 等整数倍尺寸正常渲染）
- 重新打包 release 安装包（含全部 P2 功能 + 日志系统 + 修复）

## 2026-02-13（图标尺寸渲染修复 — 根因）

### 根因（日志系统立功）
- 日志确认：`调整单元尺寸: 时钟 -> 4x3` 已触发且 `layout_save` 已保存（数据正确）
- **渲染层 bug**：M4 引入拖拽的 `.drop-wrap` 包裹层后，`grid-column/row: span` 样式仍写在**内层 tile 组件**上——**CSS Grid 的 span 只作用于网格容器直接子元素**，被包裹后全部失效 → 所有图标/小组件实际恒为 1×1
- 这也解释了为何 M3/M4 小组件看起来"还行"（时钟/天气文字大，1×1 也能看）但尺寸调整从未真正生效

### 修复
- `Grid.svelte`：span 样式移到 `.drop-wrap`（真正的网格子元素）上：`style="grid-column: span {cell.size.w}; grid-row: span {cell.size.h};"`
- `IconTile.svelte` / `WidgetTile.svelte`：移除根节点上的 span 样式；IconTile 高度改为 100% 适配跨行
- `FolderView.svelte`：图标/小组件加 `.cell-wrap` 包裹层并携带 span（文件夹内原为直接子元素，需同步）
- 验证：svelte-check 0 警告；HMR 已实时应用，应用运行中

## 2026-02-13（日志系统 + 图标大小诊断）

### 日志系统（用户需求）
- **Rust 分级日志**（`src-tauri/src/log.rs`）：级别 debug < info < warn < error < off；写入 **`%APPDATA%\dev.homedesktop.app\homedesktop.log`**（每次启动清空重建）；开发构建默认 **DEBUG**（记录全部操作），release 构建默认 **OFF**（用户要求关闭）；可用环境变量 `HOMEDESKTOP_LOG_LEVEL` 覆盖
- **前端日志**（`src/core/logger.ts`）：`log.debug/info/warn/error` → `invoke("log_write")` 写入同一日志文件；开发时同时输出到控制台
- 已埋点：启动信息（插件数/页数/主题/tileSize）、添加图标/应用/文件夹、删除、拖拽排序/移入文件夹、启动图标（launch_cell）、尺寸调整、主题/背景/壁纸、开机自启、安装插件、页面增删、托盘操作
- 关键命令 Rust 侧日志：`launch_action`、`launch_cell`、`layout_save`、托盘事件

### 图标大小诊断
- `handleSetTileSize` / `handleApplySize` 增加 **toast 操作反馈**（"图标大小 → Npx" / "尺寸已设为 W×H"）+ 日志
- 若点击后无 toast → 点击未触发（事件问题）；有 toast 但网格不变 → 渲染问题——用日志精确定位
- 注：本次 dev server 端口冲突（旧 vite 占 1420 导致新实例退出），实际运行实例为旧 dev server 自动重建的新版本（含全部修复 + 日志），已验证日志文件正常写入

## 2026-02-13（P2 问题修复）

### 用户反馈的 3 个问题（全部修复）
1. **托盘左键弹菜单** → `TrayIconBuilder.show_menu_on_left_click(false)`：菜单只在右键出现，左键 = 显示/隐藏窗口
2. **壁纸不生效** → asset 协议作用域写错：`$APPDATA` 已含应用标识（=`Roaming\dev.homedesktop.app`），原作用域 `$APPDATA/dev.homedesktop.app/**` 多拼一层导致拒绝加载；改为 **`$APPDATA/**`**（已设置的 wallpaper.png 2.9MB 现存于数据目录，重启即生效）
3. **图标大小不能调整** → P2 给设置弹层新增区块后内容超高，`.settings` 缺 `max-height/overflow` 导致"图标大小"被挤出窗口底部无法点击；加 **`max-height: 80vh; overflow-y: auto`**
- 验证：cargo check 通过（仅无害的缓存硬链接警告）、svelte-check 0 警告；应用已重启（新二进制）

## 2026-02-13（P2 迭代①–⑤ 完成，待验收）

### P2 功能（今日全部完成）
1. **主题（浅色/深色）**：⚙ 设置 → 🌙深色/☀️浅色；CSS 变量双色板（`[data-theme]`），组件硬编码颜色全部替换为变量（`--bg-input/--bg-hover/--border`）
2. **壁纸图片**：⚙ 设置 → 🖼 选择图片壁纸（tauri-plugin-dialog 选图 → Rust `set_wallpaper` 拷贝到 app 数据目录 → `convertFileSrc` + asset 协议渲染）；`tauri` 开启 `protocol-asset` feature + asset 作用域 `$APPDATA/dev.homedesktop.app/**`
3. **托盘图标 + 开机自启**：`TrayIconBuilder`（左键单击显示/隐藏 + 菜单：显示隐藏/退出）；`tauri-plugin-autostart`（⚙ 设置开关，`autostart:default` 权限）
4. **应用抽屉**：Rust `apps_scan`（注册表 App Paths + 开始菜单 .lnk 用 windows COM `IShellLinkW` 解析，winreg + windows 0.61）；图标单元新增可选 `action`（自带启动动作，`launch_cell` 优先 action 回退插件）；AddMenu 新增"应用"区（首字母彩色头像）+ 搜索；core 新增 `parse_manifest_info`
5. **插件市场 MVP**：Rust `plugins_install`（zip 校验 manifest + 防目录穿越解压到用户 plugins 目录 + 自动发现）；AddMenu "📦 从 zip 安装插件…"（dialog 选 zip → 安装 → 刷新列表）
- 依赖新增：`tauri-plugin-dialog`、`tauri-plugin-autostart`、`zip`、`winreg`、`windows`；`tauri` features: `protocol-asset`、`tray-icon`
- 测试：core **13/13**、前端 **44/44**、svelte-check 0 警告、cargo check 通过
- 应用已重启（新二进制），待用户验收

## 2026-02-13（M5 ✅ 全部里程碑完成）

### M5 — 打包验证（完成）
- **`tauri build`（release，LTO + opt-level s）成功产出**：
  - `target/.../release/bundle/nsis/HomeDesktop_0.1.0_x64-setup.exe` — **1.11 MB**
  - `target/.../release/bundle/msi/HomeDesktop_0.1.0_x64_en-US.msi` — **1.68 MB**
  - `target/.../release/homedesktop.exe` — **3.15 MB**
  - 远超 PRD 15MB 轻量目标；NSIS/WiX 由 tauri-bundler 自动下载（走代理成功）
- **release exe 实测运行正常**（内存 ~26MB，低于 debug）
- CI 工作流（`.github/workflows/build.yml`）win/mac/linux 三平台矩阵已就绪；`scripts/run-pnpm.cjs` PATH 回退保证 CI 可跑
- 说明：bundle identifier `dev.homedesktop.app` 在 macOS 上可能有 `.app` 后缀警告（Windows 无影响），后续如需上架 macOS 可调整

### 项目最终状态（2026-02-13）
- 全部里程碑 M0–M5 完成；产品 = 手机式桌面启动器（图标+小组件同屏混排、文件夹、多页、拖拽排序/跨页、搜索、外观设置、Alt+Space 热键）
- 测试：前端 44/44、Rust core 12/12、svelte-check 0 警告
- 打包体积：安装包 1.1MB / exe 3.15MB / 内存 ~26MB

## 2026-02-13（M4 ✅ / M5 打包进行中）

### M4 验收通过（用户确认 2026-02-13）
- **拖拽排序**（Pointer Events 自实现，Tauri WebView2 原生 DnD 不可靠且触屏不支持）：
  - 鼠标移动 4px 即拖；触屏**长按 350ms 拾取**（`touch-action: pan-y` 保证滚动不冲突）
  - **槽位计算**：支持拖到空行/行尾空白/页面边缘（模拟网格排布 + 指针行列 → 插入位置）
  - **跨页移动**：`moveCellAcrossPages` 按 id 全页查找源单元（边缘翻页拖拽不再弹回）；`moveIconToFolder` 同样跨页
  - 拖后抑制误触点击（suppressClick）
- **全局热键**：`tauri-plugin-global-shortcut`，**Alt+Space** 显示/隐藏窗口（已并入 M4）
- **外观设置**（⚙）：5 个背景预设 + 自定义颜色、图标大小 小/中/大（`--tile-size`，保持整数倍粒度），持久化于 config.json
- 测试：前端 **44/44**（新增跨页移动/跨页入文件夹 4 个）；svelte-check 0 错误 0 警告
- CI 兼容：`scripts/run-pnpm.cjs` 增加 PATH 回退（CI 无 .corepack 也能跑）

### M5 打包（进行中）
- [ ] `tauri build` release 构建中（LTO + opt-level s；NSIS/MSI 安装包）
- [ ] 验证 release exe 运行 + 安装包产物
- [ ] CI 三平台工作流核对

## 2026-02-13（M4 进行中：拖拽排序 / 全局热键 / 外观）

### M4 功能
- **拖拽排序**（`Grid.svelte` 容器级事件委托）：
  - 拖图标/小组件/文件夹到目标位 → **插入指示条**（前/后，按鼠标水平位置）
  - 拖到**文件夹**上 → 虚线高亮 → 松手移入文件夹
  - 拖到**窗口左右边缘** 650ms → 自动翻页（可连续翻）
  - `reorderCellById`（stores，页内重排）+ 持久化；新增 4 个排序单测（前端 40/40）
- **全局热键**：`tauri-plugin-global-shortcut`，**Alt+Space** 显示/隐藏主窗口（类似 PowerToys Run）；capabilities 增加 `global-shortcut:default`
- **外观设置**（⚙ 按钮，`appearance.svelte.ts` + `config.json` 持久化）：
  - 背景：5 个预设（深蓝/暮蓝/暖橙/森林/紫夜）+ 自定义颜色（color picker）
  - 图标大小：小 64 / 中 84 / 大 104（通过 `--tile-size` CSS 变量实时生效，网格保持整数倍）
- 验证：svelte-check 0 错误 0 警告；前端测试 40/40；cargo check 通过
- 应用已重启（新二进制），待用户验收

## 2026-02-13（尺寸粒度需求 / M4 前置）

### 尺寸：1×1 基准整数倍（用户需求）
- **固定基准粒度**：网格改为固定列宽 `repeat(auto-fill, var(--tile-size))` + `grid-auto-rows: var(--tile-size)` + 居中——去掉 `minmax(..., 1fr)` 弹性伸缩，任何尺寸都是 1×1 基准的**严格整数倍**（跨 N 列 = N×基准 + (N-1)×gap）
- **整数倍尺寸选择器**：悬停图标/小组件 → **⇲** → 弹层选择（1×1、2×1、1×2、2×2、3×2、4×2、4×3），仅整数选项
- `setCellSize`（stores，自动钳制为 ≥1 正整数；主网格 + 文件夹内都支持）+ 持久化
- 移除 WidgetTile 残留的 `large`/`1.6` 小数倍样式
- 测试：新增尺寸测试 4 个（前端 36/36）；svelte-check 0 错误 0 警告

## 2026-02-13（需求澄清 v1.1 / M3 ✅）

### 需求变更（PRD v1.1，2026-02-13 用户澄清）
- **无独立"中控模式"**：应用本身就是一张手机式桌面（参考小米桌面），图标 + 小组件**同屏混排**，无模式切换
- 小组件（时钟/天气）从 P1 提为 **P0**，直接渲染在桌面网格中（已实现：WidgetTile 在网格/文件夹内渲染，2x1 占位）
- 代码调整：删除 `Dashboard.svelte` 与 App 中的 mode/全屏逻辑（⛶ 按钮、enterDashboard/exitDashboard、getCurrentWindow 引用）；桌面 = Grid（图标/文件夹/小组件混排）+ 搜索 + 多页 + 添加
- 文档同步：PRD v1.1、milestones（M3 改判 ✅）、architecture（移除 Dashboard 模块）
- 验证：svelte-check 0 错误 0 警告；前端测试通过；core 12/12

## 2026-02-13（M2 ✅ / M3 进行中）

### M3 — 中控模式 + 小组件（进行中）
- **插件模型扩展**：manifest 增加 `widgetComponent`（旧 manifest 兼容解析）；core `PluginInfo` 新增 `widgetComponent` 字段；新增 widget manifest 测试（core 12/12）
- **小组件插件**：`plugins/clock`（🕐 时钟）、`plugins/weather`（🌤️ 天气）；前端 `src/widgets/` 注册表（`widgetComponent` → Svelte 组件 + 默认网格尺寸 2x1）
- **时钟小组件**：实时走时（HH:MM + 秒 + 日期），`$effect` + setInterval
- **天气小组件**：Open-Meteo（免费无 key，支持 CORS，WebView 直接 fetch）：地理编码 → 实时天气（温度/天气码/湿度/风速）；WMO 码→emoji/中文描述；⚙ 配置城市（存 `config.json`，经新 Rust 命令 `config_get/config_set`）
- **中控模式（Dashboard）**：顶部 ⛶ 切换；聚合所有小组件（跨页+文件夹内）大卡片展示；`core:window:allow-set-fullscreen` 权限 + `getCurrentWindow().setFullscreen()` 全屏切换；返回启动器按钮
- **网格渲染**：widget 类型图标 → `WidgetTile`（真实小组件）而非静态 emoji 块（主网格 + 文件夹内均支持）；AddMenu 显示"小组件"标签
- 测试：svelte-check 0 错误 0 警告；前端 32/32；core 12/12
- 待用户验收：添加时钟/天气 → 中控模式 → 全屏 → 重启持久化

## 2026-02-13（M1 ✅ / M2 ✅）

### M2 — 文件夹 / 多页（进行中）
- **布局 schema v2**：网格单元格改为 tagged enum `Cell = Icon | Folder`（`kind` 字段），`Layout` 增加 `version`；**v1→v2 自动迁移**（`migrate_layout`，幂等：旧图标项补 `kind:"icon"`、版本升 2）；用户 M1 已存的布局会自动迁移
- 核心逻辑仍全部在 `homedesktop-core`（新增 `Cell`/`IconItem`、迁移函数；serde 注意点：枚举 `rename_all` 只作用于变体名，结构体变体字段需变体级 `rename_all="camelCase"`）
- 前端：
  - `FolderTile`（文件夹块：emoji/名称/图标数，悬停删除）、`FolderView`（进入文件夹视图：返回/添加/删除内部图标）
  - 图标悬停新增 **📁 移入文件夹**（弹层选择文件夹；无文件夹时提示先创建）
  - AddMenu 新增"新建文件夹"（输入名称回车/按钮创建）
  - 多页：`＋页` 新增页面、翻页 ‹ ›、`−` 删除当前页（至少保留一页）
- **测试**：Rust core **11/11**（新增 v2 往返、v1 迁移、迁移幂等、kind 序列化）；前端 **32/32**（新增文件夹/页面/移入/搜索文件夹）；svelte-check 0 错误
- 应用已重启（新二进制），待用户验收：文件夹创建/展开/移入/多页/重启持久化

## 2026-02-13（M0 Done / M1 进行中）

### 已完成
- 创建开发流程 skill：`.dsh/skills/product-driven-project/SKILL.md`
- 产品文档：`docs/PRD.md`（v1.0）、`docs/tech-selection.md`（v1.0，Tauri 2 + Svelte 5）、`docs/architecture.md`（v1.0）、`docs/milestones.md`（v1.0，M0–M5）
- 脚手架（手工搭建，未用 create-tauri-app）：Svelte 5 + TS + Vite 6 前端 + Tauri 2 Rust 壳 + 2 个示例插件（demo-notepad / demo-web）
- **✅ M0 Done：应用可运行**——`homedesktop.exe`（debug 198MB / release 将显著缩小）启动成功，内存 ~40MB
- **单元测试**：
  - 前端 Vitest **21/21 通过**（`src/core/`：search / stores / pluginLoader / persistence）
  - Rust **homedesktop-core 8/8 通过**（manifest 解析、插件扫描去重、布局往返、动作错误路径）
  - 测试基础设施：`pnpm test`（vitest run）+ `cargo test -p homedesktop-core`；vite.config 增加 `test` 配置；CI 工作流已就绪
- **架构重构：crates/homedesktop-core** —— 纯逻辑（插件 manifest/扫描、布局、动作分发）拆成独立 crate，不依赖 tauri/WebView2，保证可独立单测；src-tauri 变薄封装
- 应用图标：`.toolchain/gen-icons.cjs` 纯 Node 生成（PNG+ICO，2x2 启动器网格样式）→ `src-tauri/icons/`
- CI：`.github/workflows/build.yml`（win/mac/linux 三平台矩阵）
- 工具链脚本：`scripts/run-pnpm.cjs`（tauri before*Command 用，规避 npm zlib 问题）

### 环境问题与解决（重要，本机专属）
- **Node 24 + npm 11 不兼容**（zlib.Zlib 被移除）→ 改用 **corepack pnpm 11.22.0**（`COREPACK_HOME=.corepack/`，store 在 `.pnpm-store/`）；pnpm 11 构建白名单在 `pnpm-workspace.yaml`（`allowBuilds.esbuild=true`）
- **无 MSVC 链接器** → 安装 **w64devkit GCC 16.2**（`.toolchain/wdk/`，ghfast.top 镜像 + bsdtar 解压）+ Rust **stable-x86_64-pc-windows-gnu** 工具链；`.cargo/config.toml` 指定 GNU target + `linker="gcc"`；项目内 rustup override
- **w64devkit 缺 libgcc_eh.a**（SEH 展开库）→ 创建空 `libgcc_eh.a` + 全 profile `panic="abort"`（workspace 根 Cargo.toml）
- **cdylib 在 GNU 下链接失败**（`export ordinal too large`，WebView2 符号）→ `crate-type=["rlib"]`（仅桌面；移动端需时再加回）
- **测试 exe 启动崩溃 0xc0000139**：无 manifest → comctl32 v5 缺 v6 API（SetWindowSubclass 等）；解法 = 纯逻辑拆到 homedesktop-core 独立测试（应用 exe 有 tauri 嵌入 manifest 不受影响）
- 沙箱：TLS（schannel）受限 → 构建类命令需完整权限执行；后续审批策略已改为 never + danger-full-access
- crates 镜像 rsproxy（`.cargo/config.toml`）；Rust 工具链经 rsproxy 安装（USTC 中途挂起弃用）；用户提供备用代理 `10.10.1.2:7890`
- GitHub 直连慢 → ghfast.top 镜像下载工具链

### M1 待办（下一步）
- [ ] 在运行的应用中验证：添加/删除图标、点击启动（notepad / 打开 GitHub）、重启布局恢复
- [ ] 补充"图标动作"人工验收清单（PRD 验收 1/2/4/5）
- [ ] M2：文件夹 / 多页 / 拖拽排序

### 命令备忘
```powershell
# 前端测试
corepack pnpm test
# Rust 核心测试
$env:Path = "$env:USERPROFILE\.cargo\bin;D:\...\.toolchain\wdk\w64devkit\bin;$env:Path"
$env:RUSTUP_TOOLCHAIN = "stable-x86_64-pc-windows-gnu"
cargo test -p homedesktop-core
# 开发运行
corepack pnpm tauri dev
```

### Bug 修复记录
- **插件列表为空（"暂无可用插件"）**：tauri dev 启动的进程 cwd 是 `src-tauri/`，原 `cwd/plugins` 扫描不到项目根 `plugins/`。修复：`plugin_dirs` 改为从 **exe 位置与 cwd 分别向上查找最多 6 层**收集 `<dir>/plugins`（去重、保序），并加 `[homedesktop] plugin dirs:` 诊断输出；已用完整 stderr 验证项目 `plugins/` 在扫描范围内。
