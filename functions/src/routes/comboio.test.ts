import type {AddressInfo} from "node:net";
import type {Server} from "node:http";
import express from "express";
import type {NextFunction, Request, Response} from "express";
import {afterAll, beforeAll, beforeEach, describe, expect, it, vi} from "vitest";
import type {Role} from "../types/role";
import type {PresencaComboio, RespostaComboio} from "../types/comboio";

const banco = vi.hoisted(() => ({
  roles: new Map<string, Role>(),
  aceitos: new Set<string>(),
  presencas: new Map<string, PresencaComboio>(),
  ultimaAvaliacao: new Map<string, number>(),
  bloqueios: new Map<string, Set<string>>(),
  pares: [] as Array<{pilotoId: string; mochilinhaId: string}>,
  config: {ativo: true, intervaloAvaliacaoSeg: 60} as Record<string, unknown>,
  notificarLider: true,
}));

const espias = vi.hoisted(() => ({
  push: vi.fn(async (..._args: unknown[]) => ({tokens: 0, sucesso: 0, falha: 0, erros: []})),
  agendarLimpeza: vi.fn(async (..._args: unknown[]) => undefined),
}));

vi.mock("../lib/log", () => ({
  log: {info: vi.fn(), warn: vi.fn(), error: vi.fn()},
  erroDe: (e: unknown) => ({detalhe: String(e)}),
}));

vi.mock("../middleware/rate-limit", () => ({
  rateLimitAutenticado: (_req: Request, _res: Response, next: NextFunction) => next(),
}));

vi.mock("../middleware/auth", () => ({
  autenticar: (req: Request, res: Response, next: NextFunction) => {
    const uid = req.headers["x-uid"];
    if (typeof uid !== "string") {
      res.status(401).json({erro: "Token ausente"});
      return;
    }
    req.usuario = {uid, email: undefined, claims: {} as never};
    next();
  },
}));

vi.mock("../middleware/cloud-tasks-oidc", () => ({
  autenticarCloudTasks: (_req: Request, _res: Response, next: NextFunction) => next(),
}));

vi.mock("../lib/firebase-admin", () => ({firestore: {}, adminAuth: {}, adminStorage: {}}));

vi.mock("../lib/comboio-limpeza", () => ({agendarLimpezaComboio: espias.agendarLimpeza}));

vi.mock("../lib/notificacoes", () => ({notificarComboioAfastado: espias.push}));

vi.mock("../lib/config-role-ao-vivo", () => ({
  carregarConfigRoleAoVivo: async () => ({
    duracaoPadraoHoras: 12,
    inicioAntecipadoMaxMin: 60,
  }),
}));

const chave = (roleId: string, uid: string) => `${roleId}_${uid}`;

