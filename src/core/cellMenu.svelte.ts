// 右键菜单装配层：按单元格类型 / 插件类型 / 是否在文件夹内生成菜单项。
// 只做「查上下文 → 组装 items」，具体动作全部转调既有动作模块（layoutActions / folderOps /
// shellActions / widgetRuntime），不在此处直接改布局，保持单一职责。
//
// 菜单分组（group）与 TileActionMenu 的分隔线对应：open / edit / file / move / danger / page

import type { Cell, IconCell, PluginInfo } from "./types";
import {
  currentPage,
  enterEditMode,
  getDisplayPageCount,
  layout,
  plugins,
  ui,
} from "./stores.svelte";
import {
  compactPage,
  deleteCell,
  deleteFolderItem,
  editFolder,
  editIcon,
  findPageCellById,
  launch,
  nextPage,
  openFolderById,
  prevPage,
  toggleMoveTarget,
  toggleSettingsTarget,
} from "./layoutActions.svelte";
import { dissolveFolder, removeIconFromFolder } from "./folderOps.svelte";
import { closeAllOverlays, editor } from "./editorState.svelte";
import { getWidgetDef } from "../widgets";
import { openMenuAt, type TileMenuItem } from "./tileMenu.svelte";
import { copyText, looksLikeFile, openWith, revealPath } from "./shellActions.svelte";
import { refreshWidget } from "./widgetRuntime.svelte";
import { persist } from "./layoutActions.svelte";

function pluginById(id: string): PluginInfo | undefined {
  return plugins.find((p) => p.id === id);
}

function pathOf(cell: IconCell): string | undefined {
  return cell.action?.kind === "app" ? cell.action.path : undefined;
}

/** 插件是否提供了可渲染的设置项（provider 的设置走 HA 菜单分支） */
function hasSettings(plugin: PluginInfo | undefined): boolean {
  return !!plugin && (plugin.settings?.length ?? 0) > 0;
}

function isProvider(plugin: PluginInfo | undefined): boolean {
  return !!plugin && (plugin.pluginType === "provider" || !!plugin.domain);
}

/** 生成单元格的右键菜单项（不打开菜单；便于单测） */
export function buildCellMenu(cell: Cell, inFolderId?: string): TileMenuItem[] {
  const items: TileMenuItem[] = [];
  const push = (
    group: string,
    key: string,
    icon: string,
    label: string,
    run: () => void,
    danger = false,
  ): void => {
    items.push({ key, icon, label, group, danger, run });
  };

  // ---------- 文件夹 ----------
  if (cell.kind === "folder") {
    push("open", "open-folder", "📂", "打开", () => openFolderById(cell.id));
    push("edit", "edit-folder", "✏️", "重命名 / 换图标…", () => editFolder(cell.id));
    push("edit", "size-folder", "⤡", "调整大小…", () => (editor.sizeTarget = cell.id));
    push(
      "move",
      "dissolve-folder",
      "📤",
      "解散文件夹",
      () => {
        dissolveFolder(cell.id);
        persist();
      },
    );
    push("danger", "delete-folder", "🗑", "删除文件夹", () => deleteCell(cell.id), true);
    return items;
  }

  const plugin = pluginById(cell.pluginId);
  const isWidget = plugin?.pluginType === "widget";
  const widgetDef = isWidget ? getWidgetDef(plugin?.widgetComponent) : undefined;
  const path = pathOf(cell);

  // ---------- 文件夹内图标 ----------
  if (inFolderId) {
    if (isWidget) {
      push("open", "refresh", "🔄", "刷新数据", () => void refreshWidget(cell.id));
    } else {
      push("open", "open", "↗", "打开", () => launch(cell.id));
    }
    push("edit", "custom", "✏️", "自定义…", () => editIcon(cell.id));
    if (isProvider(plugin)) {
      push("edit", "entity-settings", "🎛", "实体设置…", () => toggleSettingsTarget(cell.id));
    } else if (hasSettings(plugin)) {
      push("edit", "plugin-settings", "⚙", "插件设置…", () => toggleSettingsTarget(cell.id));
    }
    push(
      "move",
      "to-desktop",
      "🖥",
      "移到桌面",
      () => {
        removeIconFromFolder(inFolderId, cell.id);
        persist();
      },
    );
    push(
      "danger",
      "remove",
      "🗑",
      "删除图标",
      () => deleteFolderItem(inFolderId, cell.id),
      true,
    );
    return items;
  }

  // ---------- 小组件 ----------
  if (isWidget) {
    if (plugin?.widgetComponent !== "__plugin__") {
      push("open", "refresh", "🔄", "刷新数据", () => void refreshWidget(cell.id));
    }
    push("edit", "custom", "✏️", "自定义标题 / 图标…", () => editIcon(cell.id));
    push("edit", "size", "⤡", "调整大小…", () => (editor.sizeTarget = cell.id));
    if (isProvider(plugin)) {
      push("edit", "entity-settings", "🎛", "实体设置…", () => toggleSettingsTarget(cell.id));
    } else if (hasSettings(plugin)) {
      push("edit", "plugin-settings", "⚙", "插件设置…", () => toggleSettingsTarget(cell.id));
    }
    if (widgetDef || plugin?.widgetComponent === "__plugin__") {
      push("move", "to-folder", "📁", "移入文件夹…", () => toggleMoveTarget(cell.id));
    }
    push("danger", "remove-widget", "🗑", "移除小组件", () => deleteCell(cell.id), true);
    return items;
  }

  // ---------- 桌面图标 ----------
  push("open", "open", "↗", "打开", () => launch(cell.id));
  if (path) {
    push("file", "reveal", "📂", "打开所在位置", () => void revealPath(path));
    if (looksLikeFile(path)) {
      push("file", "open-with", "🛠", "打开方式…", () => void openWith(path));
    }
    push("file", "copy-path", "📋", "复制路径", () => void copyText(path));
  }
  push("edit", "custom", "✏️", "自定义…", () => editIcon(cell.id));
  if (isProvider(plugin)) {
    push("edit", "entity-settings", "🎛", "实体设置…", () => toggleSettingsTarget(cell.id));
  } else if (hasSettings(plugin)) {
    push("edit", "plugin-settings", "⚙", "插件设置…", () => toggleSettingsTarget(cell.id));
  }
  push("move", "to-folder", "📁", "移入文件夹…", () => toggleMoveTarget(cell.id));
  push("danger", "delete", "🗑", "从桌面移除", () => deleteCell(cell.id), true);
  return items;
}

