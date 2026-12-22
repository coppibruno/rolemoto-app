import {describe, expect, it} from "vitest";
import {
  CONFIG_PADRAO,
  casaBusca,
  lerConfigMarketplace,
  lerFiltrosVitrine,
  marketplaceLiberadoPara,
  mudouConteudoModerado,
  ordenarVitrine,
  palavrasDoAnuncio,
  passaFiltros,
  recusaDeCriacao,
  termosBusca,
  transicaoPermitida,
  validarDadosAnuncio,
  visivelPeloLink,
} from "./regras";
import {lerVeredito} from "./moderacao-ia";
import {nomeMarca, ordemDaMarca, ordenarMarcas} from "./servico";
import type {Anuncio} from "../../types/marketplace";

const AGORA = Date.parse("2026-12-14T15:00:00.000Z");
const DIA = 24 * 3600 * 1000;

const foto = (n = 1) => ({
  url: `https://x/${n}.jpg`,
  path: `marketplace/anuncios/u1/${n}.jpg`,
  largura: 1600,
  altura: 1200,
});

const baseItem = {
  categoria: "vestuario",
  subcategoria: "jaqueta",
  titulo: "Jaqueta Alpinestars T-GP",
  preco: 80000,
  condicao: "usado_otimo",
  cidade: "Joinville",
  uf: "sc",
  lat: -26.30449,
  lng: -48.84622,
  fotos: [foto()],
};

const anuncio = (p: Partial<Anuncio> = {}): Anuncio => ({
  id: "a1",
  vendedorId: "u1",
  estado: "ativo",
  categoria: "vestuario",
  subcategoria: "jaqueta",
  titulo: "Jaqueta",
  preco: 10000,
  negociavel: false,
  aceitaTroca: false,
  enviaBrasil: false,
  fotos: [foto()],
  cidade: "Joinville",
  uf: "SC",
  lat: -26.3,
  lng: -48.85,
  geohash: "6gkzw",
  palavras: ["jaqueta"],
  moderacao: {origem: "ia", veredito: "aprovado", pendenteAdmin: false, pendenteIa: false},
  qtdSalvos: 0,
  qtdConversas: 0,
  criadoEm: "2026-12-01T00:00:00.000Z",
  atualizadoEm: "2026-12-01T00:00:00.000Z",
  publicadoEm: "2026-12-01T00:00:00.000Z",
  ...p,
});

describe("config e liberação", () => {
  it("qualquer usuário logado vê o Marketplace", () => {
    const config = lerConfigMarketplace(null);
    expect(config).toEqual(CONFIG_PADRAO);
    expect(marketplaceLiberadoPara({admin: false}, config)).toBe(true);
    expect(marketplaceLiberadoPara({admin: true}, config)).toBe(true);
    expect(marketplaceLiberadoPara({admin: false}, {...config, ativo: true})).toBe(true);
    expect(marketplaceLiberadoPara(null, {...config, ativo: true})).toBe(false);
  });
});

