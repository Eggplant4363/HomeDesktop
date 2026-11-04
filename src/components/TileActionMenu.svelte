<script lang="ts">
  // 磁贴操作菜单（小磁贴右上角只留「⋯」，其余动作收进这里）。
  // 渲染在 App 根层、position:fixed：不受磁贴 overflow:hidden 与编辑态 wiggle transform 影响。
  import { tileMenu, closeTileMenu } from "../core/tileMenu.svelte";

  let menuEl: HTMLDivElement | undefined = $state();

  function close(): void {
    closeTileMenu();
  }

  function onKey(e: KeyboardEvent): void {
    if (e.key === "Escape") {
      e.preventDefault();
      e.stopPropagation();
      close();
    }
  }

  $effect(() => {
    if (!tileMenu.open) return;
    window.addEventListener("keydown", onKey);
    window.addEventListener("resize", close);
    window.addEventListener("blur", close);
    // 键盘可达：打开后焦点落在第一项（鼠标点击时 Chromium 不会显示 focus-visible 外框）
    queueMicrotask(() => menuEl?.querySelector<HTMLElement>(".mi")?.focus());
    return () => {
      window.removeEventListener("keydown", onKey);
      window.removeEventListener("resize", close);
      window.removeEventListener("blur", close);
    };
  });
</script>

{#if tileMenu.open}
  <!-- 透明遮罩：点击空白关闭，同时拦截磁贴的点击 / 拖拽 -->
  <div
    class="backdrop"
    role="button"
    tabindex="-1"
    aria-label="关闭磁贴操作菜单"
    onpointerdown={close}
  ></div>
  <div
    class="menu"
    class:above={tileMenu.above}
    role="menu"
    tabindex="-1"
    bind:this={menuEl}
    style="left:{tileMenu.x}px; top:{tileMenu.y}px;"
  >
    {#each tileMenu.items as it (it.key)}
      <button
        class="mi"
        class:danger={it.danger}
        role="menuitem"
        onclick={() => {
          // 先关菜单再执行：执行过程可能弹对话框/改写状态
          const run = it.run;
          closeTileMenu();
          run();
        }}
      >
        <span class="ic">{it.icon}</span>
        <span class="tx">{it.label}</span>
      </button>
    {/each}
  </div>
{/if}

<style>
  .backdrop {
    position: fixed;
    inset: 0;
    z-index: 120;
    background: transparent;
  }
  .menu {
    position: fixed;
    z-index: 121;
    width: 176px;
    padding: 5px;
    box-sizing: border-box;
    background: var(--bg-elev);
    border: 1px solid var(--border);
    border-radius: 12px;
    box-shadow: 0 10px 28px rgba(0, 0, 0, 0.28);
    display: flex;
    flex-direction: column;
  }
  .mi {
    display: flex;
    align-items: center;
    gap: 10px;
    width: 100%;
    height: 34px;
    padding: 0 10px;
    box-sizing: border-box;
    border: none;
    border-radius: 8px;
    background: transparent;
    color: var(--fg);
    font-size: 13px;
    cursor: pointer;
    text-align: left;
  }
  .mi:hover,
  .mi:focus-visible {
    background: var(--bg-hover);
    outline: none;
  }
  .mi.danger {
    color: var(--danger);
  }
  .ic {
    width: 16px;
    text-align: center;
    flex-shrink: 0;
  }
  .tx {
    flex: 1;
    overflow: hidden;
    text-overflow: ellipsis;
    white-space: nowrap;
  }
</style>
