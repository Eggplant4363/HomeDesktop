// 网格几何测试（gridGeom.svelte.ts）：系统拖放落点换算
import { beforeEach, describe, expect, it } from "vitest";
import {
  gridGeom,
  isInsideGrid,
  pointToSlot,
  resetGridGeom,
  setGridGeom,
} from "./gridGeom.svelte";

// 默认几何：tile=84, gap=16, pad=6, cols=6, left=0, top=0 → 每格步进 100px
const SLOT = 100;
const PAD = 6;

describe("pointToSlot", () => {
  beforeEach(() => {
    resetGridGeom();
  });

  it("把视口坐标换算成格子坐标（格内偏移取最近的格子）", () => {
    expect(pointToSlot(PAD + SLOT * 3, PAD + SLOT * 2)).toEqual({ x: 3, y: 2 });
    // 格内偏移超过半格 → 归入下一格
    expect(pointToSlot(PAD + SLOT * 3 + 60, PAD + SLOT * 2 + 60)).toEqual({ x: 4, y: 3 });
  });

  it("坐标位于画布左上角之前时钳制到 0", () => {
    expect(pointToSlot(-500, -500)).toEqual({ x: 0, y: 0 });
  });

  it("右侧越界时按尺寸钳制到 cols - w", () => {
    const far = PAD + SLOT * 30;
    expect(pointToSlot(far, far)).toEqual({ x: 5, y: 30 });
    expect(pointToSlot(far, far, 2, 1)).toEqual({ x: 4, y: 30 });
  });

  it("跟随几何变化（tile/gap/cols/left/top）", () => {
    setGridGeom({ tile: 40, gap: 10, cols: 10, left: 100, top: 50, pad: 0 });
    // 步进 50px：left=100, top=50
    expect(pointToSlot(100 + 50 * 7 + 5, 50 + 50 * 4 + 5)).toEqual({ x: 7, y: 4 });
    expect(gridGeom.cols).toBe(10);
  });
});

describe("isInsideGrid", () => {
  beforeEach(() => {
    resetGridGeom();
  });

  it("只在画布左上角之后才算落在网格内", () => {
    expect(isInsideGrid(0, 0)).toBe(true);
    expect(isInsideGrid(10, 10)).toBe(true);
    expect(isInsideGrid(-1, 10)).toBe(false);
    expect(isInsideGrid(10, -1)).toBe(false);
  });

  it("跟随画布位置变化", () => {
    setGridGeom({ left: 200, top: 120 });
    expect(isInsideGrid(100, 100)).toBe(false);
    expect(isInsideGrid(260, 140)).toBe(true);
  });
});

describe("resetGridGeom", () => {
  it("恢复到初始几何", () => {
    setGridGeom({ tile: 40, gap: 4, cols: 12, left: 33, top: 44, pad: 2 });
    resetGridGeom();
    expect(gridGeom).toEqual({ tile: 84, gap: 16, pad: 6, cols: 6, left: 0, top: 0 });
  });
});
