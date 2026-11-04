// 磁贴右上角「⋯」操作菜单的视图状态。
// 为什么单独出来并渲染在根层：磁贴自身 overflow:hidden（小组件）且编辑态带 wiggle
// transform，菜单若留在磁贴内部会被裁剪 / 错位。这里只保存「打开哪个菜单、什么位置」，
// 具体动作由各磁贴组件在打开时传入，保持 UI 状态与业务动作解耦。
//
// 分档策略（与三个磁贴组件里的 @container 规则一一对应）：
//   ≤60px    只显示「⋯」，点开弹出全量操作
//   61–99px  「⋯」+ 删除
//   100–119px 全部按钮（20px）
//   ≥120px   全部按钮（22/24px）

/** 菜单项：动作由磁贴组件提供，菜单只负责展示与派发 */
export interface TileMenuItem {
  key: string;
  /** 前置图标（emoji） */
  icon: string;
  label: string;
  /** 危险操作（删除）用红色强调 */
  danger?: boolean;
  /** 分组名：相邻两项 group 不同时渲染分隔线（右键菜单用） */
  group?: string;
  run: () => void;
}

/** 与 TileActionMenu.svelte 样式保持一致：菜单宽 204，单项高 34，内边距 5，边框 1，分隔线 11 */
const MENU_WIDTH = 204;
const ITEM_HEIGHT = 34;
const SEP_HEIGHT = 11;
const CHROME = 12;
const EDGE = 8;
const GAP = 6;

/** 估算菜单高度（含分组分隔线） */
function menuHeight(items: TileMenuItem[]): number {
  let h = CHROME;
  let prev: string | undefined;
  for (const it of items) {
    if (it.group !== undefined && prev !== undefined && it.group !== prev) h += SEP_HEIGHT;
    h += ITEM_HEIGHT;
    prev = it.group;
  }
  return h;
}

export const tileMenu = $state({
  open: false,
  x: 0,
  y: 0,
  /** true = 向上翻转（锚点下方空间不足） */
  above: false,
  items: [] as TileMenuItem[],
});

/** 以磁贴「⋯」按钮的 rect 为锚点打开菜单：右对齐、视口钳制、上下翻转 */
export function openTileMenu(anchor: DOMRect, items: TileMenuItem[]): void {
  if (items.length === 0) return;
  const height = menuHeight(items);
  const x = Math.min(Math.max(EDGE, anchor.right - MENU_WIDTH), document.documentElement.clientWidth - MENU_WIDTH - EDGE);
  let y = anchor.bottom + GAP;
  let above = false;
  if (y + height > document.documentElement.clientHeight - EDGE) {
    y = anchor.top - GAP - height;
    above = true;
  }
  if (y < EDGE) y = EDGE;
  tileMenu.open = true;
  tileMenu.x = x;
  tileMenu.y = y;
  tileMenu.above = above;
  tileMenu.items = items;
}

/** 以鼠标坐标（右键）为锚点打开菜单：左上角对齐光标、视口钳制、空间不足时上/左翻转 */
export function openMenuAt(clientX: number, clientY: number, items: TileMenuItem[]): void {
  if (items.length === 0) return;
  const height = menuHeight(items);
  let x = clientX + 2;
  if (x + MENU_WIDTH > document.documentElement.clientWidth - EDGE) x = clientX - MENU_WIDTH - 2;
  x = Math.min(Math.max(EDGE, x), document.documentElement.clientWidth - MENU_WIDTH - EDGE);

  let y = clientY + 2;
  let above = false;
  if (y + height > document.documentElement.clientHeight - EDGE) {
    y = clientY - height - 2;
    above = true;
  }
  if (y < EDGE) y = EDGE;
  tileMenu.open = true;
  tileMenu.x = x;
  tileMenu.y = y;
  tileMenu.above = above;
  tileMenu.items = items;
}

export function closeTileMenu(): void {
  if (!tileMenu.open) return;
  tileMenu.open = false;
  tileMenu.items = [];
}
