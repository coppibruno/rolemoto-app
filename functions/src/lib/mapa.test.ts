import {describe, expect, it} from "vitest";
import {
  eventosDaJanela,
  limitarPinos,
  pinosDeEventos,
  pinosDeLocais,
  pinosDeRoles,
  validarQueryMapa,
  type ContextoRolesMapa,
  type PinoMapa,
} from "./mapa";
import {CONFIG_ROLE_AO_VIVO_PADRAO} from "./status-role";
import type {Evento} from "../types/evento";
import type {Local} from "../types/local";
import type {Role} from "../types/role";

const AGORA = Date.parse("2026-12-14T15:00:00.000Z");
const H = 60 * 60 * 1000;
const iso = (offsetH: number) => new Date(AGORA + offsetH * H).toISOString();

const FLORIPA = {lat: -27.5954, lng: -48.548};
const origem = {...FLORIPA, raioKm: 100 as const};
const ponto = (lat: number, lng: number, nome = "") => ({lat, lng, nome, endereco: `${nome} end`});

const role = (extra: Partial<Role> = {}): Role => ({
  id: "r1",
  titulo: "Rolê",
  descricao: "",
  fotoCapaUrl: "",
  ritmo: "moderada",
  dataHoraSaida: iso(24),
  localSaida: ponto(-27.6, -48.55, "Saída secreta"),
  paradas: [ponto(-27.8, -48.6, "Parada")],
  destinoFinal: ponto(-28.0, -48.7, "Destino"),
  acesso: "aberto",
  fixado: false,
  dataHoraFimPrevisto: null,
  iniciadoEm: null,
  iniciadoPor: null,
  localizacaoAoVivo: false,
  encerradoEm: null,
  criadorId: "lider",
  motoclubeId: null,
  soMembros: false,
  createdAt: iso(-100),
  updatedAt: iso(-100),
  ...extra,
});

const ctx = (extra: Partial<ContextoRolesMapa> = {}): ContextoRolesMapa => ({
  uid: "eu",
  agora: AGORA,
  config: CONFIG_ROLE_AO_VIVO_PADRAO,
  origem,
  aceitos: new Set(),
  meuClubeId: null,
  bloqueados: new Set(),
  ...extra,
});

describe("validarQueryMapa", () => {
  it("usa 100 km e os cinco tipos por padrão", () => {
    expect(validarQueryMapa({lat: "-27.5", lng: "-48.5"})).toEqual({
      lat: -27.5, lng: -48.5, raioKm: 100, dias: 10, tipos: ["role", "evento", "local", "rotabiker", "servico"],
    });
  });
  it("recusa raio fora dos valores fixos, tipo inválido e coordenada ausente", () => {
    expect(validarQueryMapa({lat: "1", lng: "1", raioKm: "30"})).toHaveProperty("erro");
    expect(validarQueryMapa({lat: "1", lng: "1", tipos: "role,foo"})).toHaveProperty("erro");
    expect(validarQueryMapa({lat: "1"})).toHaveProperty("erro");
    expect(validarQueryMapa({lat: "99", lng: "1"})).toHaveProperty("erro");
  });
  it("aceita lista de tipos e raio 500", () => {
    expect(validarQueryMapa({lat: "1", lng: "1", raioKm: "500", tipos: "role,evento"}))
      .toMatchObject({raioKm: 500, tipos: ["role", "evento"]});
  });
});

