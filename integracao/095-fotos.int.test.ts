import { beforeAll, describe, expect, it } from "vitest";
import { criarPiloto, esperar, PROJETO, type Usuario } from "./ambiente";

/** SPEC 095 PF4 — versões menores das fotos, com o gatilho rodando no emulador. */
const STORAGE = `http://${process.env.FIREBASE_STORAGE_EMULATOR_HOST ?? "127.0.0.1:9209"}`;
const BUCKET = process.env.INTEGRACAO_BUCKET ?? `${PROJETO}.appspot.com`;

// PNG 2×2 válido: o que se testa aqui é o caminho, o token e o ciclo de vida.
const PNG = Buffer.from(
  "iVBORw0KGgoAAAANSUhEUgAAAAIAAAACCAIAAAD91JpzAAAAEElEQVR4nGP4n80ARAwQCgArogWpQCUq5gAAAABJRU5ErkJggg==",
  "base64",
);

const endereco = (caminho: string, token?: string) =>
  `${STORAGE}/v0/b/${BUCKET}/o/${encodeURIComponent(caminho)}${token ? `?alt=media&token=${token}` : ""}`;

const enviar = async (quem: Usuario, caminho: string) => {
  const r = await fetch(`${STORAGE}/v0/b/${BUCKET}/o?name=${encodeURIComponent(caminho)}`, {
    method: "POST",
    headers: {
      Authorization: `Firebase ${quem.token}`,
      "X-Goog-Upload-Protocol": "multipart",
      "Content-Type": "multipart/related; boundary=corte",
    },
    // Mesmo formato do SDK do app: metadados e arquivo no mesmo envio.
    body: Buffer.concat([
      Buffer.from(
        `--corte\r\nContent-Type: application/json; charset=utf-8\r\n\r\n${JSON.stringify({
          name: caminho,
          contentType: "image/png",
        })}\r\n--corte\r\nContent-Type: image/png\r\n\r\n`,
      ),
      PNG,
      Buffer.from("\r\n--corte--"),
    ]),
  });
  const corpo = (await r.json().catch(() => ({}))) as { downloadTokens?: string };
  return { status: r.status, token: corpo.downloadTokens ?? "" };
};

const ate = async (condicao: () => Promise<boolean>) => {
  for (let i = 0; i < 60; i++) {
    if (await condicao()) return true;
    await esperar(500);
  }
  return false;
};

describe("SPEC 095 — versões das fotos", () => {
  let dono: Usuario;
  let outro: Usuario;

  beforeAll(async () => {
    dono = await criarPiloto("Dono Foto");
    outro = await criarPiloto("Outro Foto");
  });

  it("PF4: foto enviada ganha 320 e 960 com o mesmo token; apagar leva as versões", async () => {
    const caminho = `telemetria/${dono.uid}/teste.jpg`;
    const { status, token } = await enviar(dono, caminho);
    expect(status).toBe(200);
    for (const largura of [320, 960]) {
      const url = endereco(`versoes/${largura}/${caminho}`, token);
      expect(await ate(async () => (await fetch(url)).status === 200)).toBe(true);
      expect((await fetch(url)).headers.get("content-type")).toBe("image/webp");
    }
    expect((await fetch(endereco(caminho, token))).status).toBe(200);

    // Quem apaga é o servidor (excluir passeio, post, conta).
    const apagou = await fetch(endereco(caminho), {
      method: "DELETE",
      headers: { Authorization: "Bearer owner" },
    });
    expect(apagou.status).toBe(204);
    for (const largura of [320, 960]) {
      const url = endereco(`versoes/${largura}/${caminho}`, token);
      expect(await ate(async () => (await fetch(url)).status !== 200)).toBe(true);
    }
  });

  it("PF4: avatar vai para a pasta do dono; ninguém grava na dos outros nem nas versões", async () => {
    expect((await enviar(dono, `avatars/${dono.uid}/novo.jpg`)).status).toBe(200);
    expect((await enviar(outro, `avatars/${dono.uid}/intruso.jpg`)).status).toBe(403);
    expect((await enviar(dono, `versoes/320/posts/${dono.uid}/falsa.jpg`)).status).toBe(403);
  });
});
