# 技术选型 — HomeDesktop

> 版本：v1.1 ｜ 更新：2026-11-04 ｜ 状态：已确认（Tauri 2），实施情况见文末
> 文档按 skill `product-driven-project` 的 P2 阶段产出；原始版 v1.0 写于 2026-02-13（计划态），
> v1.1 按 v0.12.1 的实现补注，**Tauri 2 / Svelte 5 的核心决策未变**。

## 1. 硬约束（来自 PRD NFR）

| # | 约束 | 说明 |
|---|---|---|
| C1 | 跨平台 | Windows 10+ / macOS 12+ / Linux x64，一套代码 |
| C2 | 轻量 | 安装包 ≤ 15MB，常驻内存 ≤ 200MB |
| C3 | 启动快 | 冷启动到可交互 ≤ 2s |
| C4 | 插件化 | 插件可独立添加图标/小组件，不侵入核心 |
| C5 | 生态可用 | 桌面能力：窗口管理、托盘、全局快捷键、本地存储 |

## 2. 候选技术栈决策矩阵

评分 1-5（5 最优）：

| 候选 | C1 跨平台 | C2 轻量 | C3 启动快 | C4 插件化 | C5 生态 | 总分 | 安装成本 |
|---|---|---|---|---|---|---|---|
| **Tauri 2**（Rust + 系统 WebView） | 5 | 5 | 5 | 5 | 4 | **24** | 需装 Rust（一次性） |
| Electron（Node + Chromium） | 5 | 1 | 2 | 4 | 5 | 17 | 低（Node 已有） |
| Neutralinojs（Node + 系统 WebView） | 4 | 5 | 5 | 3 | 3 | 20 | 低（Node 已有） |
| Qt / PySide6（C++/Python） | 4 | 3 | 3 | 3 | 4 | 17 | 中（Python 包） |

## 3. 结论：Tauri 2 ✅（已落地）

**理由**：
1. **C2/C3 最优**：使用系统 WebView（Windows WebView2 / macOS WKWebView / Linux WebKitGTK），二进制仅 5-10MB，启动远快于打包 Chromium 的 Electron。
2. **C4 插件化最匹配**：Tauri 官方插件体系（`tauri-plugin-*`）+ Rust 侧可自由扩展 command，配合前端插件清单注册机制，正好支撑"插件式图标/小组件"产品形态。
3. **C5 桌面能力完整**：窗口、托盘、全局快捷键（`tauri-plugin-global-shortcut`）等均有官方/成熟方案。
4. 用户已确认接受 Rust 工具链安装成本。

**实施结果**：NSIS 安装包约 1.5MB 量级、常驻内存 ~26MB（release 实测），远优于 C2 上限。

**环境约束记录（历史，2026-02-13）**：
- Node v24.14.0、corepack 0.34.6（可启用 pnpm）；WebView2 运行时 ✅
- Rust 未安装 → 通过 rustup（USTC 镜像）安装
- 无代理；沙箱环境 TLS 受限需完整权限执行安装

> 注：本机后续发现 **npm 不可用**（Node 24 移除 `zlib.Zlib`，npm 11 的 minizlib 崩溃）→ 统一改用
> `corepack pnpm`；**无 MSVC** → 使用 GNU 工具链 + w64devkit（详见 `docs/NEXT.md`「本机环境要点」）。

## 4. 前端技术栈 ✅（按此实现）

| 组件 | 选择 | 理由 |
|---|---|---|
| 构建工具 | Vite 6 | 快、Tauri 官方模板默认 |
| 框架 | **Svelte 5**（+ TypeScript） | 轻量（无虚拟 DOM）、编译期优化、适合网格/小组件高频渲染场景 |
| 状态管理 | Svelte 5 runes（`$state`/`$derived`）+ 本地 JSON 持久化 | 不引入重型状态库；持久化由 Rust 直接读写 JSON |
| 样式 | 原生 CSS + CSS 变量（主题） | 避免 UI 框架体积 |
| 其它 | `@mdi/js`（图标）、`pinyin-pro`（搜索拼音）、`@tauri-apps/api` | 均为按需引入 |

## 5. 后端（Rust）关键依赖（实际使用）

| crate / 插件 | 用途 |
|---|---|
| `tauri 2.x`（features: `protocol-asset`, `tray-icon`） | 应用壳 |
| `tauri-plugin-global-shortcut` | 全局热键（Pad 开关 / 搜索） |
| `tauri-plugin-dialog` | 文件选择（备份、壁纸） |
| `tauri-plugin-autostart` | 开机自启 |
| `tauri-plugin-notification` | 系统通知（插件通知、提示） |
| `serde` / `serde_json` | 插件清单、配置、布局 |
| `zip 2` | 插件 zip 安装、备份导出/导入 |
| `ureq 2`（socks-proxy/json） | 同步 HTTP（天气/资讯/行情/HA/图标抓取/在线市场） |
| `copypasta 0.10` | 剪贴板读写（剪贴板小组件） |
| `sysinfo 0.30` | CPU/内存指标（系统监控、网络监控） |
| `windows 0.61` / `winreg`（仅 Windows） | IME、键盘、任务栏/勿扰排除、自启 |
| `homedesktop-core`（本仓库 `crates/`） | 纯逻辑：schema/迁移/插件发现/持久化/动作/图标 |

**与初版选型的差异**：
- 未使用 `tauri-plugin-store`：配置/布局由 Rust 直接读写 `layout.json` / `config.json`，少一个依赖、便于迁移与备份；
- 未使用 `tauri-plugin-shell`：图标动作（启动应用/执行命令）由 Rust 直接执行，避免把 shell 权限暴露给前端；
- 新增 `ureq`/`zip`/`copypasta`/`sysinfo`/`windows` 等，用于联网小组件、插件安装、剪贴板、系统指标与 Windows 集成。

## 6. 备选回退

若后续发现 Svelte 生态某处不满足（如拖拽库），可平替为 React + 相应拖拽库（体积代价 ~50KB gzip，仍满足 ≤15MB 包）；框架更换仅影响前端层，不影响 Rust 壳与插件机制设计。

## 变更记录

| 日期 | 变更 |
|---|---|
| 2026-02-13 | v1.0 初版 |
| 2026-11-04 | v1.1 按实现补注：环境约束更新（npm 不可用/无 MSVC）、依赖表改为实际使用、补记与初版差异 |
