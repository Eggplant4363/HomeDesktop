// 内置小组件：clipboard（新增组件=在本目录加文件，无需改注册表）
import type { WidgetDefinition } from "../types";
import ClipboardWidget from "../ClipboardWidget.svelte";

const def: WidgetDefinition = {
  component: ClipboardWidget,
  defaultSize: { w: 3, h: 2 },
};

export default def;
