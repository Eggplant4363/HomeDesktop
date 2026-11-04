// 内置小组件：marketquotes（新增组件=在本目录加文件，无需改注册表）
import type { WidgetDefinition } from "../types";
import MarketQuotesWidget from "../MarketQuotesWidget.svelte";

const def: WidgetDefinition = {
  component: MarketQuotesWidget,
  defaultSize: { w: 3, h: 2 },
};

export default def;
