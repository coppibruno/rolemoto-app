import { describe, expect, it } from "vitest";
import { caminhoVersao, temVersoes } from "../../functions/src/lib/versoes-foto-caminhos";
import { versaoFoto } from "./versao-foto";

const url = (caminho: string) =>
  `https://firebasestorage.googleapis.com/v0/b/app/o/${encodeURIComponent(caminho)}?alt=media&token=abc`;

describe("versaoFoto", () => {
  it("troca só o caminho e mantém o token", () => {
    expect(versaoFoto(url("roles/capas/u1/x.jpg"), "mini")).toBe(url("versoes/320/roles/capas/u1/x.jpg"));
    expect(versaoFoto(url("posts/u1/x.jpg"), "media")).toBe(url("versoes/960/posts/u1/x.jpg"));
  });

  it("app e servidor usam o mesmo endereço e as mesmas pastas", () => {
    for (const caminho of [
      "avatars/u1.jpg",
      "avatars/u1/x.jpg",
      "roles/capas/u/x.jpg",
      "eventos/capas/u/x.jpg",
      "locais/fachadas/u/x.jpg",
      "avaliacoes/local/l/u/x.jpg",
      "stories/perfil/u/x.jpg",
      "telemetria/u/x.jpg",
      "motoclubes/u/x.jpg",
      "posts/u/x.jpg",
      "marketplace/anuncios/u/x.jpg",
      "marketplace/conversas/c/u/x.jpg",
      "relampagos/r/foto.jpg",
      "versoes/320/posts/u/x.jpg",
    ]) {
      const esperado = temVersoes(caminho) ? url(caminhoVersao(caminho, 320)) : null;
      expect(versaoFoto(url(caminho), "mini")).toBe(esperado);
    }
  });

  it("foto de fora, prévia local e original ficam como estão", () => {
    expect(versaoFoto("https://lh3.googleusercontent.com/a/x=s96-c", "mini")).toBeNull();
    expect(versaoFoto("blob:https://x/1", "mini")).toBeNull();
    expect(versaoFoto("/icons/icon-192.png", "mini")).toBeNull();
    expect(versaoFoto("", "mini")).toBeNull();
    expect(versaoFoto(url("posts/u1/x.jpg"), "original")).toBeNull();
  });
});
