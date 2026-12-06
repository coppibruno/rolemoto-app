import { describe, expect, it } from "vitest";
import {
  linkImpressoEvento,
  montarTextosImagemEvento,
  type DadosImagemEvento,
} from "./imagem-share-evento";

const base: DadosImagemEvento = {
  id: "abc123",
  titulo: "Encontro de Sábado",
  tipoLabel: "Moto Point",
  fotoCapaUrl: "",
  dataHoraAbertura: "2026-12-12T17:00:00.000Z",
  dataHoraEncerramento: null,
  localNome: "Posto Graal",
  localEndereco: "BR-101, km 30 — Joinville, SC",
  acesso: "gratis",
  cancelada: false,
};

const agora = Date.parse("2026-12-06T12:00:00.000Z");

describe("montarTextosImagemEvento", () => {
  it("monta selos, título em caixa alta, local e link público", () => {
    const t = montarTextosImagemEvento(base, agora);
    expect(t.chips.map((c) => c.texto)).toEqual([
      "MOTO POINT",
      "FALTAM 6 DIAS",
      "ENTRADA GRÁTIS",
    ]);
    expect(t.titulo).toBe("ENCONTRO DE SÁBADO");
    expect(t.onde).toBe("Posto Graal");
    expect(t.endereco).toBe("BR-101, km 30 — Joinville, SC");
    expect(t.link).toBe("rolemoto.com.br/e/abc123");
  });

  it("evento cancelado e com ingresso", () => {
    const t = montarTextosImagemEvento(
      { ...base, cancelada: true, acesso: "ingresso", localNome: "" },
      agora,
    );
    expect(t.chips.map((c) => c.texto)).toEqual([
      "MOTO POINT",
      "CANCELADO",
      "COM INGRESSO",
    ]);
    expect(t.onde).toBe(base.localEndereco);
    expect(t.endereco).toBeNull();
  });

  it("link impresso usa sempre o domínio público", () => {
    expect(linkImpressoEvento("x")).toBe("rolemoto.com.br/e/x");
  });
});
