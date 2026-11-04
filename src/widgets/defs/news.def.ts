// 内置小组件：news（新增组件=在本目录加文件，无需改注册表）
import type { WidgetDefinition } from "../types";
import NewsWidget from "../NewsWidget.svelte";

const def: WidgetDefinition = {
  component: NewsWidget,
  defaultSize: { w: 4, h: 2 },
};

export default def;
