// 内置小组件：anniversary（新增组件=在本目录加文件，无需改注册表）
import type { WidgetDefinition } from "../types";
import AnniversaryWidget from "../AnniversaryWidget.svelte";

const def: WidgetDefinition = {
  component: AnniversaryWidget,
  defaultSize: { w: 2, h: 2 },
};

export default def;
