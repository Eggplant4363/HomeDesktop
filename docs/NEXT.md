# 当前状态与续工笔记（v0.12.4，2026-12-13 更新）

> 给新会话/新上下文的交接文档。产品需求见 `PRD.md`，完整历程见 `CHANGELOG.md`，架构见 `architecture.md`。

## 当前状态

- **版本线**：v0.9.0（2026-02-13）→ v0.12.1（2026-09-11）→ v0.12.2（2026-11-05）→ v0.12.3（2026-12-09）→ v0.12.4（2026-12-13）已发布；当前 `main` 即 v0.12.4，
  `package.json` / `tauri.conf.json` / `src-tauri/Cargo.toml` / `Cargo.lock` 的版本号已统一为 `0.12.4`。
- **产品**：手机式桌面启动器（Tauri 2 + Svelte 5）。图标 + 小组件同屏混排、自由坐标拖拽、多页、文件夹、
  全局搜索（含拼音首字母）、整数倍尺寸、外观设置（纯色/渐变/图片壁纸、图标大小、透明效果）、
  **Alt+Space 全局热键**、托盘 + 开机自启、单实例、IME 状态保存/恢复、
  插件机制（zip 安装 + 插件自带 JS 小组件沙箱）、本地/在线插件市场。
- **内置小组件 13 个**：时钟、天气、日历、系统监控、待办、音乐（含歌词面板）、Home Assistant、
  剪贴板历史、番茄钟、纪念日、行情、资讯、网络监控。
- **测试基线**：前端 Vitest **13 个文件 / 115 用例**；Rust core **23 用例**（`cargo test -p homedesktop-core`）；
  svelte-check 0 警告。
- **发布**：`v*` tag 触发 `.github/workflows/build.yml` 构建 + 直接发布 Release（Windows NSIS，draft: false）。

## 快速上手

```powershell
# 仓库内自带工具链目录（本机不需要全局安装）：.toolchain/、.corepack/
$repo = "D:\Document\Project\HomeDesktop\HomeDesktop"
$env:Path = "$env:USERPROFILE\.cargo\bin;$repo\.toolchain\wdk\w64devkit\bin;$env:Path"
$env:COREPACK_HOME = "$repo\.corepack"

# 开发运行（vite 端口 1420，需保持前台/后台运行）
corepack pnpm tauri dev

# 前端检查 / 测试
corepack pnpm check
corepack pnpm test

# Rust 核心测试（加 RUSTUP_TOOLCHAIN）
$env:RUSTUP_TOOLCHAIN = "stable-x86_64-pc-windows-gnu"
cargo test -p homedesktop-core

# 打包
corepack pnpm tauri build
```

> `cargo`/`rustup` 不在默认 PATH 时，必须先把 `$env:USERPROFILE\.cargo\bin` 加进 `Path`（本机实测如此）。
> `scripts/run-pnpm.cjs` 会优先用仓库内 `.corepack`，CI 回退 PATH 中的 pnpm。

## 本机环境要点（都是踩过的坑）

0. **【重大教训】绝不可按名字杀 node 进程！** `Stop-Process -Name node` 会把托管 **DeepSeek Harness 网页界面**
   的进程也杀掉 → 会话直接断（"localhost 拒绝连接"、"电脑好像重启了"都可能是它）。
   处理进程**只按具体 PID**（先 `Get-NetTCPConnection -LocalPort X` 查归属再动）；Harness GUI 端口随会话变化
   （本机曾为 3080，现可能为 3284 等），以当前 GUI URL 为准。
1. **npm 不可用**（Node 24 移除 `zlib.Zlib`，npm 11 的 minizlib 崩溃）→ 一律用 **corepack pnpm**（`COREPACK_HOME` 指向仓库内 `.corepack/`）。
2. **无 MSVC** → Rust **GNU 工具链** + **w64devkit GCC**（`.toolchain/wdk/w64devkit/`）；`.cargo/config.toml`
   已固定 `target = "x86_64-pc-windows-gnu"` + `linker = "gcc"`；项目目录有 rustup override。
3. **w64devkit 缺 libgcc_eh.a** → 已创建空库 + 全 profile `panic = "abort"`（workspace 根 `Cargo.toml`）。
4. **cdylib 在 GNU 下报 export ordinal** → core crate `crate-type = ["rlib"]`（移动端需要时再加回 staticlib/cdylib）。
5. **测试 exe 无法运行**（无 manifest → comctl32 v5 缺 v6 API）→ 纯逻辑在 `crates/homedesktop-core` 独立测试；
   不要跑 `cargo test`（src-tauri 壳）。
6. crates 走 rsproxy 镜像（`.cargo/config.toml`）；GitHub 慢可走 `ghfast.top` 或代理。
7. `beforeDevCommand`/`beforeBuildCommand` 用 `node scripts/run-pnpm.cjs`。
8. **dev 模式**：vite 在 **1420**，`pnpm tauri dev` 需保持运行；应用**开机自启拉起的是安装版**，
   dev server 不在时 WebView 会显示 "localhost 拒绝连接" → 日常用**发布版安装包**。
9. **版本策略**（用户授权自主决定）：小功能/修复 → patch；大的功能变更 → minor；流程固定：
   `release/x.y.z` 分支 → 改版本号（`package.json`、`tauri.conf.json`、`src-tauri/Cargo.toml`、`Cargo.lock`）→ 合并 → 打 tag → CI → 草稿 Release。

## 后续候选方向（未排期）

1. **macOS / Linux 实测**：CI 矩阵仅 Windows；Linux 上 `media`/`ime` 为桩实现（编译期 cfg）。
2. **自动更新**：目前靠手动下载安装包；可选 tauri-plugin-updater + 签名。
3. **云同步 / 多设备**：布局与配置导出（已有备份 zip）→ 远端同步。
4. **插件市场增强**：版本更新检测、评分/下载量、插件签名校验。
5. **插件自带小组件的通信能力**：当前只开放 getSetting/setSetting/notify，可考虑受控的 http 代理。
6. **主题/外观深化**：更细的图标圆角、动画、字体设置。
7. **多语言**：目前中文 UI 硬编码，可引入 i18n。
8. **性能**：大量图标/小组件时虚拟滚动与内存占用（实测 ~26MB 基线）。

## 常见操作

- 改代码后：`corepack pnpm run check` + `corepack pnpm test`；Rust 改 core crate 后 `cargo test -p homedesktop-core`。
- 重启应用：按 PID 杀掉 homedesktop 后重新 `corepack pnpm tauri dev`（Rust 改动 tauri dev 不自动重建 core crate，需重启）。
- 数据目录：`%APPDATA%\dev.homedesktop.app\`（`layout.json` / `config.json` / `plugins/` / `homedesktop.log`）。
- 布局坏了：应用内备份/恢复，或退出后手工替换 `layout.json`（schema v3）。

## 变更记录

| 日期 | 变更 |
|---|---|
| 2026-02-13 | 初版（M0–M5 收工交接） |
| 2026-11-04 | 按 v0.12.1 重写：版本线、13 个小组件、工具链路径改仓库内、候选方向刷新 |
| 2026-12-09 | v0.12.3：移动/缩放逻辑 7 类修复（文件夹拖动弹回、跨页拖拽参考系、宽度钳制、死循环兜底、缩放整格）+ 小组件响应式/定时器修复 + market zip-slip 加固 + clippy 清零 |
| 2026-12-13 | v0.12.4：紧凑模式拖拽锁死修复——超高磁贴（如 1×8 快捷方式图标）不再锁死全盘拖拽，拖拽缩放高度钳制到可视行数 |
