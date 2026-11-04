// 网格几何（供系统拖放定位使用）。
// Grid 在度量完成后写入，这里把「视口坐标」换算成「格子坐标」，
// 使系统拖入的文件/应用可以落在鼠标松开的位置附近。

export const gridGeom = $state({
  /** 磁贴边长（px） */
  tile: 84,
  /** 网格间距（px） */
  gap: 16,
  /** 画布内边距（px，Grid 的 PAD） */
  pad: 6,
  /** 当前列数 */
  cols: 6,
  /** 画布左上角（视口坐标） */
  left: 0,
  top: 0,
});

export function setGridGeom(patch: Partial<typeof gridGeom>): void {
  Object.assign(gridGeom, patch);
}

/** 视口坐标 → 最近的格子坐标（按 w×h 尺寸钳制在画布内） */
export function pointToSlot(
  clientX: number,
  clientY: number,
  w = 1,
  h = 1,
): { x: number; y: number } {
  const slot = gridGeom.tile + gridGeom.gap;
  const col = Math.round((clientX - gridGeom.left - gridGeom.pad) / slot);
  const row = Math.round((clientY - gridGeom.top - gridGeom.pad) / slot);
  return {
    x: Math.max(0, Math.min(gridGeom.cols - w, col)),
    y: Math.max(0, row),
  };
}

/** 落点是否在网格区域内（避免拖到分页条/顶栏上也按落点计算） */
export function isInsideGrid(clientX: number, clientY: number): boolean {
  return clientX >= gridGeom.left && clientY >= gridGeom.top;
}

/** 测试/调试用：重置为初始几何 */
export function resetGridGeom(): void {
  setGridGeom({ tile: 84, gap: 16, pad: 6, cols: 6, left: 0, top: 0 });
}

export type GridGeom = typeof gridGeom;
export type GridPoint = { x: number; y: number };
