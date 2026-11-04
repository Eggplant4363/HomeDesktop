// 内置小组件：todo（新增组件=在本目录加文件，无需改注册表）
import type { WidgetDefinition } from "../types";
import TodoWidget from "../TodoWidget.svelte";

const def: WidgetDefinition = {
  component: TodoWidget,
  defaultSize: { w: 2, h: 2 },
};

export default def;
