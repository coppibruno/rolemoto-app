import { describe, expect, it, vi } from "vitest";
import { canvasParaBlob } from "./canvas-para-blob";

const canvas = (dataUrl: string) => {
  const toDataURL = vi.fn(() => dataUrl);
  return { toDataURL, elemento: { toDataURL } as unknown as HTMLCanvasElement };
};

describe("canvasParaBlob", () => {
  it("mantém os bytes, inclusive acima de 127, e o tipo", async () => {
    const bytes = new Uint8Array([0xff, 0xd8, 0x00, 0x7f, 0x80, 0xfe]);
    const c = canvas(`data:image/jpeg;base64,${btoa(String.fromCharCode(...bytes))}`);
    const blob = await canvasParaBlob(c.elemento, "image/jpeg", 0.84);
    expect(blob?.type).toBe("image/jpeg");
    expect(new Uint8Array(await blob!.arrayBuffer())).toEqual(bytes);
    expect(c.toDataURL).toHaveBeenCalledWith("image/jpeg", 0.84);
  });

  it("devolve null quando o aparelho não consegue gravar", async () => {
    expect(await canvasParaBlob(canvas("data:,").elemento, "image/png")).toBeNull();
  });
});
