// 内置小组件：calendar（新增组件=在本目录加文件，无需改注册表）
import type { WidgetDefinition } from "../types";
import CalendarWidget from "../CalendarWidget.svelte";

const def: WidgetDefinition = {
  component: CalendarWidget,
  defaultSize: { w: 2, h: 2 },
};

export default def;
