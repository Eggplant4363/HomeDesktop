// 内置小组件：homeassistant（新增组件=在本目录加文件，无需改注册表）
import type { WidgetDefinition } from "../types";
import HaWidget from "../HaWidget.svelte";

const def: WidgetDefinition = {
  component: HaWidget,
  defaultSize: { w: 3, h: 2 },
  editable: true,
};

export default def;
