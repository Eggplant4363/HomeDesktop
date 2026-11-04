// 内置小组件：netmon（新增组件=在本目录加文件，无需改注册表）
import type { WidgetDefinition } from "../types";
import NetMonitorWidget from "../NetMonitorWidget.svelte";

const def: WidgetDefinition = {
  component: NetMonitorWidget,
  defaultSize: { w: 2, h: 2 },
};

export default def;
