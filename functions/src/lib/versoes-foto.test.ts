import sharp from "sharp";
import {describe, expect, it, vi} from "vitest";

vi.mock("./firebase-admin", () => ({adminStorage: {}}));

import {reduzir} from "./versoes-foto";

describe("reduzir (SPEC 095 PF4)", () => {
  const foto = (width: number, height: number) =>
    sharp({create: {width, height, channels: 3, background: "#ff6b00"}});

  it("foto deitada pela câmera sai em pé, na largura pedida e sem EXIF", async () => {
    const original = await foto(4000, 3000)
      .withExif({IFD0: {Make: "Celular"}, IFD3: {GPSLatitudeRef: "S"}})
      .withMetadata({orientation: 6})
      .jpeg()
      .toBuffer();
    const meta = await sharp(await reduzir(original, 320)).metadata();
    expect([meta.format, meta.width, meta.height]).toEqual(["webp", 320, 427]);
    expect(meta.exif).toBeUndefined();
    expect(meta.orientation).toBeUndefined();
  });

  it("não amplia foto pequena", async () => {
    const meta = await sharp(await reduzir(await foto(200, 100).png().toBuffer(), 960)).metadata();
    expect([meta.width, meta.height]).toEqual([200, 100]);
  });

  it("arquivo que não é imagem falha, e o app segue com a original", async () => {
    await expect(reduzir(Buffer.from("nada"), 320)).rejects.toThrow();
  });
});
