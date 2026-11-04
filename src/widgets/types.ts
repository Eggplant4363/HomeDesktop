import type { Component } from "svelte";

/**
 * 内置小组件定义：每个组件在 defs/<name>.def.ts 里自描述，
 * 注册键 = 文件名去掉 .def.ts（与 manifest.widgetComponent 对应）。
 * 新增一个内置组件 = 新增一个 def 文件，不需要改任何框架代码。
 */
export interface WidgetDefinition {
  /** Svelte 组件（宿主目前只传 cellId 一个 prop） */
  component: Component;
  /** 默认网格尺寸 */
  defaultSize: { w: number; h: number };
  /** 编辑模式是否显示「自定义名称/图标」按钮（需要实例级语义的组件声明） */
  editable?: boolean;
}