describe("janela em dias", () => {
  it("query aceita 10/20/30/60 e recusa o resto; padrão é 10", () => {
    const base = {lat: "1", lng: "1"};
    expect(validarQueryMapa(base)).toMatchObject({dias: 10});
    for (const d of [10, 20, 30, 60]) {
      expect(validarQueryMapa({...base, dias: String(d)})).toMatchObject({dias: d});
    }
    expect(validarQueryMapa({...base, dias: "15"})).toHaveProperty("erro");
    expect(validarQueryMapa({...base, dias: "90"})).toHaveProperty("erro");
  });
  it("rolê a 25 dias só aparece com janela de 30 ou 60", () => {
    const r = role({dataHoraSaida: iso(25 * 24)});
    expect(pinosDeRoles([r], ctx())).toHaveLength(0);
    expect(pinosDeRoles([r], ctx({dias: 20}))).toHaveLength(0);
    expect(pinosDeRoles([r], ctx({dias: 30}))).toHaveLength(1);
    expect(pinosDeRoles([r], ctx({dias: 60}))).toHaveLength(1);
  });
  it("evento a 45 dias só entra com 60", () => {
    const e = evento({dataHoraAbertura: iso(45 * 24), dataHoraEncerramento: iso(45 * 24 + 4)});
    expect(pinosDeEventos(eventosDaJanela([e], AGORA, 30), origem, AGORA, new Set(), 30)).toHaveLength(0);
    expect(pinosDeEventos(eventosDaJanela([e], AGORA, 60), origem, AGORA, new Set(), 60)).toHaveLength(1);
  });
});

describe("pinosDeRoles — janela", () => {
  it("entra o que começa em até 10 dias e some o que passa disso", () => {
    const pinos = pinosDeRoles([
      role({id: "perto", dataHoraSaida: iso(9 * 24)}),
      role({id: "longe", dataHoraSaida: iso(10 * 24 + 1)}),
    ], ctx());
    expect(pinos.map((p) => p.id)).toEqual(["perto"]);
  });
  it("rolê em andamento fica AO VIVO e o encerrado some", () => {
    const pinos = pinosDeRoles([
      role({id: "andando", dataHoraSaida: iso(-2)}),
      role({id: "velho", dataHoraSaida: iso(-30)}),
      role({id: "fim", dataHoraSaida: iso(-3), encerradoEm: iso(-1)}),
      role({id: "futuro", dataHoraSaida: iso(5)}),
    ], ctx());
    expect(pinos.map((p) => [p.id, p.aoVivo])).toEqual([
      ["andando", true],
      ["futuro", false],
    ]);
  });
  it("respeita o raio a partir da saída", () => {
    const pinos = pinosDeRoles([
      role({id: "sp", localSaida: ponto(-23.55, -46.63)}),
    ], ctx());
    expect(pinos).toHaveLength(0);
  });
  it("não mostra rolê de quem está bloqueado", () => {
    expect(pinosDeRoles([role()], ctx({bloqueados: new Set(["lider"])}))).toHaveLength(0);
  });
});

describe("pinosDeRoles — sigilo", () => {
  it("soMembros some para quem não é do clube, aparece para o membro e para o líder", () => {
    const r = role({motoclubeId: "clube1", soMembros: true});
    expect(pinosDeRoles([r], ctx())).toHaveLength(0);
    expect(pinosDeRoles([r], ctx({meuClubeId: "outro"}))).toHaveLength(0);
    expect(pinosDeRoles([r], ctx({meuClubeId: "clube1"}))).toHaveLength(1);
    expect(pinosDeRoles([r], ctx({uid: "lider"}))).toHaveLength(1);
  });
  it("fechado sem aceite: pino na 1ª parada, sem a saída, sem a hora", () => {
    const [pino] = pinosDeRoles([role({acesso: "fechado", dataHoraSaida: iso(26)})], ctx());
    expect(pino.saidaOculta).toBe(true);
    expect([pino.lat, pino.lng]).toEqual([-27.8, -48.6]);
    expect(pino.inicio).not.toBe(iso(26));
    expect(JSON.stringify(pino)).not.toContain("-27.6,");
    expect(JSON.stringify(pino)).not.toContain("Saída secreta");
  });
  it("fechado sem parada usa o destino", () => {
    const [pino] = pinosDeRoles([role({acesso: "fechado", paradas: []})], ctx());
    expect([pino.lat, pino.lng]).toEqual([-28.0, -48.7]);
  });
  it("fechado revela a saída ao aceito e ao líder", () => {
    const r = role({acesso: "fechado"});
    const [aceito] = pinosDeRoles([r], ctx({aceitos: new Set(["r1"])}));
    expect(aceito.saidaOculta).toBeUndefined();
    expect([aceito.lat, aceito.lng]).toEqual([-27.6, -48.55]);
    const [lider] = pinosDeRoles([r], ctx({uid: "lider"}));
    expect([lider.lat, lider.lng]).toEqual([-27.6, -48.55]);
  });
});

