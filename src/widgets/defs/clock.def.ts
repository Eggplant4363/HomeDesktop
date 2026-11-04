// 内置小组件：clock（新增组件=在本目录加文件，无需改注册表）
import type { WidgetDefinition } from "../types";
import ClockWidget from "../ClockWidget.svelte";

const def: WidgetDefinition = {
  component: ClockWidget,
  defaultSize: { w: 2, h: 1 },
};

export default def;
