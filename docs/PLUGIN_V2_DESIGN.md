# M16 设计：插件 v2 —— zip 插件可携带自定义 JS 小组件

> 状态：**已实现**（v0.12.0/v0.12.1 起；原方案稿 2026-02-13，实施完成 2026-09）
> 目标：第三方插件**不修改框架代码**就能提供新类型小组件（倒计时/汇率/监控…）。
> 接口以 `docs/PLUGIN_API.md` 为准；本文件记录设计取舍与原方案→实际实现的差异。

## 1. 背景与约束

- 现状：内置小组件（时钟/天气/日历/系统监控/待办…）是**框架内置** Svelte 组件，`widgetComponent`
  映射到前端注册表 `src/widgets/index.ts`；第三方 zip 插件只能做「图标 + 动作 + 设置」。
- 约束（仍然成立）：
  - webview = 系统 WebView2（Chromium），可执行现代浏览器 JS；
  - **无法在运行时编译 Svelte** → 插件必须携带**预编译的浏览器可执行代码**；
  - 插件目录在 `%APPDATA%\dev.homedesktop.app\plugins\<id>\`，asset 协议 scope 已覆盖 `$APPDATA/**`。

## 2. 实现方案

### 2.1 manifest 扩展（向后兼容）

```json
{
  "id": "com.example.timer",
  "name": "倒计时",
  "version": "1.0.0",
  "type": "widget",
  "emoji": "⏱️",
  "widgetComponent": "__plugin__",
  "widgetFile": "widget.js",
  "widgetElement": "hd-timer-widget",
  "sizes": [{ "w": 2, "h": 1 }, { "w": 2, "h": 2 }],
  "settings": [{ "key": "target", "label": "目标秒数", "type": "number", "default": 60 }]
}
```

- `widgetComponent: "__plugin__"` 表示「插件自带组件」；内置值（clock/weather/…）语义不变；
- `widgetFile` 指向插件目录内的 JS 文件；`widgetElement` 是自定义元素标签名；
- 旧插件（无 `widgetFile`）完全不受影响。

### 2.2 前端加载机制（`WidgetTile` → `PluginWidgetHost`）

实现与最初设想不同：**脚本不在主上下文执行**，而是渲染进隔离 iframe（见 2.3）：

1. `WidgetTile` 发现 `plugin.widgetFile` / `widgetComponent === "__plugin__"` → 挂载 `PluginWidgetHost`；
2. 宿主在主窗口用 `fetch(pluginWidgetUrl(dir, widgetFile))`（asset 协议，同源读取）取脚本内容，
   再交给 `buildPluginIframeSrcdoc` 内联；
3. 脚本内容被内联进 `srcdoc`，放进 `sandbox="allow-scripts"` 的 iframe 执行，由插件自己注册
   `customElements.define(widgetElement, ...)` 并挂载到 `document.body`；
4. 实例销毁（切页/删除）即销毁 iframe，脚本缓存保留；
5. 插件通过宿主注入的桥 `window.__homedesktopPlugin`（iframe 内 shim 经 postMessage 转发）调用：
   `getSetting(cellId, key, fallback)` / `setSetting(cellId, key, value)` / `notify(title, body)`；
   设置键为 `cell.<cellId>.<key>`，由宿主 `config_get` / `config_set` 落盘，`notify` 走 `app_notify`；
6. iframe 内点击非交互元素（`button`/`input`/`select`/`textarea`/`a` 或带 `data-hd-noopen`）会
   转发给宿主 → 打开该小组件设置菜单；
7. `widgetRuntime` 按各组件注册时声明的 `refreshMs` 定时刷新内置组件实例（非 manifest 字段）；插件自带小组件在 iframe 内自行管理刷新。

### 2.3 安全（v2.1 已并入 M16）

- 插件 JS 运行在 `sandbox="allow-scripts"` 的 iframe 中（无 `allow-same-origin`）：
  无法访问主窗口 DOM、localStorage、Tauri 全局 `invoke`；
- 只能通过宿主桥读取/写入本实例设置、发系统通知，不能调用其他 Tauri 命令；
- 插件安装仍提示「仅安装可信插件」（市场当前无签名校验，安装前请确认来源）。

## 3. 明确不做

- ~~iframe 沙箱隔离~~（已实现，见 2.3）
- 插件访问框架内部 store（只暴露设置桥）；
- 样式隔离（自定义元素可用 shadow DOM 自带样式；框架只提供最小容器）；
- 运行时编译 TS/Svelte（必须携带预构建 JS）。

## 4. 验收标准（均已满足，见 `PLUGIN_API.md §5`）

1. zip 安装一个带 `widgetFile` 的插件 → ＋ 菜单可见、可添加 → 渲染出自定义元素；
2. 编辑模式 ⚙ 设置生效：改设置 → 插件经 `getSetting` 读到新值；
3. 切页/重启：脚本只读取一次，实例随挂载重建；
4. 卸载插件 → 桌面该插件图标/元素消失；
5. 旧插件（无 widgetFile）行为不变；
6. 示例插件包（倒计时：源码 `plugins/demo-timer/`，成品 `plugins-dist/demo-timer-1.0.0.zip`）+ 文档更新。

## 5. 实施拆解 → 实际落地

| 步骤 | 落地情况 |
|---|---|
| core：`Manifest`/`PluginInfo` 增加 `widget_file`/`widget_element` + 解析测试 | ✅ `crates/homedesktop-core/src/discovery.rs` |
| 前端 `types.ts` 同步 | ✅ `src/core/types.ts` |
| `pluginWidgetHost.svelte.ts`：脚本读取缓存、iframe 挂载/销毁、设置桥 | ✅ |
| `WidgetTile.svelte`：插件组件分支 | ✅ |
| 示例插件 `plugins/demo-timer/` + 打包 `plugins-dist/demo-timer-1.0.0.zip` | ✅ |
| 文档 + CHANGELOG | ✅ `PLUGIN_API.md §5.4`、CHANGELOG v0.12.x |
| 验证：core 测试 / vitest / svelte-check / dev 实测 | ✅ v0.12.1 基线（vitest 11 文件、cargo 22 用例） |

## 6. 与原方案的差异（复盘）

| 原方案 | 实际实现 | 原因 |
|---|---|---|
| 动态 `<script src=asset://...>` 在主窗口执行 | iframe `srcdoc` + `allow-scripts` 隔离执行 | 主上下文执行等于把第三方代码提升到应用权限，风险不可接受 |
| iframe 沙箱推迟到 v2.1 | 随 M16 一起实现 | 实现成本低，且避免「先上线后收口」 |
| 桥接 `window.__homedesktopPlugin`（主上下文直接调用） | 同名对象在 iframe 内由 shim 注入，内部走 `postMessage` 转发到宿主 | 隔离后主上下文对象对插件不可见，必须走消息 |
| 设置桥 `setSetting` 立即生效 | 同：宿主调用 `config_set` 后回复 Promise，插件自行重渲染 | 与内置设置面板行为统一 |
| manifest `refreshMs` 刷新字段 | 未落地：manifest 无刷新字段，插件 JS 在 iframe 内自管刷新 | 插件 JS 能用 setInterval 自管，框架无需介入 |

## 变更记录

| 日期 | 变更 |
|---|---|
| 2026-02-13 | 方案稿 v0.1（待确认） |
| 2026-11-04 | 按 v0.12.1 实现现状改写：iframe 沙箱、桥接 API、与方案差异复盘 |