vi.mock("../repositories", () => ({
  configRepository: {ler: async () => ({...banco.config})},
  roleRepository: {
    buscarPorId: async (id: string) => {
      const role = banco.roles.get(id);
      return role ? structuredClone(role) : null;
    },
  },
  usuarioRoleRepository: {
    buscarPorUsuarioERole: async (uid: string, roleId: string) => {
      if (uid === "ana") {
        return banco.notificarLider ? null : {notificar: false, aceito: true};
      }
      return banco.aceitos.has(chave(roleId, uid)) ?
        {usuarioId: uid, roleId, aceito: true, notificar: true} :
        null;
    },
  },
  usuarioRepository: {
    buscarPorId: async (uid: string) => ({uid, nome: `Nome ${uid}`, apelido: uid, fotoUrl: ""}),
    buscarPorIds: async (uids: string[]) =>
      uids.map((uid) => ({uid, nome: `Nome ${uid}`, apelido: uid, fotoUrl: ""})),
  },
  bloqueioRepository: {
    setDoPar: async (uid: string) => banco.bloqueios.get(uid) ?? new Set<string>(),
  },
  vinculoMochilinhaRepository: {
    ativosDe: async (uids: string[]) =>
      banco.pares
        .filter((p) => uids.includes(p.pilotoId) || uids.includes(p.mochilinhaId))
        .map((p) => ({...p, id: `${p.mochilinhaId}_${p.pilotoId}`, status: "ativo"})),
  },
  presencaComboioRepository: {
    buscar: async (roleId: string, uid: string) =>
      structuredClone(banco.presencas.get(chave(roleId, uid)) ?? null),
    ativar: async (roleId: string, uid: string, agoraIso: string) => {
      const atual = banco.presencas.get(chave(roleId, uid));
      if (atual) return structuredClone(atual);
      const nova: PresencaComboio = {
        id: chave(roleId, uid),
        roleId,
        usuarioId: uid,
        lat: null,
        lng: null,
        precisaoM: null,
        velocidadeKmh: null,
        rumo: null,
        atualizadoEm: null,
        afastadoDesde: null,
        alertaEnviadoEm: null,
        compartilhandoDesde: agoraIso,
        pausadoEm: null,
      };
      banco.presencas.set(nova.id, nova);
      return structuredClone(nova);
    },
    gravarPosicao: async (roleId: string, uid: string, p: Record<string, unknown>) => {
      const atual = banco.presencas.get(chave(roleId, uid));
      banco.presencas.set(chave(roleId, uid), {...atual, ...p, pausadoEm: null} as PresencaComboio);
    },
    definirPausa: async (roleId: string, uid: string, pausadoEm: string | null) => {
      const atual = banco.presencas.get(chave(roleId, uid));
      if (atual) banco.presencas.set(chave(roleId, uid), {...atual, pausadoEm});
    },
    atualizarEpisodio: async (roleId: string, uid: string, e: Record<string, unknown>) => {
      const atual = banco.presencas.get(chave(roleId, uid));
      if (atual) banco.presencas.set(chave(roleId, uid), {...atual, ...e});
    },
    listarPorRole: async (roleId: string) =>
      [...banco.presencas.values()].filter((p) => p.roleId === roleId).map((p) => structuredClone(p)),
    apagar: async (roleId: string, uid: string) => {
      banco.presencas.delete(chave(roleId, uid));
    },
    apagarPorRole: async (roleId: string) => {
      let n = 0;
      for (const [id, p] of banco.presencas) {
        if (p.roleId === roleId) {
          banco.presencas.delete(id);
          n += 1;
        }
      }
      return n;
    },
    reservarAvaliacao: async (roleId: string, agoraMs: number, intervaloMs: number) => {
      const ultima = banco.ultimaAvaliacao.get(roleId);
      if (ultima !== undefined && agoraMs - ultima < intervaloMs) return false;
      banco.ultimaAvaliacao.set(roleId, agoraMs);
      return true;
    },
  },
}));

const {comboioRouter, comboioInternoRouter} = await import("./comboio");
const {limparCacheConfigComboio} = await import("../lib/comboio-servico");

const MIN = 60 * 1000;
const HORA = 60 * MIN;
const PONTO = {lat: -26.9, lng: -49.06, endereco: "", nome: ""};

const roleCom = (id: string, saidaMs: number, extra: Partial<Role> = {}): Role => ({
  id,
  titulo: "Serra",
  descricao: "",
  fotoCapaUrl: "",
  ritmo: "moderada",
  dataHoraSaida: new Date(saidaMs).toISOString(),
  localSaida: PONTO,
  paradas: [],
  destinoFinal: PONTO,
  acesso: "aberto",
  fixado: false,
  dataHoraFimPrevisto: null,
  iniciadoEm: null,
  iniciadoPor: null,
  localizacaoAoVivo: true,
  encerradoEm: null,
  criadorId: "ana",
  createdAt: new Date().toISOString(),
  updatedAt: new Date().toISOString(),
  ...extra,
} as Role);

let server: Server;
let base = "";

beforeAll(async () => {
  const app = express();
  app.use(express.json());
  app.use("/roles", comboioRouter);
  app.use("/interno/roles", comboioInternoRouter);
  server = app.listen(0);
  await new Promise<void>((resolve) => server.once("listening", () => resolve()));
  base = `http://127.0.0.1:${(server.address() as AddressInfo).port}`;
});

afterAll(() => {
  server.close();
});

beforeEach(() => {
  banco.roles.clear();
  banco.aceitos.clear();
  banco.presencas.clear();
  banco.ultimaAvaliacao.clear();
  banco.bloqueios.clear();
  banco.pares = [];
  banco.config = {ativo: true, intervaloAvaliacaoSeg: 60};
  banco.notificarLider = true;
  limparCacheConfigComboio();
  espias.push.mockClear();
  espias.agendarLimpeza.mockClear();
  // Ao vivo: saiu há 1 h.
  banco.roles.set("r1", roleCom("r1", Date.now() - HORA));
  banco.roles.set("futuro", roleCom("futuro", Date.now() + 5 * HORA));
  ["bia", "caio", "duda", "moch"].forEach((uid) => {
    banco.aceitos.add(chave("r1", uid));
    banco.aceitos.add(chave("futuro", uid));
  });
});