const evento = (extra: Partial<Evento> = {}): Evento => ({
  id: "e1",
  titulo: "Encontro",
  tipo: "encontro",
  local: ponto(-27.6, -48.55, "Praça"),
  localId: null,
  dataHoraAbertura: iso(48),
  dataHoraEncerramento: iso(52),
  acesso: "gratis",
  linkIngresso: null,
  atracoes: [],
  fotoCapaUrl: "",
  informacoes: "",
  criadorId: "org",
  motoclubeId: null,
  participacao: "aberto",
  serieId: null,
  ocorrenciaYmd: null,
  ocorrenciaAjustada: false,
  cancelada: false,
  fotografoId: null,
  albuns: [],
  albumNotificado: false,
  ultimoAlbumEm: null,
  notaMedia: 0,
  totalAvaliacoes: 0,
  recomendacoesComboio: 0,
  createdAt: iso(-100),
  updatedAt: iso(-100),
  ...extra,
} as Evento);

describe("eventos — janela e série", () => {
  it("em andamento é AO VIVO; terminado e cancelado somem; +10 dias fica de fora", () => {
    const lista = [
      evento({id: "agora", dataHoraAbertura: iso(-1), dataHoraEncerramento: iso(2)}),
      evento({id: "acabou", dataHoraAbertura: iso(-5), dataHoraEncerramento: iso(-1)}),
      evento({id: "cancel", cancelada: true}),
      evento({id: "longe", dataHoraAbertura: iso(10 * 24 + 2), dataHoraEncerramento: iso(10 * 24 + 4)}),
      evento({id: "sem-fim", dataHoraAbertura: iso(-1), dataHoraEncerramento: null}),
    ];
    const pinos = pinosDeEventos(eventosDaJanela(lista, AGORA), origem, AGORA, new Set());
    expect(pinos.map((p) => [p.id, p.aoVivo])).toEqual([["agora", true], ["sem-fim", true]]);
  });
  it("série semanal vira um pino só, com 'toda {dia}'", () => {
    // 2026-12-17 é quinta (15h UTC = 12h em São Paulo)
    const quinta = (offset: number, id: string) => evento({
      id, serieId: "serie1", dataHoraAbertura: iso(offset), dataHoraEncerramento: iso(offset + 3),
    });
    const lista = [quinta(72, "s2"), quinta(72 + 168, "s3"), quinta(72 - 168 + 24 * 7 * 0 + 200, "s4")];
    const pinos = pinosDeEventos(eventosDaJanela(lista, AGORA), origem, AGORA, new Set());
    expect(pinos).toHaveLength(1);
    expect(pinos[0].id).toBe("s2");
    expect(pinos[0].serieDia).toBe("toda quinta");
  });
  it("evento restrito sem acesso não vira pino (sem pino privado vazio)", () => {
    const oculto = {...evento({participacao: "fechado"}), horarioOculto: true as const};
    expect(pinosDeEventos([oculto], origem, AGORA, new Set())).toHaveLength(0);
  });
  it("organizador bloqueado some", () => {
    expect(pinosDeEventos([evento()], origem, AGORA, new Set(["org"]))).toHaveLength(0);
  });
});

