// 系统拖入（Windows 资源管理器 / 桌面拖文件、应用、文件夹到桌面）。
// Tauri 的原生 drag-drop 事件给出物理像素坐标与路径列表，这里把它们
// 转换成桌面图标（builtin.app 槽位），落点优先命中鼠标松开处，占用则退化为首个空位。

import type { IconCell } from "./types";
import { activePageCols, cellRect, rectsOverlap } from "./layout";
import { addCell, addIconToFolder, currentPage, layout, openFolder } from "./stores.svelte";
import { flashAdded, toast } from "./editorState.svelte";
import { persist } from "./layoutActions.svelte";
import { log } from "./logger";
import { deriveDroppedTitle } from "./dropTitle";
import { pointToSlot } from "./gridGeom.svelte";

/** 拖拽悬停状态（供全局遮罩提示） */
export const externalDrop = $state({
  over: false,
  /** 最近一次 over 事件的视口坐标（CSS 像素） */
  x: 0,
  y: 0,
});

export function setExternalDropOver(over: boolean, x = 0, y = 0): void {
  externalDrop.over = over;
  if (over) {
    externalDrop.x = x;
    externalDrop.y = y;
  }
}

/** 单次拖入最多接收的文件数（防止误拖文件夹导致爆量） */
const MAX_PER_DROP = 40;

let dropSeq = 0;

function newIcon(path: string): IconCell {
  dropSeq += 1;
  const { title } = deriveDroppedTitle(path);
  return {
    kind: "icon",
    id: `drop-${Date.now().toString(36)}-${dropSeq}`,
    pluginId: "builtin.app",
    title,
    size: { w: 1, h: 1 },
    action: { kind: "app", path },
    iconPath: path,
  };
}

/** 目标槽位空闲则直接放置（仅当前页），否则返回 false */
function placeIfFree(icon: IconCell, slot: { x: number; y: number }): boolean {
  const arr = layout.pages[currentPage.index];
  if (!arr) return false;
  const rect = { x: slot.x, y: slot.y, w: icon.size.w, h: icon.size.h };
  if (rect.x + rect.w > activePageCols) return false;
  const occupied = arr.some((c) => rectsOverlap(rect, cellRect(c)));
  if (occupied) return false;
  arr.push({ ...icon, x: slot.x, y: slot.y } as IconCell);
  return true;
}

/** 已存在于布局（含文件夹内）的 app 动作路径，用于去重 */
function collectKnownPaths(): Set<string> {
  const known = new Set<string>();
  const add = (icon: IconCell): void => {
    if (icon.action?.kind === "app" && icon.action.path) known.add(icon.action.path.toLowerCase());
  };
  for (const page of layout.pages) {
    for (const cell of page) {
      if (cell.kind === "icon") add(cell);
      else cell.items.forEach(add);
    }
  }
  return known;
}

/**
 * 把系统拖入的路径批量转成桌面图标。
 * @param paths 拖入的绝对路径列表
 * @param at 松开位置（视口坐标，CSS 像素），缺省则放入首个空位
 */
export async function addDroppedPaths(
  paths: string[],
  at?: { x: number; y: number },
): Promise<void> {
  const unique = [...new Set(paths.map((p) => p.trim()).filter(Boolean))];
  if (unique.length === 0) return;

  const known = collectKnownPaths();
  const folderId = openFolder.folderId;
  let slot = at ? pointToSlot(at.x, at.y) : undefined;
  let added = 0;
  let dup = 0;
  let failed = 0;

  for (const path of unique.slice(0, MAX_PER_DROP)) {
    const key = path.toLowerCase();
    if (known.has(key)) {
      dup += 1;
      continue;
    }
    known.add(key);

    const icon = newIcon(path);
    let ok: boolean;
    if (folderId) {
      ok = addIconToFolder(folderId, icon);
    } else if (slot && placeIfFree(icon, slot)) {
      ok = true;
      slot = undefined;
    } else {
      addCell(icon);
      ok = true;
    }

    if (ok) {
      added += 1;
      flashAdded(icon.id);
    } else {
      failed += 1;
    }
  }

  if (added > 0) persist();

  const extra = unique.length > MAX_PER_DROP ? `，另有 ${unique.length - MAX_PER_DROP} 个未处理` : "";
  log.info(
    `拖入系统项: ${added} 个${dup ? `，跳过重复 ${dup} 个` : ""}${failed ? `，失败 ${failed} 个` : ""}${extra}${folderId ? `（放入文件夹 ${folderId}）` : `（落点 ${at ? `${Math.round(at.x)},${Math.round(at.y)}` : "首个空位"}）`}`,
  );

  if (added > 0) {
    toast(
      `${dup ? `已添加 ${added} 个（跳过 ${dup} 个重复项）` : `已添加 ${added} 个图标`}${extra}`,
    );
  } else if (dup > 0) {
    toast(`这些项目已在桌面上（跳过 ${dup} 个重复项）`);
  }
}
