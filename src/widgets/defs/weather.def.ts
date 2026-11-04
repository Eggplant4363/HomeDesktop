// 内置小组件：weather（新增组件=在本目录加文件，无需改注册表）
import type { WidgetDefinition } from "../types";
import WeatherWidget from "../WeatherWidget.svelte";

const def: WidgetDefinition = {
  component: WeatherWidget,
  defaultSize: { w: 2, h: 1 },
};

export default def;
