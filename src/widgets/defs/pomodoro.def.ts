// 内置小组件：pomodoro（新增组件=在本目录加文件，无需改注册表）
import type { WidgetDefinition } from "../types";
import PomodoroWidget from "../PomodoroWidget.svelte";

const def: WidgetDefinition = {
  component: PomodoroWidget,
  defaultSize: { w: 2, h: 2 },
};

export default def;
