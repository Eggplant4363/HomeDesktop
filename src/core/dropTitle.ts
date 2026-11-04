// 从系统拖入的路径推导桌面图标标题。
// 应用类条目（exe/lnk/bat/...）去掉扩展名；普通文件/文件夹保留完整名称。
// 纯函数，便于单元测试。

const APP_EXTS = new Set([
  "exe",
  "lnk",
  "bat",
  "cmd",
  "com",
  "msi",
  "appref-ms",
  "url",
]);

export function deriveDroppedTitle(path: string): { title: string; isApp: boolean } {
  const trimmed = path.trim().replace(/[\\/]+$/, "");
  const name = trimmed.split(/[\\/]/).pop() ?? trimmed;
  if (!name) return { title: path, isApp: false };

  const dot = name.lastIndexOf(".");
  if (dot <= 0 || dot === name.length - 1) return { title: name, isApp: false };

  const ext = name.slice(dot + 1).toLowerCase();
  if (!APP_EXTS.has(ext)) return { title: name, isApp: false };

  return { title: name.slice(0, dot), isApp: true };
}
