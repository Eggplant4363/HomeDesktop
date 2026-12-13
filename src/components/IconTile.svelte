<script lang="ts">
  import AppIcon from "./AppIcon.svelte";
  import FaviconIcon from "./FaviconIcon.svelte";
  import type { IconCell, PluginInfo } from "../core/types";
  import { appearance } from "../core/appearance.svelte";
  import { iconGlyphSize, iconEmojiFontSize, iconRadius } from "../core/iconStandard";
  import { createTileResize } from "./tileResize.svelte";
  import { openTileMenu, type TileMenuItem } from "../core/tileMenu.svelte";

  let {
    item,
    plugin,
    editMode = false,
    onlaunch,
    ondelete,
    onmove,
    onedit,
    onresize,
    onsettings,
    onresizeto,
    onresizeend,
    maxRows,
  }: {
    item: IconCell;
    plugin?: PluginInfo;
    /** 编辑模式：常显缩放/移入/自定义/删除操作 */
    editMode?: boolean;
    onlaunch?: () => void;
    ondelete?: (id: string) => void;
    onmove?: (id: string) => void;
    onedit?: (id: string) => void;
    onresize?: (id: string) => void;
    onsettings?: (id: string) => void;
    /** 拖动右下角手柄自由调整尺寸（整格步进） */
    onresizeto?: (id: string, w: number, h: number) => void;
    /** 松开手柄时回调（用于一次性持久化，避免拖动过程狂写配置） */
    onresizeend?: (id: string) => void;
    /** 拖拽中高度上限（跟随视口可容纳行数；默认不限制） */
    maxRows?: number;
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

  /** 图标尺寸随网格等比缩放（占格子约 50%，给标签留空间） */
  // 图标留出文字空间：icon+文字 完整居中放进格子，上下位置一致
  const iconSize = $derived(iconGlyphSize(appearance.tileSize));
  const iconR = $derived(iconRadius(appearance.tileSize));
  /** emoji/彩色图标的行内样式 */
  const iconStyle = $derived.by(() => {
    const fs = iconEmojiFontSize(appearance.tileSize);
    const parts = [`font-size:${fs}px`];
    if (item.color) {
      parts.push(`background:${item.color}`, `width:${iconSize}px`, `height:${iconSize}px`, `border-radius:${iconR}px`);
    }
    return parts.join(";");
  });

  /** 应用抽屉图标：无插件但有自带动作 → 显示系统真实图标（AppIcon 内回退头像）
   *  带自定义 emoji 的文件/文件夹图标（📄/📁）不在此列，走 emoji 显示 */
  const isAppIcon = $derived(!plugin && !!item.action && !item.emoji);
  /** 显示用的 emoji：自定义 > 插件 emoji > 📦 */
  const displayEmoji = $derived(item.emoji ?? plugin?.emoji ?? "📦");
  /** 网页快捷方式：插件含 url 设置项 → 显示网站 favicon */
  const urlDefault = $derived(plugin?.settings?.find((s) => s.key === "url")?.default);
  const isWebIcon = $derived(urlDefault !== undefined);
  /** 「⋯」菜单的全量操作：小磁贴隐藏按钮后，所有动作仍然可达 */
  const tileActions = $derived.by((): TileMenuItem[] => {
    const list: TileMenuItem[] = [];
    if (onmove) list.push({ key: "move", icon: "📁", label: "移入文件夹", run: () => onmove?.(item.id) });
    if (onedit) list.push({ key: "edit", icon: "📝", label: "自定义（重命名 / 图标 / 颜色）", run: () => onedit?.(item.id) });
    if (onsettings && plugin?.settings?.length) {
      list.push({ key: "settings", icon: "⚙", label: "插件设置", run: () => onsettings?.(item.id) });
    }
    list.push({ key: "delete", icon: "🗑", label: "删除", danger: true, run: () => ondelete?.(item.id) });
    return list;
  });
</script>

<div
  class="tile"
  class:editing={editMode}
  data-cell-id={item.id}
  role="button"
  tabindex="0"
  onclick={onlaunch}
  onkeydown={(e) => e.key === "Enter" && onlaunch?.()}
>
  {#if editMode}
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
      {#if onedit}
        <button
          class="act edit"
          title="自定义（重命名/图标/颜色）"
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
      <button
        class="act del"
        title="删除"
        onclick={(e) => {
          e.stopPropagation();
          ondelete?.(item.id);
        }}
      >×</button>
    </div>
  {/if}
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
  {#if item.iconImage}
    <!-- 自定义图片图标（来自图片） -->
    <img
      class="icon-img"
      src={item.iconImage}
      alt={item.title}
      style="width:{iconSize}px;height:{iconSize}px;border-radius:{iconR}px;"
    />
  {:else if item.iconPath}
    <!-- 借用系统应用图标（M9） -->
    <AppIcon path={item.iconPath} name={item.title} size={iconSize} radius={iconR} />
  {:else if isAppIcon}
    <AppIcon
      path={item.action?.kind === "app" ? item.action.path : ""}
      name={item.title}
      size={iconSize}
      radius={iconR}
    />
  {:else if isWebIcon}
    <!-- 网页快捷方式：显示网站 favicon（兜底链见 FaviconIcon） -->
    <FaviconIcon
      cellId={item.id}
      pluginId={plugin?.id ?? ""}
      fallbackUrl={String(urlDefault ?? "")}
      fallbackEmoji={displayEmoji}
    />
  {:else}
    <div
      class="icon"
      class:colored={!!item.color}
      style={iconStyle}
    >{displayEmoji}</div>
  {/if}
  {#if item.showLabel !== false}
    <div class="label">{item.title}</div>
  {/if}
</div>

<style>
  .tile {
    position: relative;
    height: 100%;
    box-sizing: border-box;
    display: flex;
    flex-direction: column;
    align-items: center;
    justify-content: center;
    gap: 12px;
    background: var(--bg-elev);
    border: 1px solid color-mix(in srgb, var(--border) 70%, transparent);
    border-radius: var(--radius);
    cursor: pointer;
    transition: transform 0.12s, background 0.15s;
    /* 容器查询基准：右上角操作按钮按磁贴实际宽度分档，小磁贴不再溢出 */
    container-type: inline-size;
  }
  .tile:hover {
    background: var(--bg-hover);
  }
  .tile:focus-visible {
    outline: 2px solid var(--accent);
  }
  /* 编辑模式抖动（苹果风格） */
  .tile.editing {
    animation: wiggle 0.28s ease-in-out infinite;
  }
  @keyframes wiggle {
    0%,
    100% {
      transform: rotate(-1.3deg);
    }
    50% {
      transform: rotate(1.3deg);
    }
  }
  .icon {
    line-height: 1;
  }
  .icon-img {
    object-fit: cover;
    flex-shrink: 0;
  }
  .icon.colored {
    border-radius: 14px;
    display: flex;
    align-items: center;
    justify-content: center;
    color: #fff;
  }
  .label {
    font-size: 13px;
    font-weight: 500;
    color: var(--fg);
    text-align: center;
    max-width: 92%;
    overflow: hidden;
    text-overflow: ellipsis;
    white-space: nowrap;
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
    right: 4px;
    display: flex;
    gap: 2px;
    z-index: 2;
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
  /* 分档 1（默认，≤60px）：只留「⋯」，全部操作走弹出菜单（按钮数 = 4×20+3×2 = 86 > 60） */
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
  /* 分档 2（61–99px）：删除常驻（2×20+2 = 42 ≤ 61-4） */
  @container (min-width: 61px) {
    .act.del {
      display: flex;
    }
  }
  /* 分档 3（100–119px）：按钮全部展开，20px 紧凑尺寸（4×20+3×2 = 86 ≤ 100-4） */
  @container (min-width: 100px) {
    .act:not(.more) {
      display: flex;
    }
    .act.more {
      display: none;
    }
  }
  /* 分档 4（≥120px）：恢复 22px 常规尺寸与间距（4×22+3×4 = 100 ≤ 120-8） */
  @container (min-width: 120px) {
    .actions {
      top: 6px;
      right: 8px;
      gap: 4px;
    }
    .act {
      width: 22px;
      height: 22px;
      font-size: 12px;
    }
  }
</style>
