# HomeDesktop 插件开发 API

> 版本：v2.2 ｜ 更新：2026-11-04 ｜ 面向第三方插件开发者
> 对应框架：HomeDesktop v0.12.3（插件清单 schema v2，`sizes`/`settings` 为 v2 新增，`provider`/`widgetFile` 为 v2.1 新增）

## 1. 插件是什么

插件 = **一个目录 + `manifest.json`**。放对位置后，HomeDesktop 启动时会自动发现，插件声明的图标/小组件就能被用户添加到桌面。

**插件目录（扫描顺序，同 id 先到先得）**：

1. 用户数据目录 `plugins/`（Windows: `%APPDATA%\dev.homedesktop.app\plugins\`）——用户安装/市场安装的插件；
2. 应用资源目录 `plugins/`（安装包内 `resources/plugins/`，即随安装包分发的 14 个内置插件，标记 `builtin`，不可卸载）；
3. 开发期兜底：从 `exe` 所在目录与当前工作目录**向上最多 6 层**查找 `<dir>/plugins`（所以 `pnpm tauri dev` 下项目根 `plugins/` 会生效，改完 manifest 重启应用即可）。

## 2. manifest.json 完整字段

```json
{
  "id": "com.example.myplugin",
  "name": "我的插件",
  "version": "1.0.0",
  "type": "icon",
  "emoji": "��",
  "sizes": [{ "w": 1, "h": 1 }],
  "settings": [],
  "widgetComponent": null,
  "actions": []
}
```

| 字段 | 类型 | 必填 | 说明 |
|---|---|---|---|
| `id` | string | ✅ | 全局唯一标识，建议反域名格式 `com.example.xxx`；重复时高优先级目录覆盖 |
| `name` | string | ✅ | 显示名称 |
| `version` | string | ✅ | 语义化版本 |
| `type` | string | ✅ | `"icon"`（图标，点击执行动作）、`"widget"`（小组件）、`"provider"`（容器，见 §5.5） |
| `emoji` | string | 否 | 图标 emoji（未设置时前端显示 ��） |
| `sizes` | Size[] | 否 | **支持的尺寸档**。`Size = { "w": 1, "h": 1 }`，1×1 基准整数倍。**用户切换大小时只能选这里声明的档**；添加时默认取第一档。不声明时：widget 回退框架默认档，icon 固定 1×1 |
| `settings` | Setting[] | 否 | **可配置项声明**，框架提供统一设置菜单（§4） |
| `widgetComponent` | string | widget 必填 | 前端小组件组件名（内置 13 个见 §5.1），或固定值 `"__plugin__"`（插件自带组件，§5.4） |
| `widgetFile` | string | 否 | 插件目录内的 JS 文件（自定义元素定义），配合 `widgetComponent: "__plugin__"` 使用 |
| `widgetElement` | string | 否 | 自定义元素标签名，如 `hd-timer-widget` |
| `actions` | Action[] | icon 建议 | 点击图标执行的动作（见 §3） |
| `plugins` | Manifest[] | provider 必填 | provider 的子插件清单（`id`/`name`/`type`/`domain` 等，见 §5.5） |

> `builtin` 由框架在发现时根据来源目录自动设置（安装包 `resources/plugins/` 下为 `true`），manifest 中无需声明。

## 3. 动作（actions）

```json
"actions": [
  { "kind": "app",     "path": "C:\\Program Files\\App\\app.exe" },
  { "kind": "command", "cmd": "start https://example.com" }
]
```

| kind | 字段 | 行为 |
|---|---|---|
| `app` | `path`（可执行文件/文件/URL 的绝对路径） | 启动应用/文件（由 Rust 直接执行） |
| `command` | `cmd`（命令字符串） | 执行命令（Windows: `cmd /C`） |
| `system_apps` | — | **前端动作**：点击后打开系统已安装应用列表（可搜索、显示真实图标、一键添加）。仅供框架内置插件使用（见下），后端不执行 |

### 内置插件示例：「系统应用」

框架自带一个用插件机制实现的内置插件（manifest 位于 `plugins/system-apps/manifest.json`，随安装包分发在 `resources/plugins/system-apps/`）：

```json
{
  "id": "dev.homedesktop.system-apps",
  "name": "系统应用",
  "version": "1.0.0",
  "type": "icon",
  "emoji": "��",
  "sizes": [{ "w": 1, "h": 1 }],
  "actions": [{ "kind": "system_apps" }]
}
```

把它添加到桌面后，点击即弹出系统应用面板：列出注册表 App Paths + 开始菜单快捷方式扫描出的应用，每项显示**系统真实图标**（懒加载，`app_icon` 命令提取 exe/lnk 图标并缓存）。选中应用后，当前「�� 系统应用」图标会**原位替换**为该应用（标题/启动动作/真实图标一并就位，位置不变）；想要更多应用，就再添加几个「系统应用」图标（每个是一个槽位）。应用列表不再出现在「＋」菜单里，统一走此插件。

> 说明：`system_apps` 动作由前端处理（框架内置），普通插件请勿使用；zip 分发的插件若声明该动作，点击同样会打开系统应用面板。

> 安全提示：插件机制可执行任意命令（`app`/`command` 动作），仅安装可信来源的插件。

## 4. 设置项（settings）——统一设置菜单

声明后，用户在**编辑模式**点击图标/小组件的 **⚙** 即弹出框架渲染的统一设置菜单。

```json
"settings": [
  { "key": "city",    "label": "城市",     "type": "text",   "default": "北京" },
  { "key": "max",     "label": "最大数量",  "type": "number", "default": 10 },
  { "key": "unit",    "label": "单位",      "type": "select",
    "options": [ { "label": "摄氏度 (°C)", "value": "celsius" },
                 { "label": "华氏度 (°F)", "value": "fahrenheit" } ],
    "default": "celsius" },
  { "key": "enabled", "label": "启用",      "type": "toggle", "default": true }
]
```

| 字段 | 说明 |
|---|---|
| `key` | 设置项唯一键（插件内） |
| `label` | 菜单里显示的标签 |
| `type` | `text` / `number` / `select` / `toggle` |
| `options` | 仅 `select`：`[{ label, value }]` |
| `default` | 默认值（未设置时生效） |

**存储约定**：设置值保存于应用配置 `config.json`：
- 插件级默认：`plugin.<插件id>.<settingKey>`；
- 实例级覆盖：`cell.<cellId>.<settingKey>`（读取时实例优先、回退插件级、再回退 manifest 默认值）。

## 5. 小组件（widget）开发

### 5.1 组件注册

`widgetComponent` 映射到前端内置组件注册表（`src/widgets/defs/*.def.ts` 自描述，`src/widgets/index.ts` 收集；目前 13 个内置组件）：

| 组件名 | 默认尺寸 | 组件名 | 默认尺寸 |
|---|---|---|---|
| `clock` | 2×1 | `clipboard` | 3×2 |
| `weather` | 2×1 | `pomodoro` | 2×2 |
| `calendar` | 2×2 | `anniversary` | 2×2 |
| `sysmonitor` | 2×1 | `marketquotes` | 3×2 |
| `todo` | 2×2 | `news` | 4×2 |
| `music` | 3×1 | `netmon` | 2×2 |
| `homeassistant` | 3×2 | | |

- 内置组件由框架维护，第三方插件**不能**注册新组件名；宿主侧新增内置组件 = 新增一个
  `src/widgets/defs/<name>.def.ts`（无需改框架代码），见 `architecture.md` §4；
- 需要在 zip 插件里携带自己的小组件 UI → 用 §5.4 的 `widgetComponent: "__plugin__"` + `widgetFile`；
- 若 `widgetComponent` 引用了一个框架不存在的名字，该小组件不会渲染（安装/扫描时告警）。

### 5.2 数据缓存与定时刷新（框架提供，强烈建议）

网络型小组件**不要**在挂载时直接请求（切换页面会反复加载）。使用框架的小组件运行时（内置组件写法）：

```ts
import {
  registerWidget,      // 声明数据源 + 刷新周期
  refreshWidget,       // 手动后台刷新
  isWidgetStale,       // 缓存是否过期
  widgetCache,         // 响应式缓存（$state）
} from "../core/widgetRuntime.svelte";

// 缓存按"图标实例"隔离：不同实例（不同配置）互不干扰。组件拿到 cellId 后按实例注册：
let { cellId }: { cellId?: string } = $props();
const instanceId = cellId ?? "myplugin";

onMount(() => {
  registerWidget<MyData>({
    id: instanceId,                        // 实例 id（不是插件 id）
    refreshMs: 30 * 60_000,                // 30 分钟后台自动刷新（与页面切换无关）
    fetch: async () => { /* 拉数据并返回 */ },
  });
  if (isWidgetStale(instanceId, 30 * 60_000)) void refreshWidget(instanceId);
});

