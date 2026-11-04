// 内置小组件注册表：组件在 defs/*.def.ts 中自描述，这里只做收集。
import type { WidgetDefinition } from "./types";

export type { WidgetDefinition };
/** 兼容旧命名 */
export type WidgetDef = WidgetDefinition;

const modules = import.meta.glob<{ default: WidgetDefinition }>("./defs/*.def.ts", {
  eager: true,
});

function keyOf(file: string): string {
  return file.slice(file.lastIndexOf("/") + 1).replace(/\.def\.ts$/, "");
}

/** 注册键（manifest.widgetComponent）→ 组件定义 */
export const widgetRegistry: Record<string, WidgetDefinition> = Object.fromEntries(
  Object.entries(modules).map(([file, mod]) => [keyOf(file), mod.default]),
);

export function getWidgetDef(component: string | undefined): WidgetDefinition | undefined {
  return component ? widgetRegistry[component] : undefined;
}
