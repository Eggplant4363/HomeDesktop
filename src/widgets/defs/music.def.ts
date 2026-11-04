// 内置小组件：music（新增组件=在本目录加文件，无需改注册表）
import type { WidgetDefinition } from "../types";
import MusicWidget from "../MusicWidget.svelte";

const def: WidgetDefinition = {
  component: MusicWidget,
  defaultSize: { w: 3, h: 1 },
};

export default def;
