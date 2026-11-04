# HomeDesktop

A lightweight cross-platform (Windows / macOS / Linux) desktop launcher that manages "icons" the way a phone home screen does — apps, folders, and **plugin widgets** mixed on one screen, in full-screen Pad mode with global hotkeys. Ships with 13 built-in widgets, a **local + online plugin market**, zip distribution and plugin-provided JS widgets running in a sandbox.

> Tech stack: **Tauri 2** (Rust) + **Svelte 5** (TypeScript / Vite 6) ｜ Current version **v0.12.1**

![Main UI](docs/screenshot-main.png)

## ✨ Features

- **Phone-style desktop**: icons + widgets mixed on screen, free-position drag & drop, multi-page swipe, folders, global search (`Ctrl+Space`, pinyin initials supported)
- **Drag & drop**: drag to reorder (mouse / long-press on touch), drag into folders, drag to edge to flip pages, cross-page moves
- **Sizing**: integer multiples of the 1×1 base (⇲ button), widgets offer the size grid declared by their plugin
- **Full-screen Pad**: `Alt+Space` global hotkey to show / hide (remappable in Settings); immersive full-screen launch pad
- **Appearance**: light / dark theme, background presets / custom color / local image wallpaper, icon size, grid spacing slider, transparency effects, per-icon emoji / color
- **System tray**: single-click show / hide, quick menu; **launch on boot** toggle
- **System apps panel**: scan registry + Start menu, show real system icons, one click to place them on the desktop
- **Drag & drop to add**: drag files, apps (exe / shortcuts) or folders from Explorer / the desktop straight onto the board; an icon is created where you drop it, using the real system icon (shortcut targets resolved), opened with the default handler on double-click, and de-duplicated by path
- **Plugin system v2**:
  - zip plugin packages (root `manifest.json`); in-app ＋ → install / update / uninstall; built-in plugins cannot be uninstalled
  - **Custom JS widgets**: plugin bundle `widget.js` custom elements run in an **iframe sandbox** (`allow-scripts`, no same-origin), bridged via `window.__homedesktopPlugin` postMessage for settings & capabilities
  - **Plugin notifications**: `bridge.notify(title, body)` → system toast (example: countdown timer)
  - **Local plugin market**: scan a market directory of zip packages, one-click install; **online plugin market**: fetched from GitHub via jsDelivr pinned commit SHA (custom `plugin.marketUrl` supported); unified manage page (installed / market tabs)
  - **Provider system**: one provider can ship multiple sub-plugins (e.g., Home Assistant → 💡 Light / 🔌 Switch / 📊 Sensor) shown as a two-level menu with shared provider-level config
- **Built-in widgets (13)**: clock, weather (multi-city instances), calendar (with lunar dates), system monitor (CPU / memory), todo, music (with lyrics panel), **Home Assistant** (state & control for light / switch / sensor entities), clipboard history, pomodoro, anniversary, market quotes, news, network monitor
- **Home Assistant integration**:
  - Auto-fetch entities in the settings menu, check to add them
  - MDI icon picker (preset grid + custom icon name) and custom display names per entity
  - Large circular status icon: amber (FFC107) when on, gray when off; tap to toggle
- **Data**: local persistence of layout / config (`layout.json` / `config.json`), **export / import backup** (overwrite / merge), single-instance guard, IME state save & restore

## 📖 Documentation

| Document | Contents |
|---|---|
| [docs/PRD.md](docs/PRD.md) | Product requirements (baseline) |
| [docs/tech-selection.md](docs/tech-selection.md) | Technology choices (with implementation notes) |
| [docs/architecture.md](docs/architecture.md) | Architecture (as of v0.12.1) |
| [docs/milestones.md](docs/milestones.md) | Milestones & release line (M0–M18 all done ✅) |
| [docs/PLUGIN_API.md](docs/PLUGIN_API.md) | **Plugin developer API** (manifest schema / widgets / bridge / providers / distribution) |
| [docs/PLUGIN_V2_DESIGN.md](docs/PLUGIN_V2_DESIGN.md) | Plugin v2 design record (incl. implementation deltas) |
| [docs/NEXT.md](docs/NEXT.md) | Current status & handoff notes (environment pitfalls, quick start) |
| [docs/CHANGELOG.md](docs/CHANGELOG.md) | Changelog (long-term memory) |

## 🚀 Development

```bash
# Install dependencies (Node ≥ 20.17; on Node 24 use corepack pnpm)
corepack pnpm install --store-dir .pnpm-store

# Dev run (starts Vite on port 1420 + the Tauri window)
corepack pnpm tauri dev

# Frontend type-check / tests
corepack pnpm check
corepack pnpm test
```

Directory layout:

```
src/            Frontend (Svelte 5)
src/core/       Core: types / state / persistence / plugin loader / widget runtime / settings / search
src/components/ Grid / icon tiles / search / add menu / plugin manager / plugin widget host
src/widgets/    13 built-in widgets (clock / weather / calendar / system monitor / todo / music / HA / …)
src-tauri/      Rust shell (commands / plugin registry / layout persistence / tray / hotkeys / notifications)
src-tauri/resources/plugins/  14 built-in plugins shipped with the installer
crates/         homedesktop-core (pure logic core, unit-testable)
plugins/        Built-in plugin sources & manifests (dev-time scan, includes demo-*)
plugins-dist/   Sample plugin zip packages (local market)
docs/           Product & technical docs
```

## 🔌 Plugin development

Each plugin = a directory + `manifest.json`:

```json
{
  "id": "com.example.myplugin",
  "name": "My Plugin",
  "version": "1.0.0",
  "type": "widget",
  "emoji": "🧩",
  "widgetComponent": "__plugin__",
  "widgetFile": "widget.js",
  "widgetElement": "hd-my-widget",
  "sizes": [{ "w": 2, "h": 1 }],
  "settings": [
    { "key": "target", "label": "Target seconds", "type": "number", "default": 60 },
    { "key": "enableNotify", "label": "Notify on completion", "type": "toggle", "default": true }
  ],
  "actions": []
}
```

- Bridge API available in widget JS: `getSetting(cellId, key, fallback?)` / `setSetting(cellId, key, value)` / **`notify(title, body)`**
- Distribution: zip the directory (root contains `manifest.json`) → in-app ＋ → install from zip; or drop into the local market directory / publish to the online market repo
- Full spec in [docs/PLUGIN_API.md](docs/PLUGIN_API.md); sample packages in `plugins-dist/`

## 📦 Packaging

```bash
corepack pnpm tauri build
```

| Artifact | Size (Windows, first v0.1 build) |
|---|---|
| NSIS installer `HomeDesktop_*-setup.exe` | ~1.1 MB |
| MSI installer | ~1.7 MB |
| Portable `homedesktop.exe` | ~3.2 MB |

- Releases are published on GitHub Releases (built by CI on `v*` tags); for v0.12.1 use the installer attached to the release
- The [.github/workflows/build.yml](.github/workflows/build.yml) configures all three platforms (actual artifacts: Windows)
- Windows release builds statically import `WebView2Loader.dll`; the CI pulls it from NuGet before building; the NSIS hook (`nsis-hooks.nsh`) copies it next to the exe during install

## 📄 License

[MIT](LICENSE) © 2026 Eggplant4363