const chamar = (
  metodo: "GET" | "POST",
  caminho: string,
  uid?: string,
  body?: unknown,
) =>
  fetch(`${base}${caminho}`, {
    method: metodo,
    headers: {
      "Content-Type": "application/json",
      ...(uid ? {"x-uid": uid} : {}),
    },
    body: body === undefined ? undefined : JSON.stringify(body),
  });

const compartilhar = (uid: string, roleId = "r1") =>
  chamar("POST", `/roles/${roleId}/comboio/compartilhar`, uid, {ativo: true});

const posicao = (uid: string, lat: number, lng = -49, roleId = "r1") =>
  chamar("POST", `/roles/${roleId}/comboio/posicao`, uid, {lat, lng, velocidadeKmh: 80});

/** Volta o relógio da presença para escapar do limite de 5 s. */
const envelhecer = (uid: string, ms: number, roleId = "r1") => {
  const p = banco.presencas.get(chave(roleId, uid));
  if (p?.atualizadoEm) {
    p.atualizadoEm = new Date(Date.parse(p.atualizadoEm) - ms).toISOString();
  }
};

describe("comboio — acesso", () => {
  it("flag desligada dá 404", async () => {
    banco.config = {ativo: false};
    expect((await compartilhar("bia")).status).toBe(404);
    expect((await chamar("GET", "/roles/r1/comboio", "bia")).status).toBe(404);
    expect((await posicao("bia", -27)).status).toBe(404);
  });

  it("não participante dá 403", async () => {
    expect((await compartilhar("estranho")).status).toBe(403);
    expect((await chamar("GET", "/roles/r1/comboio", "estranho")).status).toBe(403);
    expect((await posicao("estranho", -27)).status).toBe(403);
  });

  it("fora do ao vivo dá 409 e a posição apaga a presença", async () => {
    expect((await compartilhar("bia", "futuro")).status).toBe(409);
    banco.presencas.set(chave("futuro", "bia"), {
      id: chave("futuro", "bia"),
      roleId: "futuro",
      usuarioId: "bia",
      lat: -27,
      lng: -49,
      precisaoM: null,
      velocidadeKmh: null,
      rumo: null,
      atualizadoEm: new Date(Date.now() - MIN).toISOString(),
      afastadoDesde: null,
      alertaEnviadoEm: null,
      compartilhandoDesde: new Date().toISOString(),
    });
    const res = await posicao("bia", -27, -49, "futuro");
    expect(res.status).toBe(409);
    expect(await res.json()).toMatchObject({codigo: "fora_do_ao_vivo"});
    expect(banco.presencas.has(chave("futuro", "bia"))).toBe(false);
  });

  it("GET fora do ao vivo devolve lista vazia", async () => {
    const res = await chamar("GET", "/roles/futuro/comboio", "ana");
    expect(res.status).toBe(200);
    const corpo = (await res.json()) as RespostaComboio;
    expect(corpo.status).toBe("agendado");
    expect(corpo.itens).toEqual([]);
  });
});

describe("comboio — compartilhar e posição", () => {
  it("liga, agenda a limpeza e desligar apaga a presença", async () => {
    const ligar = await compartilhar("bia");
    expect(ligar.status).toBe(200);
    expect(await ligar.json()).toMatchObject({compartilhando: true, intervaloEnvioSeg: 12});
    expect(espias.agendarLimpeza).toHaveBeenCalledTimes(1);
    expect(banco.presencas.has(chave("r1", "bia"))).toBe(true);

    const desligar = await chamar("POST", "/roles/r1/comboio/compartilhar", "bia", {ativo: false});
    expect(desligar.status).toBe(200);
    expect(banco.presencas.has(chave("r1", "bia"))).toBe(false);
  });

  it("posição sem compartilhar dá 409 nao_compartilhando", async () => {
    const res = await posicao("bia", -27);
    expect(res.status).toBe(409);
    expect(await res.json()).toMatchObject({codigo: "nao_compartilhando"});
  });

  it("posição a menos de 5 s da anterior dá 429; upsert não duplica", async () => {
    await compartilhar("bia");
    expect((await posicao("bia", -27)).status).toBe(204);
    expect((await posicao("bia", -27.001)).status).toBe(429);
    envelhecer("bia", 6000);
    expect((await posicao("bia", -27.002)).status).toBe(204);
    expect([...banco.presencas.keys()]).toEqual([chave("r1", "bia")]);
    expect(banco.presencas.get(chave("r1", "bia"))?.lat).toBe(-27.002);
  });

  it("body inválido dá 400", async () => {
    await compartilhar("bia");
    const res = await chamar("POST", "/roles/r1/comboio/posicao", "bia", {lat: "x"});
    expect(res.status).toBe(400);
  });
});

