// 拖入路径 → 图标标题 的测试
import { describe, expect, it } from "vitest";
import { deriveDroppedTitle } from "./dropTitle";

describe("deriveDroppedTitle", () => {
  it("exe 去掉扩展名", () => {
    expect(deriveDroppedTitle("D:\\Software\\Quark\\QuarkCloudDrive.exe")).toEqual({
      title: "QuarkCloudDrive",
      isApp: true,
    });
  });

  it("快捷方式去掉 .lnk", () => {
    expect(deriveDroppedTitle("C:\\Users\\orris\\Desktop\\微信.lnk")).toEqual({
      title: "微信",
      isApp: true,
    });
  });

  it("普通文件保留完整文件名", () => {
    expect(deriveDroppedTitle("D:\\docs\\周报 2026-11.docx")).toEqual({
      title: "周报 2026-11.docx",
      isApp: false,
    });
  });

  it("文件夹保留名称（末尾反斜杠忽略）", () => {
    expect(deriveDroppedTitle("D:\\Project\\HomeDesktop\\")).toEqual({
      title: "HomeDesktop",
      isApp: false,
    });
  });

  it("多段扩展名只按最后一段判断（foo.bar.exe → foo.bar）", () => {
    expect(deriveDroppedTitle("C:\\a\\foo.bar.exe")).toEqual({ title: "foo.bar", isApp: true });
  });

  it("无扩展名按名称处理", () => {
    expect(deriveDroppedTitle("C:\\Windows\\System32\\drivers\\etc\\hosts")).toEqual({
      title: "hosts",
      isApp: false,
    });
  });

  it("以点开头的隐藏文件不当成扩展名", () => {
    expect(deriveDroppedTitle("C:\\p\\.gitignore")).toEqual({ title: ".gitignore", isApp: false });
  });
});