describe("validarDadosAnuncio", () => {
  it("aceita item comum, arredonda a coordenada e normaliza a UF", () => {
    const r = validarDadosAnuncio(baseItem, AGORA);
    expect("erro" in r).toBe(false);
    if ("erro" in r) return;
    expect(r.uf).toBe("SC");
    expect(r.lat).toBe(-26.3);
    expect(r.lng).toBe(-48.85);
    expect(r.condicao).toBe("usado_otimo");
  });

  it("exige condição, título, foto e cidade nos itens comuns", () => {
    expect(validarDadosAnuncio({...baseItem, condicao: undefined}, AGORA)).toEqual({
      erro: "Informe a condição do item",
    });
    expect(validarDadosAnuncio({...baseItem, titulo: "abc"}, AGORA)).toHaveProperty("erro");
    expect(validarDadosAnuncio({...baseItem, fotos: []}, AGORA)).toEqual({
      erro: "Inclua pelo menos 1 foto",
    });
    expect(validarDadosAnuncio({...baseItem, cidade: ""}, AGORA)).toHaveProperty("erro");
  });

  it("tamanho só nas categorias com tamanho", () => {
    const comTamanho = validarDadosAnuncio({...baseItem, tamanho: "M"}, AGORA);
    expect(comTamanho).toHaveProperty("tamanho", "M");
    const bagagem = validarDadosAnuncio({
      ...baseItem, categoria: "bagagem", subcategoria: "alforje", tamanho: "M",
    }, AGORA);
    expect(bagagem).toEqual({erro: "Tamanho inválido"});
  });

  it("moto exige marca, modelo, ano, km e documentação e gera o título", () => {
    const moto = {
      ...baseItem,
      categoria: "motos",
      subcategoria: "street_naked",
      condicao: undefined,
      titulo: undefined,
      complementoTitulo: "impecável",
      moto: {
        marcaId: "fipe-80", marcaNome: "Honda", modeloNome: "CG 160 Titan",
        ano: 2022, km: 12000, documentacao: "em_dia",
      },
    };
    const r = validarDadosAnuncio(moto, AGORA);
    expect(r).toHaveProperty("titulo", "Honda CG 160 Titan 2022 impecável");
    expect(validarDadosAnuncio({...moto, moto: {...moto.moto, documentacao: "x"}}, AGORA))
      .toEqual({erro: "Informe a situação da documentação"});
    expect(validarDadosAnuncio({...moto, moto: {...moto.moto, ano: 2030}}, AGORA))
      .toEqual({erro: "Ano da moto inválido"});
  });
});

describe("busca", () => {
  it("acha 'cg 160' e 'jaqueta' sem acento", () => {
    const palavras = palavrasDoAnuncio({
      titulo: "Honda CG 160 Titan 2022",
      moto: {
        marcaId: "x", marcaNome: "Honda", modeloNome: "CG 160 Titan", ano: 2022, km: 1,
        documentacao: "em_dia",
      },
    });
    expect(casaBusca(palavras, termosBusca("cg 160"))).toBe(true);
    expect(casaBusca(palavras, termosBusca("CG160"))).toBe(true);
    expect(casaBusca(palavras, termosBusca("yamaha"))).toBe(false);
    const jaqueta = palavrasDoAnuncio({titulo: "Jaquetá de couro"});
    expect(casaBusca(jaqueta, termosBusca("jaqueta"))).toBe(true);
    expect(casaBusca(jaqueta, termosBusca("jaq"))).toBe(true);
  });
});

describe("limites", () => {
  it("6º do dia e 31º ativo são recusados", () => {
    const hoje = "2026-12-14";
    expect(recusaDeCriacao({dia: hoje, criadosNoDia: 5}, 3, CONFIG_PADRAO, AGORA))
      .toBe("Você já criou 5 anúncios hoje. Tente amanhã.");
    expect(recusaDeCriacao({dia: "2026-12-13", criadosNoDia: 5}, 3, CONFIG_PADRAO, AGORA)).toBeNull();
    expect(recusaDeCriacao(null, 30, CONFIG_PADRAO, AGORA)).toMatch(/30 anúncios ativos/);
    expect(recusaDeCriacao(null, 29, CONFIG_PADRAO, AGORA)).toBeNull();
  });
});

describe("estados", () => {
  it("transições do vendedor", () => {
    expect(transicaoPermitida("ativo", "vendido")).toBe(true);
    expect(transicaoPermitida("reservado", "ativo")).toBe(true);
    expect(transicaoPermitida("em_analise", "ativo")).toBe(false);
    expect(transicaoPermitida("vendido", "ativo")).toBe(false);
  });

  it("vendido aparece pelo link por 7 dias", () => {
    expect(visivelPeloLink({estado: "vendido", vendidoEm: new Date(AGORA - 6 * DIA).toISOString()}, AGORA))
      .toBe(true);
    expect(visivelPeloLink({estado: "vendido", vendidoEm: new Date(AGORA - 8 * DIA).toISOString()}, AGORA))
      .toBe(false);
    expect(visivelPeloLink({estado: "pausado"}, AGORA)).toBe(false);
    expect(visivelPeloLink({estado: "em_analise"}, AGORA)).toBe(false);
  });

  it("só título, descrição, fotos e categoria pedem nova análise", () => {
    const a = anuncio();
    expect(mudouConteudoModerado(a, {...a, preco: 1})).toBe(false);
    expect(mudouConteudoModerado(a, {...a, titulo: "Outro"})).toBe(true);
    expect(mudouConteudoModerado(a, {...a, fotos: [foto(2)]})).toBe(true);
  });
});

