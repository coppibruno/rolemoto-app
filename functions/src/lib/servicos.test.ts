import {describe, expect, it} from "vitest";
import {
  categoriaDoDocumento,
  categoriaValidaPara,
  ehLocal,
  ehServico,
  filtrarPorTipo,
  patchMigracaoServico,
  tipoDoDocumento,
} from "./tipo-local";
import {filtrarServicos, lerQueryServicos, validarSugestaoServico} from "./servicos";
import {validarPublicacaoLocal} from "./validar-local";
import type {Local} from "../types/local";

const local = (patch: Partial<Local>): Local => ({
  id: "x",
  nome: "X",
  endereco: "Rua A",
  lat: -27,
  lng: -48.5,
  tipo: "local",
  categoria: "posto",
  facilidades: [],
  aberto24h: true,
  horarios: [],
  linkMaps: "",
  fotoFachadaUrl: "",
  fotosUrls: [],
  fotoAtribuicao: "",
  googlePlaceId: null,
  criadorId: "admin",
  notaMedia: 0,
  totalAvaliacoes: 0,
  recomendacoesComboio: 0,
  createdAt: "",
  updatedAt: "",
  ...patch,
});

describe("SV1 — tipo e categoria tolerantes", () => {
  it("sem tipo é local", () => {
    expect(tipoDoDocumento({categoria: "posto"})).toBe("local");
    expect(tipoDoDocumento({})).toBe("local");
  });

  it("oficina antiga já lê como serviço de oficina mecânica", () => {
    expect(tipoDoDocumento({categoria: "oficina"})).toBe("servico");
    expect(categoriaDoDocumento({categoria: "oficina"})).toBe("oficina_mecanica");
    expect(categoriaDoDocumento({tipo: "local", categoria: "oficina"})).toBe("oficina_mecanica");
  });

  it("tipo gravado vence e categoria inválida cai no padrão do tipo", () => {
    expect(tipoDoDocumento({tipo: "servico", categoria: "posto"})).toBe("servico");
    expect(categoriaDoDocumento({tipo: "servico", categoria: "posto"})).toBe("oficina_mecanica");
    expect(categoriaDoDocumento({tipo: "local", categoria: "pneus"})).toBe("posto");
    expect(categoriaDoDocumento({categoria: "pneus"})).toBe("pneus");
  });

  it("categoria por tipo", () => {
    expect(categoriaValidaPara("local", "mirante")).toBe(true);
    expect(categoriaValidaPara("local", "oficina")).toBe(false);
    expect(categoriaValidaPara("servico", "lava_rapido")).toBe(true);
    expect(categoriaValidaPara("servico", "posto")).toBe(false);
  });

  it("filtros de tipo contam ausente como local", () => {
    const itens = [{tipo: undefined}, {tipo: "local" as const}, {tipo: "servico" as const}];
    expect(filtrarPorTipo(itens, "local")).toHaveLength(2);
    expect(filtrarPorTipo(itens, "servico")).toHaveLength(1);
    expect(ehLocal({})).toBe(true);
    expect(ehServico({})).toBe(false);
  });
});

describe("SV1 — patch da migração", () => {
  it("oficina vira serviço e a segunda rodada não muda nada", () => {
    const doc: Record<string, unknown> = {categoria: "oficina"};
    const patch = patchMigracaoServico(doc);
    expect(patch).toEqual({tipo: "servico", categoria: "oficina_mecanica"});
    const depois = {...doc, ...patch};
    expect(patchMigracaoServico(depois)).toBeNull();
  });

  it("demais ganham tipo local uma vez", () => {
    const patch = patchMigracaoServico({categoria: "mirante"});
    expect(patch).toEqual({tipo: "local"});
    expect(patchMigracaoServico({categoria: "mirante", tipo: "local"})).toBeNull();
  });

  it("categoria de serviço sem tipo vira serviço", () => {
    expect(patchMigracaoServico({categoria: "pneus"})).toEqual({tipo: "servico"});
  });
});

describe("SV2 — leitura de GET /servicos", () => {
  it("valida categoria e lat/lng em par", () => {
    expect(lerQueryServicos({categoria: "posto"})).toEqual({ok: false, erro: "categoria inválida"});
    expect(lerQueryServicos({lat: "-27"})).toMatchObject({ok: false});
    expect(lerQueryServicos({lat: "-27", lng: "abc"})).toMatchObject({ok: false});
    expect(lerQueryServicos({})).toEqual({
      ok: true,
      query: {categoria: null, q: "", origem: null},
    });
    expect(lerQueryServicos({categoria: "pneus", q: " moto ", lat: "-27", lng: "-48"})).toEqual({
      ok: true,
      query: {categoria: "pneus", q: "moto", origem: {lat: -27, lng: -48}},
    });
  });

  const itens = [
    local({id: "posto", nome: "Posto", tipo: "local", categoria: "posto"}),
    local({id: "z", nome: "Zé Pneus", tipo: "servico", categoria: "pneus", lat: -27.001}),
    local({id: "a", nome: "Auto Mecânica", tipo: "servico", categoria: "oficina_mecanica", lat: -28}),
  ];

  it("sem origem só traz serviço e ordena por nome", () => {
    const r = filtrarServicos(itens, {categoria: null, q: "", origem: null});
    expect(r.map((i) => i.id)).toEqual(["a", "z"]);
    expect(r[0].distanciaKm).toBeNull();
  });

  it("com origem ordena por distância", () => {
    const r = filtrarServicos(itens, {categoria: null, q: "", origem: {lat: -27, lng: -48.5}});
    expect(r.map((i) => i.id)).toEqual(["z", "a"]);
    expect(r[0].distanciaKm).toBe(0.1);
  });

  it("filtra categoria e busca sem acento", () => {
    expect(
      filtrarServicos(itens, {categoria: "pneus", q: "", origem: null}).map((i) => i.id),
    ).toEqual(["z"]);
    expect(
      filtrarServicos(itens, {categoria: null, q: "mecanica", origem: null}).map((i) => i.id),
    ).toEqual(["a"]);
  });
});

describe("SV3/SV4 — validações", () => {
  const base = {
    nome: "Oficina do Zé",
    endereco: "Rua B, 10",
    lat: -27,
    lng: -48.5,
    facilidades: [],
    aberto24h: true,
  };

  it("cadastro de serviço aceita só categoria de serviço", () => {
    expect(validarPublicacaoLocal({...base, categoria: "pneus"}, "servico").ok).toBe(true);
    expect(validarPublicacaoLocal({...base, categoria: "posto"}, "servico")).toEqual({
      ok: false,
      erro: "categoria inválida",
    });
    expect(validarPublicacaoLocal({...base, categoria: "oficina"})).toEqual({
      ok: false,
      erro: "categoria inválida",
    });
  });

  it("sugestão de piloto", () => {
    const ok = validarSugestaoServico({...base, categoria: "guincho_socorro", observacao: " 24h "});
    expect(ok).toMatchObject({ok: true, dados: {categoria: "guincho_socorro", observacao: "24h"}});
    expect(validarSugestaoServico({...base, categoria: "mirante"})).toMatchObject({ok: false});
    expect(validarSugestaoServico({...base, categoria: "pneus", lat: 10})).toMatchObject({
      ok: false,
    });
  });
});
