# HomeDesktop

跨平台（Windows / macOS / Linux）轻量级桌面启动器：像手机桌面一样管理"图标"——应用、文件夹、**插件小组件**同屏混排，全屏 Pad 模式 + 全局热键一键唤出，内置 13 个小组件，支持 **本地 + 在线插件市场**、zip 分发与插件自带 JS 小组件（沙箱运行）。

> 技术栈：**Tauri 2**（Rust）+ **Svelte 5**（TypeScript / Vite 6）｜ 当前版本 **v0.12.2**

![主界面](docs/screenshot-main.png)

## ✨ 功能

- **手机式桌面**：图标 + 小组件同屏混排、自由坐标拖拽、多页滑动、文件夹、全局搜索（`Ctrl+Space`，支持拼音首字母）
- **拖拽交互**：拖拽排序（鼠标 / 触屏长按）、拖入文件夹、拖到边缘翻页、跨页移动
- **尺寸**：1×1 基准的整数倍（⇲ 调整），小组件按插件声明提供多档尺寸
- **全屏 Pad**：`Alt+Space` 全局热键显示 / 隐藏，一键进入沉浸式全屏启动台（快捷键可在设置中修改）
- **外观**：深 / 浅主题、背景预设 / 自定义颜色 / 本地图片壁纸、图标大小、透明效果、可换图标 emoji / 颜色
- **系统托盘**：单击显示 / 隐藏，菜单快捷操作；**开机自启**开关
- **系统应用面板**：扫描注册表 + 开始菜单，显示系统真实图标，点击原位替换为应用
- **拖入即添加**：从资源管理器 / 桌面直接把文件、应用（exe / 快捷方式）、文件夹拖进窗口，松开即在落点生成图标（取系统真实图标，快捷方式自动取目标图标；双击按系统默认方式打开；同一路径不重复添加）
- **插件系统 v2**：
  - zip 插件包（根目录 `manifest.json`），应用内 ＋ → 安装 / 更新 / 卸载；内置插件不可卸载
  - **自定义 JS 小组件**：插件自带 `widget.js` 自定义元素，运行在 **iframe 沙箱**（`allow-scripts`，无同源权限），经 `window.__homedesktopPlugin` postMessage 桥访问设置与能力
  - **插件通知能力**：`bridge.notify(title, body)` → 系统右下角 toast（示例：倒计时到点通知，可关）
  - **provider 插件**：容器插件下挂子插件（如 Home Assistant 的灯光 / 开关 / 传感器）
  - **本地插件市场**：扫描 `plugins-dist/` 的 zip 包一键安装；**在线插件市场**：从 GitHub 仓库经 jsDelivr 固定 SHA 拉取（支持自定义 `plugin.marketUrl`）；**统一插件管理页**（已安装 / 市场双页签）
- **内置小组件（13 个）**：时钟、天气（多城市实例）、日历、系统监控、待办、音乐（含歌词面板）、Home Assistant、剪贴板历史、番茄钟、纪念日、行情、资讯、网络监控
- **数据**：布局 / 配置本地持久化（`layout.json` / `config.json`），**导出 / 导入备份**（覆盖 / 合并），进程单实例、IME 状态保存恢复

## 📖 文档

| 文档 | 内容 |
|---|---|
| [docs/PRD.md](docs/PRD.md) | 产品需求（需求基线） |
| [docs/tech-selection.md](docs/tech-selection.md) | 技术选型（含实施补注） |
| [docs/architecture.md](docs/architecture.md) | 架构设计（v0.12.2 现状） |
| [docs/milestones.md](docs/milestones.md) | 里程碑与版本线（M0–M18 全部完成 ✅） |
| [docs/PLUGIN_API.md](docs/PLUGIN_API.md) | **插件开发者 API**（manifest schema / 小组件 / 桥 / provider / 分发） |
| [docs/PLUGIN_V2_DESIGN.md](docs/PLUGIN_V2_DESIGN.md) | 插件 v2 设计记录（含与实现差异复盘） |
| [docs/NEXT.md](docs/NEXT.md) | 当前状态与续工笔记（环境坑、快速上手） |
| [docs/CHANGELOG.md](docs/CHANGELOG.md) | 变更日志（长期记忆） |

## 🚀 开发

```bash
# 依赖安装（Node ≥ 20.17；本机 Node 24 请用 corepack pnpm）
corepack pnpm install --store-dir .pnpm-store

# 开发运行（自动启动 Vite + Tauri 窗口；vite 端口 1420）
corepack pnpm tauri dev

# 前端检查 / 测试
corepack pnpm check
corepack pnpm test
```

目录结构：

```
src/            前端（Svelte 5）
src/core/       核心：类型 / 状态 / 持久化 / 插件加载器 / 小组件运行时 / 设置 / 搜索
src/components/ 网格 / 图标块 / 搜索 / 添加菜单 / 插件管理 / 插件小组件宿主
src/widgets/    13 个内置小组件（时钟 / 天气 / 日历 / 系统监控 / 待办 / 音乐 / HA / …）
src-tauri/      Rust 壳（命令 / 插件注册表 / 布局持久化 / 托盘 / 热键 / 通知）
src-tauri/resources/plugins/  随安装包分发的 14 个内置插件
crates/         homedesktop-core（纯逻辑核心，可单测）
plugins/        内置插件源码与清单（开发期扫描，含 demo-*）
plugins-dist/   示例插件 zip 安装包（本地市场）
docs/           产品与技术文档
```

## 🔌 插件开发

每个插件 = 一个目录 + `manifest.json`：

```json
{
  "id": "com.example.myplugin",
  "name": "我的插件",
  "version": "1.0.0",
  "type": "widget",
  "emoji": "🧩",
  "widgetComponent": "__plugin__",
  "widgetFile": "widget.js",
  "widgetElement": "hd-my-widget",
  "sizes": [{ "w": 2, "h": 1 }],
  "settings": [
    { "key": "target", "label": "目标秒数", "type": "number", "default": 60 },
    { "key": "enableNotify", "label": "到点通知", "type": "toggle", "default": true }
  ],
  "actions": []
}
```

- 小组件 JS 内可用桥 API：`getSetting(cellId, key, fallback?)` / `setSetting(cellId, key, value)` / **`notify(title, body)`**
- 分发：目录打成 zip（根目录含 `manifest.json`）→ 应用内 ＋ → 从 zip 安装；或放入本地市场目录 / 在线市场仓库
- 完整规范见 [docs/PLUGIN_API.md](docs/PLUGIN_API.md)，示例包在 `plugins-dist/`

## 📦 打包

```bash
corepack pnpm tauri build
```

| 产物 | 大小（v0.1 首次实测参考） |
|---|---|
| NSIS 安装包 `HomeDesktop_*-setup.exe` | ~1.1 MB |
| MSI 安装包 | ~1.7 MB |
| 绿色版 `homedesktop.exe` | ~3.2 MB |

- 发布版见 GitHub Releases（`v*` tag 由 CI 构建）；当前版本 v0.12.2 安装包以 Releases 为准
- 三平台（Windows / macOS / Linux）由 [.github/workflows/build.yml](.github/workflows/build.yml) 配置（实际产出为 Windows）
- Windows 发布版静态导入 `WebView2Loader.dll`，CI 构建前自动从 NuGet 拉取；NSIS 钩子（`nsis-hooks.nsh`）安装时复制到 exe 同目录

## 📄 License

[MIT](LICENSE) © 2026 Eggplant4363