describe("comboio — GET", () => {
  it("quem não compartilha vê lista vazia; o líder vê todos com afastamento", async () => {
    await compartilhar("bia");
    await compartilhar("caio");
    await posicao("bia", -27);
    await posicao("caio", -27.05);

    const duda = (await (await chamar("GET", "/roles/r1/comboio", "duda")).json()) as RespostaComboio;
    expect(duda.itens).toEqual([]);
    expect(duda.eu).toEqual({compartilhando: false, souLider: false});

    const bia = (await (await chamar("GET", "/roles/r1/comboio", "bia")).json()) as RespostaComboio;
    expect(bia.itens.map((i) => i.uid).sort()).toEqual(["bia", "caio"]);
    expect(bia.itens[0]).not.toHaveProperty("afastado");

    const lider = (await (await chamar("GET", "/roles/r1/comboio", "ana")).json()) as RespostaComboio;
    expect(lider.eu.souLider).toBe(true);
    const caio = lider.itens.find((i) => i.uid === "caio");
    expect(caio).toMatchObject({afastado: true, estado: "ok", velocidadeKmh: 80});
    expect(caio?.distanciaVizinhoM).toBeGreaterThan(5000);
  });

  it("bloqueado não aparece", async () => {
    await compartilhar("bia");
    await compartilhar("caio");
    await posicao("bia", -27);
    await posicao("caio", -27.001);
    banco.bloqueios.set("bia", new Set(["caio"]));
    const corpo = (await (await chamar("GET", "/roles/r1/comboio", "bia")).json()) as RespostaComboio;
    expect(corpo.itens.map((i) => i.uid)).toEqual(["bia"]);
  });

  it("par piloto + mochilinha vira um ponto com acompanhante", async () => {
    banco.pares = [{pilotoId: "caio", mochilinhaId: "moch"}];
    for (const uid of ["bia", "caio", "moch"]) await compartilhar(uid);
    await posicao("bia", -27);
    await posicao("caio", -27.001);
    await posicao("moch", -27.3);
    const corpo = (await (await chamar("GET", "/roles/r1/comboio", "bia")).json()) as RespostaComboio;
    expect(corpo.itens.map((i) => i.uid).sort()).toEqual(["bia", "caio"]);
    const caio = corpo.itens.find((i) => i.uid === "caio");
    expect(caio?.acompanhante).toEqual({uid: "moch", nome: "moch", fotoUrl: ""});
    expect(caio?.lat).toBe(-27.001);
  });

  it("quem ligou e ainda não tem GPS vem em aguardandoSinal, sem ponto no mapa", async () => {
    await compartilhar("bia");
    await compartilhar("caio");
    await compartilhar("duda");
    await posicao("bia", -27);
    banco.bloqueios.set("bia", new Set(["duda"]));
    const corpo = (await (await chamar("GET", "/roles/r1/comboio", "bia")).json()) as RespostaComboio;
    expect(corpo.itens.map((i) => i.uid)).toEqual(["bia"]);
    expect(corpo.aguardandoSinal).toEqual([{uid: "caio", nome: "caio", fotoUrl: ""}]);

    await posicao("caio", -27.001);
    const depois = (await (await chamar("GET", "/roles/r1/comboio", "bia")).json()) as RespostaComboio;
    expect(depois.itens.map((i) => i.uid).sort()).toEqual(["bia", "caio"]);
    expect(depois.aguardandoSinal).toEqual([]);
  });

  it("ponto sem atualização há mais de 120 s vem sem_sinal", async () => {
    await compartilhar("bia");
    await posicao("bia", -27);
    envelhecer("bia", 130 * 1000);
    const corpo = (await (await chamar("GET", "/roles/r1/comboio", "bia")).json()) as RespostaComboio;
    expect(corpo.itens[0].estado).toBe("sem_sinal");
  });
});

