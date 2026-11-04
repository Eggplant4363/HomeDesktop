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
  run: () => void;
}

/** 与 TileActionMenu.svelte 样式保持一致：菜单宽 176，单项高 34，内边距 5，边框 1 */
const MENU_WIDTH = 176;
const ITEM_HEIGHT = 34;
const CHROME = 12;
const EDGE = 8;
const GAP = 6;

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
  const height = items.length * ITEM_HEIGHT + CHROME;
  const x = Math.min(Math.max(EDGE, anchor.right - MENU_WIDTH), window.innerWidth - MENU_WIDTH - EDGE);
  let y = anchor.bottom + GAP;
  let above = false;
  if (y + height > window.innerHeight - EDGE) {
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

export function closeTileMenu(): void {
  if (!tileMenu.open) return;
  tileMenu.open = false;
  tileMenu.items = [];
}
