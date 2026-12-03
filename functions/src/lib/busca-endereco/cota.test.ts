import {describe, expect, it} from "vitest";
import {aplicarReservaBusca, limiteBuscasMes, LIMITE_PADRAO_BUSCAS_MES} from "./cota";

describe("cota da busca de endereço", () => {
  it("conta a busca e zera no mês novo", () => {
    expect(aplicarReservaBusca(null, "2026-12", 3)).toMatchObject({
      permitido: true,
      estado: {periodo: "2026-12", buscas: 1},
    });
    expect(
      aplicarReservaBusca({periodo: "2026-11", buscas: 3}, "2026-12", 3).estado.buscas,
    ).toBe(1);
  });

  it("no teto não grava e manda para o Nominatim", () => {
    const r = aplicarReservaBusca({periodo: "2026-12", buscas: 3}, "2026-12", 3);
    expect(r).toMatchObject({permitido: false, gravar: false});
  });

  it("limite inválido volta ao padrão", () => {
    expect(limiteBuscasMes(undefined)).toBe(LIMITE_PADRAO_BUSCAS_MES);
    expect(limiteBuscasMes("abc")).toBe(LIMITE_PADRAO_BUSCAS_MES);
    expect(limiteBuscasMes("500")).toBe(500);
  });
});