const local = (extra: Partial<Local> = {}): Local => ({
  id: "l1",
  nome: "Posto",
  endereco: "Rua",
  lat: -27.6,
  lng: -48.55,
  tipo: "local",
  categoria: "posto",
  facilidades: [],
  aberto24h: false,
  horarios: [],
  linkMaps: "",
  fotoFachadaUrl: "",
  fotosUrls: [],
  fotoAtribuicao: "",
  googlePlaceId: null,
  criadorId: "x",
  notaMedia: 0,
  totalAvaliacoes: 0,
  recomendacoesComboio: 0,
  createdAt: iso(-1),
  updatedAt: iso(-1),
  ...extra,
});

describe("locais e serviços", () => {
  it("separa por tipo e respeita o filtro", () => {
    const todos = [local(), local({id: "s1", tipo: "servico", categoria: "oficina_mecanica"})];
    const tudo = pinosDeLocais(todos, origem, ["local", "servico"], new Set());
    expect(tudo.map((p) => [p.id, p.tipo])).toEqual([["l1", "local"], ["s1", "servico"]]);
    expect(pinosDeLocais(todos, origem, ["servico"], new Set()).map((p) => p.id)).toEqual(["s1"]);
  });
  it("sem janela de tempo, mas com raio", () => {
    expect(pinosDeLocais([local({lat: -23.5, lng: -46.6})], origem, ["local"], new Set()))
      .toHaveLength(0);
  });
});

describe("Rota Biker", () => {
  const monumento = () => local({id: "rb12", nome: "Centro Cultural Movimento", rotaBiker: true, rotaBikerNumero: 12});
  const comum = () => local({id: "l1"});

  it("aparece no filtro Rota Biker, e só ele", () => {
    const pinos = pinosDeLocais([monumento(), comum()], origem, ["rotabiker"], new Set());
    expect(pinos.map((p) => [p.id, p.tipo])).toEqual([["rb12", "rotabiker"]]);
  });
  it("o filtro Locais mostra os dois, cada um com o seu pino", () => {
    const pinos = pinosDeLocais([monumento(), comum()], origem, ["local"], new Set());
    expect(pinos.map((p) => [p.id, p.tipo])).toEqual([["rb12", "rotabiker"], ["l1", "local"]]);
  });
  it("Rota Biker + Locais ligados não duplica o monumento", () => {
    const pinos = pinosDeLocais([monumento()], origem, ["local", "rotabiker"], new Set());
    expect(pinos).toHaveLength(1);
  });
  it("serviço nunca é Rota Biker, mesmo marcado; evento/rolê não entram nesse filtro", () => {
    const servico = local({id: "s1", tipo: "servico", categoria: "pneus", rotaBiker: true});
    expect(pinosDeLocais([servico], origem, ["rotabiker"], new Set())).toHaveLength(0);
    expect(pinosDeLocais([servico], origem, ["servico"], new Set())[0].tipo).toBe("servico");
  });
  it("no filtro Rota Biker o raio não vale: pega todos, inclusive de outro estado", () => {
    const longe = local({id: "rb-ba", rotaBiker: true, rotaBikerNumero: 39, lat: -17.34, lng: -39.21});
    expect(pinosDeLocais([longe], origem, ["rotabiker"], new Set())).toHaveLength(1);
    // no filtro Locais o raio continua valendo
    expect(pinosDeLocais([longe], origem, ["local"], new Set())).toHaveLength(0);
  });
  it("a query aceita o tipo rotabiker", () => {
    expect(validarQueryMapa({lat: "1", lng: "1", tipos: "rotabiker"})).toMatchObject({tipos: ["rotabiker"]});
  });
});

describe("limitarPinos", () => {
  it("corta os mais distantes e marca truncado", () => {
    const pinos: PinoMapa[] = [0, 1, 2, 3].map((i) => ({
      id: String(i), tipo: "local", lat: FLORIPA.lat + i, lng: FLORIPA.lng, titulo: "x",
    }));
    const r = limitarPinos(pinos, FLORIPA, 2);
    expect(r.truncado).toBe(true);
    expect(r.pinos.map((p) => p.id).sort()).toEqual(["0", "1"]);
    expect(limitarPinos(pinos, FLORIPA, 10).truncado).toBe(false);
  });
});
