import { describe, expect, it } from "vitest";
import type { ItemComboio } from "@/types/comboio";
import {
  foraDoComboio,
  formatarDistancia,
  rotuloPino,
  tempoDesde,
  textoAguardandoSinal,
} from "./formatar-comboio";

const AGORA = Date.parse("2026-12-05T12:00:00.000Z");
const item = (uid: string, extra: Partial<ItemComboio> = {}): ItemComboio => ({
  uid,
  nome: uid,
  fotoUrl: "",
  lat: -27,
  lng: -49,
  velocidadeKmh: null,
  estado: "ok",
  atualizadoEm: new Date(AGORA).toISOString(),
  ...extra,
});

describe("foraDoComboio", () => {
  it("lista só afastados e sem sinal, por gravidade", () => {
    const lista = foraDoComboio([
      item("junto", { afastado: false }),
      item("longe", { afastado: true, distanciaVizinhoM: 3500 }),
      item("maisLonge", { afastado: true, distanciaVizinhoM: 9000 }),
      item("mudoRecente", { estado: "sem_sinal", atualizadoEm: new Date(AGORA - 150_000).toISOString() }),
      item("mudoAntigo", { estado: "sem_sinal", atualizadoEm: new Date(AGORA - 900_000).toISOString() }),
    ]);
    expect(lista.map((i) => i.uid)).toEqual(["mudoAntigo", "mudoRecente", "maisLonge", "longe"]);
  });
});

describe("formatação", () => {
  it("tempo, distância e rótulo", () => {
    expect(tempoDesde(new Date(AGORA - 5_000).toISOString(), AGORA)).toBe("agora");
    expect(tempoDesde(new Date(AGORA - 185_000).toISOString(), AGORA)).toBe("há 3 min");
    expect(formatarDistancia(3456)).toBe("3,5 km");
    expect(formatarDistancia(420)).toBe("420 m");
    expect(rotuloPino("bruno")).toBe("BRU");
  });
});

describe("textoAguardandoSinal", () => {
  it("sem ninguém esperando, sem aviso", () => {
    expect(textoAguardandoSinal([])).toBeNull();
  });

  it("lista um, dois ou resume o resto", () => {
    expect(textoAguardandoSinal([{ nome: "Ana" }])).toMatch(/^Aguardando o GPS de Ana\./);
    expect(textoAguardandoSinal([{ nome: "Ana" }, { nome: "Bruno" }])).toMatch(/de Ana e Bruno\./);
    expect(
      textoAguardandoSinal([{ nome: "Ana" }, { nome: "Bruno" }, { nome: "Caio" }, { nome: "" }]),
    ).toMatch(/de Ana, Bruno e mais 2\./);
  });
});
