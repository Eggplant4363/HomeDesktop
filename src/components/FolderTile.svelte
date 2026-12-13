<script lang="ts">
  import type { FolderCell } from "../core/types";
  import { appearance } from "../core/appearance.svelte";
  import { iconGlyphSize, ICON_TEXT_GAP } from "../core/iconStandard";
  import { createTileResize } from "./tileResize.svelte";
  import { openTileMenu, type TileMenuItem } from "../core/tileMenu.svelte";

  let {
    folder,
    editMode = false,
    onopen,
    onedit,
    ondelete,
    onresize,
    onresizeto,
    onresizeend,
    maxRows,
  }: {
    folder: FolderCell;
    /** 编辑模式：常显编辑/删除按钮，且不可打开 */
    editMode?: boolean;
    onopen?: () => void;
    onedit?: (id: string) => void;
    ondelete?: (id: string) => void;
    /** 设置尺寸（整数倍弹窗） */
    onresize?: (id: string) => void;
    /** 拖拽缩放实时 */
    onresizeto?: (id: string, w: number, h: number) => void;
    /** 拖拽缩放结束 */
    onresizeend?: (id: string) => void;
    /** 拖拽中高度上限（跟随视口可容纳行数；默认不限制） */
    maxRows?: number;
  } = $props();

  const w = $derived(folder.size?.w ?? 1);
  const h = $derived(folder.size?.h ?? 1);
  /** 图标与应用图标同尺寸（iconStandard 统一标准） */
  const iconSize = $derived(iconGlyphSize(appearance.tileSize));

  // ---------- 拖拽缩放（阶段5：共用 createTileResize，整格吸附） ----------
  const resize = createTileResize(
    () => ({ id: folder.id, w, h }),
    {
      onresizeto: (id, nw, nh) => onresizeto?.(id, nw, nh),
      onresizeend: (id) => onresizeend?.(id),
    },
    { step: 1, get maxRows() { return maxRows; } },
  );
  const { startResize, onResizeMove, endResize } = resize;

  /** 「⋯」菜单的全量操作：小磁贴隐藏按钮后，所有动作仍然可达 */
  const tileActions = $derived.by((): TileMenuItem[] => {
    const list: TileMenuItem[] = [];
    if (onedit) list.push({ key: "edit", icon: "📝", label: "重命名 / 换图标", run: () => onedit?.(folder.id) });
    list.push({ key: "delete", icon: "🗑", label: "删除文件夹", danger: true, run: () => ondelete?.(folder.id) });
    return list;
  });
</script>

<div
  class="tile"
  class:editing={editMode}
  data-cell-id={folder.id}
  role="button"
  tabindex="0"
  style="gap: {ICON_TEXT_GAP}px;"
  onclick={onopen}
  onkeydown={(e) => e.key === "Enter" && onopen?.()}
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
      {#if onedit}
        <button
          class="act edit"
          title="重命名 / 换图标"
          onclick={(e) => {
            e.stopPropagation();
            onedit?.(folder.id);
          }}
        >📝</button>
      {/if}
      <button
        class="act del"
        title="删除文件夹"
        onclick={(e) => {
          e.stopPropagation();
          ondelete?.(folder.id);
        }}
      >×</button>
    </div>
  {/if}

  <div class="icon" style="font-size:{iconSize}px;">{folder.emoji}</div>
  <div class="label">{folder.name}</div>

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
    gap: 12px; /* ICON_TEXT_GAP */
    padding: 6px;
    background: var(--bg-elev);
    border: 1px solid color-mix(in srgb, var(--border) 70%, transparent);
    border-radius: var(--radius);
    cursor: pointer;
    transition: transform 0.12s, background 0.15s;
    /* 容器查询基准：操作按钮按磁贴实际宽度分档，小磁贴不再溢出 */
    container-type: inline-size;
  }
  .tile:hover {
    background: var(--bg-hover);
  }
  .tile:focus-visible {
    outline: 2px solid var(--accent);
  }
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
  /* 文件夹图标：与应用图标同尺寸（iconGlyphSize 字号），无底色 */
  .icon {
    line-height: 1;
  }
  /* 与 IconTile 标签完全一致：字号/字重/颜色/对齐，保证字体高度对齐 */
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
    color: #fff;
    font-size: 11px;
    line-height: 1;
    cursor: pointer;
    display: flex;
    align-items: center;
    justify-content: center;
    padding: 0;
    flex-shrink: 0;
  }
  .del {
    background: var(--danger);
  }
  .edit {
    background: var(--accent);
  }
  /* 分档 1（默认，≤60px）：只留「⋯」 */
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
  /* 分档 3（≥100px）：两个按钮全部展开，20px 紧凑尺寸 */
  @container (min-width: 100px) {
    .act:not(.more) {
      display: flex;
    }
    .act.more {
      display: none;
    }
  }
  /* 分档 4（≥120px）：恢复 22px 常规尺寸（2×22+4 = 48 ≤ 120-8） */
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
</style>