// 组件里：
const data = $derived(widgetCache[instanceId]?.data as MyData | undefined);
```

> 该 API 面向内置组件源码。插件自带小组件（§5.4）自行在 iframe 内管理数据与刷新，自行管理刷新（manifest 没有刷新字段，框架也不会驱动插件 JS 刷新）。

### 5.3 读取插件设置（按实例独立）

**每个图标/小组件实例有独立的设置**（config key `cell.<cellId>.<key>`）；未设置时回退插件级默认（`plugin.<pluginId>.<key>`，旧共享配置自动兼容）。内置小组件组件通过 `cellId` prop 拿到自己的实例 id：

```ts
import {
  getCellSetting,   // 异步加载（实例优先，回退插件级默认）
  peekCellSetting,  // 模板/派生里同步读（响应式）
  setCellSetting,   // 写入（只影响当前实例）
} from "../core/pluginSettings.svelte";

let { cellId }: { cellId?: string } = $props();
const instanceId = cellId ?? "com.example.myplugin";

// 异步加载（填充缓存）
await getCellSetting(instanceId, "com.example.myplugin", "city", "北京");
// 模板/派生里同步读（响应式）
const city = $derived(peekCellSetting<string>(instanceId, "com.example.myplugin", "city") ?? "北京");
```

### 5.4 插件自带小组件（插件 v2，M16）

插件 zip 可携带**预编译的自定义元素 JS**，框架在沙箱 iframe 里加载并实例化，插件无需修改框架代码。

**manifest 新增字段**：

| 字段 | 类型 | 说明 |
|---|---|---|
| `widgetFile` | string | 插件目录内的 JS 文件（自定义元素定义），如 `widget.js` |
| `widgetElement` | string | 自定义元素标签名，如 `hd-timer-widget` |
| `widgetComponent` | string | 固定写 `"__plugin__"`（表示插件自带组件） |

```json
{
  "id": "com.example.timer",
  "name": "倒计时",
  "type": "widget",
  "widgetComponent": "__plugin__",
  "widgetFile": "widget.js",
  "widgetElement": "hd-timer-widget",
  "sizes": [{ "w": 2, "h": 1 }, { "w": 2, "h": 2 }],
  "settings": [
    { "key": "target", "label": "目标秒数", "type": "number", "default": 60 },
    { "key": "enableNotify", "label": "到点通知", "type": "toggle", "default": true }
  ]
}
```

**widget.js 写法**：定义并注册自定义元素；框架挂载时会创建该元素并设置 `cell-id` 属性（实例 id）。通过全局桥读写实例设置：

```js
(() => {
  class MyWidget extends HTMLElement {
    connectedCallback() { this.render(); }
    async render() {
      const bridge = window.__homedesktopPlugin;
      const cellId = this.getAttribute("cell-id");
      const target = await bridge.getSetting(cellId, "target", 60);
      // ... 渲染（可用 attachShadow 自带样式）
    }
  }
  if (!customElements.get("hd-timer-widget")) {
    customElements.define("hd-timer-widget", MyWidget);
  }
})();
```

**桥 API `window.__homedesktopPlugin`**（宿主注入到 iframe）：

| 方法 | 说明 |
|---|---|
| `getSetting(cellId, key, fallback?)` | 读实例设置（`cell.<cellId>.<key>`，无则回退 fallback） |
| `setSetting(cellId, key, value)` | 写实例设置（立即持久化，返回 Promise） |
| `notify(title, body)` | 发系统通知（Windows 右下角 toast），返回 Promise，成功解析 `true` |

**运行时环境与限制**：

- 插件 JS 运行在 **sandbox iframe**（`sandbox="allow-scripts"`，**无 same-origin**）内：
  无法访问主应用 DOM、localStorage，无法直接 `invoke` 系统命令；脚本由宿主读取后内联进 iframe，不做跨源加载；
- 设置读写与通知都经 `postMessage` 桥转发；iframe 内点击非交互元素（`button`/`input`/`select`/`textarea`/`a`
  或带 `data-hd-noopen` 的元素除外）会转发给宿主 → 打开该小组件的设置菜单，需要独立交互的元素请用 `button` 或加 `data-hd-noopen`；
- 提示：`localStorage` 在沙箱内不可用（透明源），持久化请一律走 `getSetting`/`setSetting`；
- 通知建议到点事件只发一次（用实例标志位防重）。

完整示例：`plugins-dist/demo-timer-1.0.0.zip`（倒计时到点发通知，`enableNotify` 开关可关）。

### 5.5 Provider 插件（容器 + 子插件，如 Home Assistant）

`type: "provider"` 的插件本身不直接出现在「＋」添加菜单，而是把 `plugins[]` 中的子插件展开成独立条目。
典型例子：`plugins/homeassistant/manifest.json`（`dev.homedesktop.homeassistant`）声明了灯光/开关/传感器
三个子插件（`domain`: `light` / `switch` / `sensor`），每个子插件复用内置组件 `homeassistant`。

```json
{
  "id": "dev.homedesktop.homeassistant",
  "name": "Home Assistant",
  "type": "provider",
  "emoji": "��",
  "settings": [
    { "key": "url",   "label": "HA 地址", "type": "text", "default": "http://homeassistant.local:8123" },
    { "key": "token", "label": "长期访问令牌", "type": "text", "default": "" }
  ],
  "plugins": [
    { "id": "dev.homedesktop.ha.light",  "name": "灯光", "type": "widget",
      "domain": "light", "widgetComponent": "homeassistant", "widgetElement": "" },
    { "id": "dev.homedesktop.ha.switch", "name": "开关", "type": "widget",
      "domain": "switch", "widgetComponent": "homeassistant" },
    { "id": "dev.homedesktop.ha.sensor", "name": "传感器", "type": "widget",
      "domain": "sensor", "widgetComponent": "homeassistant" }
  ]
}
```

- 子插件在发现阶段被展平为独立 `PluginInfo`，并带上 `providerId` / `providerName` / `domain`；
- 前端 `AddMenu` 按 provider 分组展示子插件，添加后共享 provider 级设置（如 HA 地址/令牌，存 `plugin.<providerId>.<key>`）；
- 子插件的小组件通常用 `homeassistant` 内置组件 + `domain` 区分实体类型。

## 6. 分发与安装

- **开发调试**：把插件目录放进项目根 `plugins/`，`pnpm tauri dev` 启动即被扫描（重启应用刷新）。
- **打包分发**：把插件目录打成 **zip**（**zip 根目录必须包含 `manifest.json`**；可附带说明/资源文件，会一起解压）→ 用户应用内 **＋ → �� 从 zip 安装插件…** 选择 zip 即可。安装到用户数据目录 `plugins/<id>/`，自动出现在列表中。
  - 示例安装包：`plugins-dist/demo-cmd-2.0.0.zip`（图标类：manifest + 说明.txt，演示 `sizes`/`settings`）、`plugins-dist/demo-timer-1.0.0.zip`（**自带小组件**：manifest + widget.js，演示 `widgetFile`/`widgetElement`）
- **在线市场**：应用「插件管理 → 市场 → 在线市场」从远程仓库拉取安装。仓库结构：
  - `market/index.json`：索引（`base` = zip 下载基础 URL，`plugins[]` = 插件元数据）
  - `market/*.zip`：插件安装包
  - 官方仓库：`github.com/Eggplant4363/HomeDesktopPlugins`；默认经 **jsDelivr CDN** 以固定 commit SHA 访问（`https://cdn.jsdelivr.net/gh/Eggplant4363/HomeDesktopPlugins@<sha>/market/`），可用配置项 `plugin.marketUrl` 覆盖索引地址（zip 下载地址自动跟随索引目录）。
  - **发布插件到市场时注意**：jsDelivr 对 `@main` 有约 12h 缓存，因此索引走固定 SHA——**每次更新 `market/` 后必须把 `market/index.json` 的 `base`、插件市场仓库 README 中的 `base` 与前端 `MarketList.svelte` 的 `DEFAULT_INDEX_URL` 一起改到新 commit SHA**，否则应用读到旧索引/旧 zip。
- 校验规则：manifest 缺少 `id`/`name` 或 JSON 非法 → 安装失败并提示；扫描到非法插件目录只跳过并告警，不影响应用。

## 7. 完整示例

```json
{
  "id": "com.example.todo",
  "name": "待办清单",
  "version": "1.0.0",
  "type": "icon",
  "emoji": "✅",
  "sizes": [{ "w": 1, "h": 1 }],
  "settings": [
    { "key": "listPath", "label": "清单文件", "type": "text", "default": "C:\\todo.txt" }
  ],
  "actions": [
    { "kind": "app", "path": "C:\\Windows\\System32\\notepad.exe" }
  ]
}
```

一个最简 zip 插件只需一个 `manifest.json`；widget 类型要么引用 §5.1 的内置组件名，要么用 §5.4 的 `widgetFile` 自带组件。

## 8. 版本历史

| 版本 | 变更 |
|---|---|
| v1 | 基础：id/name/version/type/emoji/actions/widgetComponent（`entry` 动态脚本方案，已移除） |
| v2 | 新增 `sizes`（声明支持的尺寸档）与 `settings`（统一设置菜单声明） |
| v2.1 | 新增 `widgetFile`/`widgetElement`/`widgetComponent: "__plugin__"`（插件自带小组件，iframe 沙箱 + postMessage 桥）；新增 `provider` 类型与 `plugins[]` 子插件 |
| v2.2 | 2026-11-04 文档重写：补齐 registry 13 个组件、provider 机制、沙箱桥 API、市场固定 SHA 发布流程 |