describe("comboio — pausa (SPEC 088)", () => {
  it("pausado vem como pausado, sem afastado; a posição seguinte volta ao normal", async () => {
    await compartilhar("bia");
    await compartilhar("caio");
    await posicao("bia", -27);
    await posicao("caio", -27.05);

    const r = await chamar("POST", "/roles/r1/comboio/pausa", "caio", {pausado: true});
    expect(r.status).toBe(200);

    const lider = (await (await chamar("GET", "/roles/r1/comboio", "ana")).json()) as RespostaComboio;
    const caio = lider.itens.find((i) => i.uid === "caio");
    expect(caio).toMatchObject({estado: "pausado", afastado: false, lat: -27.05});

    envelhecer("caio", 10_000);
    await posicao("caio", -27.05);
    const depois = (await (await chamar("GET", "/roles/r1/comboio", "ana")).json()) as RespostaComboio;
    expect(depois.itens.find((i) => i.uid === "caio")).toMatchObject({estado: "ok", afastado: true});
  });

  it("body sem pausado dá 400; sem presença não cria nada", async () => {
    expect((await chamar("POST", "/roles/r1/comboio/pausa", "bia", {})).status).toBe(400);
    expect((await chamar("POST", "/roles/r1/comboio/pausa", "bia", {pausado: true})).status).toBe(200);
    expect(banco.presencas.has(chave("r1", "bia"))).toBe(false);
  });
});

describe("comboio — alerta ao líder", () => {
  it("1 push por episódio e no máximo 1 avaliação por minuto", async () => {
    for (const uid of ["bia", "duda", "caio"]) await compartilhar(uid);
    // 1ª avaliação roda na posição da bia (sozinha, nada a alertar); as outras esperam 1 min.
    await posicao("bia", -27);
    await posicao("duda", -27.001);
    await posicao("caio", -27.05);
    expect(espias.push).not.toHaveBeenCalled();

    // Libera a próxima avaliação.
    banco.ultimaAvaliacao.clear();
    envelhecer("caio", 6000);
    await posicao("caio", -27.05);
    expect(espias.push).toHaveBeenCalledTimes(1);
    expect(espias.push.mock.calls[0]).toEqual(["ana", "r1", "caio", "afastado", "caio"]);
    expect(banco.presencas.get(chave("r1", "caio"))?.alertaEnviadoEm).not.toBeNull();

    // Continua longe: mesma avaliação não repete o push.
    banco.ultimaAvaliacao.clear();
    envelhecer("caio", 6000);
    await posicao("caio", -27.05);
    expect(espias.push).toHaveBeenCalledTimes(1);

    // Volta ao grupo: episódio fecha. Afasta de novo: novo push.
    banco.ultimaAvaliacao.clear();
    envelhecer("caio", 6000);
    await posicao("caio", -27.001);
    expect(banco.presencas.get(chave("r1", "caio"))?.alertaEnviadoEm).toBeNull();
    banco.ultimaAvaliacao.clear();
    envelhecer("caio", 6000);
    await posicao("caio", -27.05);
    expect(espias.push).toHaveBeenCalledTimes(2);
  });

  it("sem liberar a trava de 1 min não avalia de novo", async () => {
    await compartilhar("bia");
    await compartilhar("caio");
    await posicao("bia", -27);
    envelhecer("bia", 6000);
    await posicao("caio", -27.05);
    envelhecer("caio", 6000);
    await posicao("caio", -27.05);
    expect(espias.push).not.toHaveBeenCalled();
  });

  it("líder com notificar = false não recebe push", async () => {
    banco.notificarLider = false;
    await compartilhar("bia");
    await compartilhar("caio");
    await posicao("bia", -27);
    banco.ultimaAvaliacao.clear();
    await posicao("caio", -27.05);
    expect(espias.push).not.toHaveBeenCalled();
    expect(banco.presencas.get(chave("r1", "caio"))?.alertaEnviadoEm).not.toBeNull();
  });
});

describe("comboio — limpeza", () => {
  it("tarefa de fim + 15 min apaga as presenças do rolê encerrado", async () => {
    await compartilhar("bia");
    banco.roles.set("r1", roleCom("r1", Date.now() - 14 * HORA));
    const res = await chamar("POST", "/interno/roles/r1/limpar-presenca", undefined, {roleId: "r1"});
    expect(res.status).toBe(200);
    expect(await res.json()).toEqual({removidas: 1});
    expect(banco.presencas.size).toBe(0);
  });

  it("tarefa velha com o rolê ainda ao vivo não apaga", async () => {
    await compartilhar("bia");
    const res = await chamar("POST", "/interno/roles/r1/limpar-presenca", undefined, {roleId: "r1"});
    expect(await res.json()).toEqual({ignorado: "rolê ainda não encerrou"});
    expect(banco.presencas.size).toBe(1);
  });
});
