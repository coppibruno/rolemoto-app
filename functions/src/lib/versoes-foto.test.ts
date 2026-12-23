import sharp from "sharp";
import {describe, expect, it, vi} from "vitest";

vi.mock("./firebase-admin", () => ({adminStorage: {}}));

import {ehHeic, reduzir} from "./versoes-foto";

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

describe("ehHeic", () => {
  const cabecalho = (marca: string) =>
    Buffer.concat([Buffer.from([0, 0, 0, 24]), Buffer.from(`ftyp${marca}`), Buffer.alloc(8)]);

  it("reconhece a foto de iPhone pelo conteúdo, não pelo nome", () => {
    expect(ehHeic(cabecalho("heic"))).toBe(true);
    expect(ehHeic(cabecalho("mif1"))).toBe(true);
  });

  it("JPEG, vídeo MP4 e arquivo vazio não são HEIC", async () => {
    const jpeg = await sharp({create: {width: 8, height: 8, channels: 3, background: "#000"}})
      .jpeg().toBuffer();
    expect(ehHeic(jpeg)).toBe(false);
    expect(ehHeic(cabecalho("isom"))).toBe(false);
    expect(ehHeic(Buffer.alloc(0))).toBe(false);
  });

  it("HEIC corrompido falha sem derrubar o servidor", async () => {
    await expect(reduzir(cabecalho("heic"), 320)).rejects.toThrow();
  });
});
