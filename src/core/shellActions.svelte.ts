// 系统文件动作（右键菜单用）：打开所在位置、打开方式、复制路径。
// 只做 invoke 封装 + 失败提示，具体路径来自单元格的 action.path。

import { invoke } from "@tauri-apps/api/core";
import { log } from "./logger";
import { toast } from "./editorState.svelte";

/** 在资源管理器中定位文件/文件夹（explorer /select；文件夹直接打开） */
export async function revealPath(path: string): Promise<void> {
  try {
    await invoke("reveal_path", { path });
  } catch (e) {
    toast("无法打开所在位置");
    log.error(`打开所在位置失败: ${path} -> ${e}`);
  }
}

/** 打开「打开方式」对话框（Windows 的 OpenAs_RunDLL） */
export async function openWith(path: string): Promise<void> {
  try {
    await invoke("open_with", { path });
  } catch (e) {
    toast("无法打开「打开方式」");
    log.error(`打开方式失败: ${path} -> ${e}`);
  }
}

/** 复制一段文本到系统剪贴板（复用剪贴板模块的命令） */
export async function copyText(text: string): Promise<void> {
  try {
    await invoke("clip_paste", { text });
    toast("已复制到剪贴板");
  } catch (e) {
    toast("复制失败");
    log.error(`复制失败: ${e}`);
  }
}

/** 是否为文件（用于决定是否显示「打开方式」；目录不显示） */
export function looksLikeFile(path: string): boolean {
  return /\.[^\\/.]{1,8}$/.test(path);
}
