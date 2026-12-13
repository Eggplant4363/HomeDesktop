<script lang="ts">
  import type { IconCell } from "../core/types";
  import { plugins } from "../core/stores.svelte";
  import { getWidgetDef } from "../widgets";
  import PluginWidgetHost from "./PluginWidgetHost.svelte";
  import { createTileResize } from "./tileResize.svelte";
  import { openTileMenu, type TileMenuItem } from "../core/tileMenu.svelte";

  let {
    item,
    editMode = false,
    ondelete,
    onmove,
    onresize,
    onedit,
    onsettings,
    onresizeto,
    onresizeend,
    maxRows,
    oncontextmenu,
  }: {
    item: IconCell;
    /** 编辑模式：常显缩放/移入/删除操作 */
    editMode?: boolean;
    ondelete?: (id: string) => void;
    onmove?: (id: string) => void;
    onresize?: (id: string) => void;
    onedit?: (id: string) => void;
    onsettings?: (id: string) => void;
    /** 拖动右下角手柄自由调整尺寸（整格步进） */
    onresizeto?: (id: string, w: number, h: number) => void;
    /** 松开手柄时回调（一次性持久化） */
    onresizeend?: (id: string) => void;
    /** 拖拽中高度上限（跟随视口可容纳行数；默认不限制） */
    maxRows?: number;
    /** 插件 iframe 内右键 → 宿主弹菜单 */
    oncontextmenu?: (id: string, x: number, y: number) => void;
  } = $props();

  // ---------- 拖拽缩放手柄（阶段5：共用 createTileResize） ----------
  const resize = createTileResize(
    () => ({ id: item.id, w: item.size?.w ?? 1, h: item.size?.h ?? 1 }),
    {
      onresizeto: (id, w, h) => onresizeto?.(id, w, h),
      onresizeend: (id) => onresizeend?.(id),
    },
    { step: 1, get maxRows() { return maxRows; } },
  );
  const { startResize, onResizeMove, endResize } = resize;

  const plugin = $derived(plugins.find((p) => p.id === item.pluginId));
  const def = $derived(getWidgetDef(plugin?.widgetComponent));
  /** 「⋯」菜单的全量操作：小磁贴隐藏按钮后，所有动作仍然可达 */
  const tileActions = $derived.by((): TileMenuItem[] => {
    const list: TileMenuItem[] = [];
    if (onmove) list.push({ key: "move", icon: "📁", label: "移入文件夹", run: () => onmove?.(item.id) });
    if (onedit && def?.editable) {
      list.push({ key: "edit", icon: "📝", label: "自定义（名称 / 图标 / 颜色）", run: () => onedit?.(item.id) });
    }
    if (onsettings && plugin?.settings?.length) {
      list.push({ key: "settings", icon: "⚙", label: "插件设置", run: () => onsettings?.(item.id) });
    }
    if (ondelete) list.push({ key: "delete", icon: "🗑", label: "删除", danger: true, run: () => ondelete?.(item.id) });
    return list;
  });
</script>

<div
  class="widget-tile"
  class:editing={editMode}
  data-cell-id={item.id}