/** 桌面空白处右键菜单 */
export function buildDesktopMenu(): TileMenuItem[] {
  const items: TileMenuItem[] = [];
  const total = getDisplayPageCount();
  items.push({
    key: "add",
    group: "open",
    icon: "＋",
    label: "添加图标或小组件…",
    run: () => (editor.showAdd = true),
  });
  if (ui.editMode) {
    items.push({
      key: "compact",
      group: "page",
      icon: "🧹",
      label: "整理图标",
      run: () => compactPage(),
    });
  }
  items.push({
    key: "edit-mode",
    group: "page",
    icon: "✎",
    label: ui.editMode ? "退出编辑模式" : "进入编辑模式",
    run: () => {
      if (ui.editMode) {
        closeAllOverlays();
        ui.editMode = false;
      } else {
        closeAllOverlays();
        enterEditMode();
      }
    },
  });
  items.push({
    key: "appearance",
    group: "page",
    icon: "🎨",
    label: "外观设置…",
    run: () => (editor.showSettings = true),
  });
  if (total > 1) {
    items.push({
      key: "prev-page",
      group: "page",
      icon: "◀",
      label: "上一页",
      run: () => prevPage(),
    });
    items.push({
      key: "next-page",
      group: "page",
      icon: "▶",
      label: "下一页",
      run: () => nextPage(total),
    });
  }
  return items;
}

/** 在鼠标位置打开某个单元格的右键菜单 */
export function openCellMenu(cell: Cell, clientX: number, clientY: number, inFolderId?: string): void {
  openMenuAt(clientX, clientY, buildCellMenu(cell, inFolderId));
}

/** 按 id 找当前页单元格并打开右键菜单（iframe 转发等场景用） */
export function openCellMenuById(cellId: string, clientX: number, clientY: number, inFolderId?: string): void {
  const cell = findPageCellById(cellId);
  if (!cell) return;
  openCellMenu(cell, clientX, clientY, inFolderId);
}

/** 在鼠标位置打开空白区菜单 */
export function openDesktopMenu(clientX: number, clientY: number): void {
  openMenuAt(clientX, clientY, buildDesktopMenu());
}

/** 当前页单元格（编辑模式判定等共用） */
export function currentPageCells(): Cell[] {
  return layout.pages[currentPage.index] ?? [];
}
