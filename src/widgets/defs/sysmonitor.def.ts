// 内置小组件：sysmonitor（新增组件=在本目录加文件，无需改注册表）
import type { WidgetDefinition } from "../types";
import SysMonitorWidget from "../SysMonitorWidget.svelte";

const def: WidgetDefinition = {
  component: SysMonitorWidget,
  defaultSize: { w: 2, h: 1 },
};

export default def;