>
  {#if editMode && onresizeto}
    <div
      class="resize-handle"
      role="button"
      tabindex="-1"
      title="拖动调整大小"
      onpointerdown={startResize}
      onpointermove={onResizeMove}
      onpointerup={endResize}
      onpointercancel={endResize}
    >⤡</div>
  {/if}
  {#if editMode && (ondelete || onresize || onsettings || onmove || onedit)}
    <div class="actions">
      <!-- 小磁贴只留「⋯」：点开弹出全量操作，避免按钮条越出磁贴压到邻格 -->
      <button
        class="act more"
        title="更多操作"
        aria-haspopup="menu"
        onclick={(e) => {
          e.stopPropagation();
          openTileMenu((e.currentTarget as HTMLElement).getBoundingClientRect(), tileActions);
        }}
      >⋯</button>
      {#if onmove}
        <button
          class="act move"
          title="移入文件夹"
          onclick={(e) => {
            e.stopPropagation();
            onmove?.(item.id);
          }}
        >📁</button>
      {/if}
      {#if onedit && def?.editable}
        <button
          class="act edit"
          title="自定义（名称/图标/颜色）"
          onclick={(e) => {
            e.stopPropagation();
            onedit?.(item.id);
          }}
        >📝</button>
      {/if}
      {#if onsettings && plugin?.settings?.length}
        <button
          class="act settings"
          title="插件设置"
          onclick={(e) => {
            e.stopPropagation();
            onsettings?.(item.id);
          }}
        >⚙</button>
      {/if}
      {#if ondelete}
        <button
          class="act del"
          title="删除"
          onclick={(e) => {
            e.stopPropagation();
            ondelete?.(item.id);
          }}
        >×</button>
      {/if}
    </div>
  {/if}
  {#if def}
    {@const C = def.component}
    <!-- cellId：小组件实例 id，用于按实例读取独立设置 -->
    <C cellId={item.id} />
  {:else if plugin?.widgetFile}
    <!-- 插件自带小组件（M16）：sandbox iframe 加载插件 JS -->
    <PluginWidgetHost
      plugin={plugin}
      cellId={item.id}
      onopensettings={() => onsettings?.(item.id)}
      oncontextmenu={(x, y) => oncontextmenu?.(item.id, x, y)}
    />
  {:else}
    <div class="unknown">
      <div>{plugin?.emoji ?? "🧩"}</div>
      <div class="unknown-name">{plugin?.name ?? "未知小组件"}</div>
    </div>
  {/if}
</div>

<style>
  .widget-tile {
    position: relative;
    height: 100%;
    min-height: var(--tile-size);
    background: var(--bg-elev);
    border-radius: var(--radius);
    overflow: hidden;
    padding: 10px 12px;
    /* 容器查询基准：操作按钮按磁贴实际宽度分档，小磁贴不再溢出 */
    container-type: inline-size;
  }
  .widget-tile.editing {
    animation: wiggle 0.28s ease-in-out infinite;
  }
  @keyframes wiggle {
    0%,
    100% {
      transform: rotate(-0.8deg);
    }
    50% {
      transform: rotate(0.8deg);
    }
  }
  .resize-handle {
    position: absolute;
    right: 0;
    bottom: 0;
    width: 18px;
    height: 18px;
    display: flex;
    align-items: center;
    justify-content: center;
    font-size: 11px;
    color: var(--fg-dim);
    cursor: nwse-resize;
    user-select: none;
    touch-action: none;
    z-index: 3;
  }
  .resize-handle:hover {
    color: var(--accent);
  }
  .actions {
    position: absolute;
    top: 4px;
    right: 6px;
    display: flex;
    gap: 2px;
    z-index: 6;
  }
  .act {
    width: 20px;
    height: 20px;
    border: none;
    border-radius: 50%;
    font-size: 11px;
    line-height: 1;
    cursor: pointer;
    color: #fff;
    display: flex;
    align-items: center;
    justify-content: center;
    padding: 0;
    flex-shrink: 0;
  }
  .act.move {
    background: var(--accent);
  }
  .act.edit {
    background: var(--fg-dim);
  }
  .act.settings {
    background: var(--fg-dim);
  }
  .act.del {
    background: var(--danger);
  }
  /* 分档 1（默认，≤60px）：只留「⋯」，全部操作走弹出菜单（4×20+3×2 = 86 > 60） */
  .act:not(.more) {
    display: none;
  }
  .act.more {
    display: flex;
    background: var(--fg-dim);
    font-size: 13px;
  }
  .act.more:hover {
    background: var(--accent);
  }
  /* 分档 2（61–99px）：删除常驻（2×20+2 = 42 ≤ 61-6） */
  @container (min-width: 61px) {
    .act.del {
      display: flex;
    }
  }
  /* 分档 3（100–119px）：按钮全部展开，20px 紧凑尺寸（4×20+3×2 = 86 ≤ 100-6） */
  @container (min-width: 100px) {
    .act:not(.more) {
      display: flex;
    }
    .act.more {
      display: none;
    }
  }
  /* 分档 4（≥120px）：恢复 24px 常规尺寸与间距（4×24+3×4 = 108 ≤ 120-10） */
  @container (min-width: 120px) {
    .actions {
      top: 8px;
      right: 10px;
      gap: 4px;
    }
    .act {
      width: 24px;
      height: 24px;
      font-size: 13px;
    }
  }
  .unknown {
    height: 100%;
    display: flex;
    flex-direction: column;
    align-items: center;
    justify-content: center;
    gap: 6px;
    color: var(--fg-dim);
    font-size: 28px;
  }
  .unknown-name {
    font-size: 12px;
  }
</style>