describe("vitrine", () => {
  const f = (q: Record<string, string>) => lerFiltrosVitrine({lat: "-26.3", lng: "-48.85", ...q});

  it("raio padrão 100 km; envio para o Brasil fura o raio", () => {
    const longe = anuncio({lat: -23.55, lng: -46.63}); // São Paulo
    expect(passaFiltros(longe, f({}), [])).toBe(false);
    expect(passaFiltros({...longe, enviaBrasil: true}, f({}), [])).toBe(true);
    expect(passaFiltros(longe, f({raioKm: "brasil"}), [])).toBe(true);
  });

  it("vendido, pausado e expirado saem; reservado fica", () => {
    expect(passaFiltros(anuncio({estado: "reservado"}), f({}), [])).toBe(true);
    for (const estado of ["vendido", "pausado", "expirado", "em_analise"] as const) {
      expect(passaFiltros(anuncio({estado}), f({}), [])).toBe(false);
    }
  });

  it("filtros de preço, troca e moto", () => {
    expect(passaFiltros(anuncio({preco: 5000}), f({precoMin: "6000"}), [])).toBe(false);
    expect(passaFiltros(anuncio(), f({aceitaTroca: "true"}), [])).toBe(false);
    const moto = anuncio({
      categoria: "motos",
      moto: {marcaId: "h", marcaNome: "Honda", modeloNome: "CG", ano: 2018, km: 40000, documentacao: "em_dia"},
    });
    expect(passaFiltros(moto, f({anoMin: "2019"}), [])).toBe(false);
    expect(passaFiltros(moto, f({kmMax: "30000"}), [])).toBe(false);
    expect(passaFiltros(moto, f({marcaId: "h", anoMax: "2020"}), [])).toBe(true);
  });

  it("ordenações", () => {
    const a = anuncio({id: "a", preco: 300, publicadoEm: "2026-12-10", lat: -26.9, lng: -49.0});
    const b = anuncio({id: "b", preco: 100, publicadoEm: "2026-12-12", lat: -26.31, lng: -48.85});
    const c = anuncio({id: "c", preco: 200, publicadoEm: "2026-12-11", lat: -27.5, lng: -48.5});
    expect(ordenarVitrine([a, b, c], f({})).map((x) => x.id)).toEqual(["b", "c", "a"]);
    expect(ordenarVitrine([a, b, c], f({ordem: "menor_preco"})).map((x) => x.id))
      .toEqual(["b", "c", "a"]);
    expect(ordenarVitrine([a, b, c], f({ordem: "perto"})).map((x) => x.id)).toEqual(["b", "a", "c"]);
  });
});

describe("IA e catálogo", () => {
  it("lê o veredito estruturado e ignora categoria desconhecida", () => {
    expect(lerVeredito(JSON.stringify({veredito: "recusado", motivo: "telefone", categoriaSugerida: "xx"})))
      .toEqual({veredito: "recusado", motivo: "telefone", categoriaSugerida: null});
    expect(lerVeredito("não é json")).toBeNull();
    expect(lerVeredito(JSON.stringify({veredito: "talvez"}))).toBeNull();
  });

  it("marcas do topo primeiro e nomes da FIPE apresentáveis", () => {
    expect(nomeMarca("HONDA")).toBe("Honda");
    expect(nomeMarca("HARLEY-DAVIDSON")).toBe("Harley-Davidson");
    expect(nomeMarca("AMAZONAS")).toBe("Amazonas");
    const marcas = [
      {id: "1", fipeCodigo: "1", nome: "Amazonas", ordem: ordemDaMarca("AMAZONAS"), ativa: true},
      {id: "2", fipeCodigo: "2", nome: "Yamaha", ordem: ordemDaMarca("YAMAHA"), ativa: true},
      {id: "3", fipeCodigo: "3", nome: "Honda", ordem: ordemDaMarca("HONDA"), ativa: true},
    ];
    expect(ordenarMarcas(marcas).map((m) => m.nome)).toEqual(["Honda", "Yamaha", "Amazonas"]);
  });
});
