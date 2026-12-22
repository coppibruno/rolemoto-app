import {describe, expect, it} from "vitest";
import {avisoDeLiberacao} from "./organizador-servico";

describe("avisoDeLiberacao (SPEC 091 AP4)", () => {
  it("um item: texto e destino certos", () => {
    expect(avisoDeLiberacao(["fotografo"])).toMatchObject({
      title: "Você já pode publicar álbuns",
      url: "/fotos/publicar",
    });
    expect(avisoDeLiberacao(["criarEvento"])?.url).toBe("/criar-evento");
    expect(avisoDeLiberacao(["criarMotoclube"])?.url).toBe("/motoclubes/novo");
    expect(avisoDeLiberacao(["criarLocal"])?.title).toBe("Seu local já pode entrar no app");
    expect(avisoDeLiberacao(["criarServico"])?.title).toBe("Seu serviço já pode entrar no app");
  });
  it("mais de um: lista curta e a tela Publicar no app", () => {
    const aviso = avisoDeLiberacao(["criarLocal", "fotografo"]);
    expect(aviso?.url).toBe("/perfil/organizador");
    expect(aviso?.body).toContain("local");
    expect(aviso?.body).toContain("fotógrafo");
  });
  it("nada liberado não avisa", () => {
    expect(avisoDeLiberacao([])).toBeNull();
  });
});
