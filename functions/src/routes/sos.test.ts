import type {AddressInfo} from "node:net";
import type {Server} from "node:http";
import express from "express";
import type {NextFunction, Request, Response} from "express";
import {afterAll, beforeAll, beforeEach, describe, expect, it, vi} from "vitest";
import type {Role} from "../types/role";
import type {PosicaoSos, Sos, SosCreate, SosResposta} from "../types/sos";

const banco = vi.hoisted(() => ({
  roles: new Map<string, Role>(),
  /** `${uid}_${roleId}` → {aceito, notificar} */
  vinculos: new Map<string, {aceito: boolean; notificar: boolean}>(),
  sos: new Map<string, Sos>(),
  respostas: new Map<string, SosResposta>(),
  bloqueios: new Map<string, Set<string>>(),
  presencas: new Map<string, Record<string, unknown>>(),
  configSos: {ativo: true} as Record<string, unknown> | null,
  seq: 0,
}));

const espias = vi.hoisted(() => ({
  sos: vi.fn(async (..._args: unknown[]) => undefined),
  sosResposta: vi.fn(async (..._args: unknown[]) => undefined),
}));

vi.mock("../lib/log", () => ({
  log: {info: vi.fn(), warn: vi.fn(), error: vi.fn()},
  erroDe: (e: unknown) => ({detalhe: String(e)}),
}));

vi.mock("../middleware/rate-limit", () => ({
  rateLimitAutenticado: (_req: Request, _res: Response, next: NextFunction) => next(),
  rateLimit: () => (_req: Request, _res: Response, next: NextFunction) => next(),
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

vi.mock("../lib/firebase-admin", () => ({
  firestore: {
    collection: () => ({
      doc: (id: string) => ({
        get: async () => ({
          exists: banco.presencas.has(id),
          data: () => banco.presencas.get(id),
        }),
      }),
    }),
  },
  adminAuth: {},
  adminStorage: {},
}));

vi.mock("../lib/config-role-ao-vivo", () => ({
  carregarConfigRoleAoVivo: async () => ({
    duracaoPadraoHoras: 12,
    inicioAntecipadoMaxMin: 60,
  }),
}));

vi.mock("../lib/notificacoes", () => ({
  notificarSos: espias.sos,
  notificarSosResposta: espias.sosResposta,
}));

const agoraIso = () => new Date().toISOString();

vi.mock("../repositories", () => ({
  configRepository: {ler: async () => banco.configSos},
  roleRepository: {
    buscarPorId: async (id: string) => {
      const role = banco.roles.get(id);
      return role ? structuredClone(role) : null;
    },
  },
  usuarioRepository: {
    buscarPorId: async (uid: string) => ({uid, nome: `${uid} Silva`, apelido: "", fotoUrl: ""}),
    buscarPorIds: async (uids: string[]) =>
      uids.map((uid) => ({uid, nome: `${uid} Silva`, apelido: "", fotoUrl: ""})),
  },
  usuarioRoleRepository: {
    buscarPorUsuarioERole: async (uid: string, roleId: string) => {
      const v = banco.vinculos.get(`${uid}_${roleId}`);
      return v ? {usuarioId: uid, roleId, ...v} : null;
    },
    listarConfirmadosDoRole: async (roleId: string) =>
      [...banco.vinculos.entries()]
        .filter(([k, v]) => k.endsWith(`_${roleId}`) && v.aceito)
        .map(([k, v]) => ({usuarioId: k.slice(0, -(roleId.length + 1)), roleId, ...v})),
  },
  bloqueioRepository: {
    setDoPar: async (uid: string) => new Set(banco.bloqueios.get(uid) ?? []),
  },
  sosRepository: {
    criar: async (d: SosCreate) => {
      banco.seq += 1;
      const sos: Sos = {
        id: `sos${banco.seq}`,
        roleId: d.roleId,
        usuarioId: d.usuarioId,
        tipo: d.tipo,
        mensagem: d.mensagem,
        lat: d.posicao?.lat ?? null,
        lng: d.posicao?.lng ?? null,
        precisaoM: d.posicao?.precisaoM ?? null,
        localizacaoEm: d.posicao ? d.posicao.em ?? agoraIso() : null,
        status: "aberto",
        resolvidoPor: null,
        resolvidoEm: null,
        ultimoEnvioEm: agoraIso(),
        envios: 1,
        createdAt: agoraIso(),
      };
      banco.sos.set(sos.id, sos);
      return structuredClone(sos);
    },
    buscarPorId: async (id: string) => {
      const s = banco.sos.get(id);
      return s ? structuredClone(s) : null;
    },
    listarDoUsuarioNoRole: async (roleId: string, uid: string) =>
      [...banco.sos.values()].filter((s) => s.roleId === roleId && s.usuarioId === uid),
    listarDoRole: async (roleId: string, status: string) =>
      [...banco.sos.values()].filter((s) => s.roleId === roleId && s.status === status),
    registrarReenvio: async (id: string, posicao: PosicaoSos | null) => {
      const s = banco.sos.get(id);
      if (!s) return null;
      s.envios += 1;
      s.ultimoEnvioEm = agoraIso();
      if (posicao) Object.assign(s, {lat: posicao.lat, lng: posicao.lng});
      return structuredClone(s);
    },
    resolver: async (id: string, por: string) => {
      const s = banco.sos.get(id);
      if (!s) return null;
      if (s.status === "resolvido") return {sos: structuredClone(s), mudou: false};
      Object.assign(s, {status: "resolvido", resolvidoPor: por, resolvidoEm: agoraIso()});
      return {sos: structuredClone(s), mudou: true};
    },
  },
  sosRespostaRepository: {
    registrarIndo: async (sos: {id: string; roleId: string}, uid: string) => {
      const id = `${sos.id}_${uid}`;
      const existe = banco.respostas.get(id);
      if (existe) return {resposta: existe, criada: false};
      const resposta: SosResposta = {
        id, sosId: sos.id, roleId: sos.roleId, usuarioId: uid, tipo: "indo", createdAt: agoraIso(),
      };
      banco.respostas.set(id, resposta);
      return {resposta, criada: true};
    },
    listarDosSos: async (ids: string[]) => {
      const mapa = new Map<string, SosResposta[]>();
      for (const r of banco.respostas.values()) {
        if (!ids.includes(r.sosId)) continue;
        mapa.set(r.sosId, [...(mapa.get(r.sosId) ?? []), r]);
      }
      return mapa;
    },
  },
}));

const {sosRolesRouter, sosRouter, limparCacheConfigSos} = await import("./sos");

const MIN = 60 * 1000;
const HORA = 60 * MIN;
const PONTO = {lat: -26.9189, lng: -49.0661, endereco: "Blumenau, SC", nome: "Posto"};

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
  criadorId: "lider",
  createdAt: agoraIso(),
  updatedAt: agoraIso(),
  ...extra,
});

let server: Server;
let base = "";

beforeAll(async () => {
  const app = express();
  app.use(express.json());
  app.use("/roles", sosRolesRouter);
  app.use("/sos", sosRouter);
  server = app.listen(0);
  await new Promise<void>((resolve) => server.once("listening", () => resolve()));
  base = `http://127.0.0.1:${(server.address() as AddressInfo).port}`;
});

afterAll(() => {
  server.close();
});

beforeEach(() => {
  banco.roles.clear();
  banco.vinculos.clear();
  banco.sos.clear();
  banco.respostas.clear();
  banco.bloqueios.clear();
  banco.presencas.clear();
  banco.configSos = {ativo: true};
  banco.seq = 0;
  limparCacheConfigSos();
  espias.sos.mockClear();
  espias.sosResposta.mockClear();
  // Rolê ao vivo (saiu há 1 h), líder + 3 aceitos + 1 pendente.
  banco.roles.set("r1", roleCom("r1", Date.now() - HORA));
  for (const uid of ["ana", "beto", "caio"]) {
    banco.vinculos.set(`${uid}_r1`, {aceito: true, notificar: uid !== "beto"});
  }
  banco.vinculos.set("pendente_r1", {aceito: false, notificar: true});
});

const chamar = async (metodo: string, caminho: string, body?: unknown, uid: string | null = "ana") => {
  const headers: Record<string, string> = {"Content-Type": "application/json"};
  if (uid) headers["x-uid"] = uid;
  const res = await fetch(`${base}${caminho}`, {
    method: metodo,
    headers,
    body: body === undefined ? undefined : JSON.stringify(body),
  });
  const texto = await res.text();
  return {status: res.status, json: texto ? JSON.parse(texto) : null};
};

const destinatariosDoPush = (): string[] => espias.sos.mock.calls.at(-1)?.[0] as string[];

describe("SOS3 — POST /roles/:id/sos", () => {
  it("flag desligada dá 404", async () => {
    banco.configSos = {ativo: false};
    expect((await chamar("POST", "/roles/r1/sos", {tipo: "acidente"})).status).toBe(404);
    expect((await chamar("GET", "/roles/r1/sos")).status).toBe(404);
  });

  it("não participante dá 403; fora do ao vivo dá 409; tipo inválido 400", async () => {
    expect((await chamar("POST", "/roles/r1/sos", {tipo: "acidente"}, "pendente")).status).toBe(403);
    expect((await chamar("POST", "/roles/r1/sos", {tipo: "acidente"}, "estranho")).status).toBe(403);
    banco.roles.set("r2", roleCom("r2", Date.now() + 5 * HORA));
    banco.vinculos.set("ana_r2", {aceito: true, notificar: true});
    expect((await chamar("POST", "/roles/r2/sos", {tipo: "acidente"})).status).toBe(409);
    expect((await chamar("POST", "/roles/r1/sos", {tipo: "incendio"})).status).toBe(400);
  });

  it("cria com posição, avisa aceitos + líder menos autor e bloqueados", async () => {
    banco.bloqueios.set("ana", new Set(["caio"]));
    const res = await chamar("POST", "/roles/r1/sos", {
      tipo: "pane_moto", mensagem: "  corrente   saiu ", lat: -26.9, lng: -49.06, precisaoM: 8,
    });
    expect(res.status).toBe(201);
    expect(res.json.reenviado).toBe(false);
    expect(res.json.sos).toMatchObject({
      tipo: "pane_moto", mensagem: "corrente saiu", lat: -26.9, status: "aberto", souAutor: true,
    });
    expect(res.json.sos.envios).toBeUndefined();
    // SOS5: beto tem notificar=false e mesmo assim recebe; autor não recebe.
    expect(destinatariosDoPush().sort()).toEqual(["beto", "lider"]);
    const dados = espias.sos.mock.calls[0][1] as {title: string; url: string};
    expect(dados.title).toBe("SOS de ana: Pane na moto");
    expect(dados.url).toBe(`/roles/r1/ao-vivo/sos/${res.json.sos.id}`);
  });

  it("sem posição no corpo usa a presença da 072; sem nenhuma, vai sem posição", async () => {
    banco.presencas.set("r1_ana", {lat: -26.5, lng: -49.2, precisaoM: 20, atualizadoEm: "2026-12-05T10:00:00.000Z"});
    const comPresenca = await chamar("POST", "/roles/r1/sos", {tipo: "perdido"});
    expect(comPresenca.json.sos).toMatchObject({lat: -26.5, lng: -49.2, localizacaoEm: "2026-12-05T10:00:00.000Z"});

    const semNada = await chamar("POST", "/roles/r1/sos", {tipo: "mal_estar"}, "beto");
    expect(semNada.status).toBe(201);
    expect(semNada.json.sos.lat).toBeNull();
    const dados = espias.sos.mock.calls.at(-1)?.[1] as {body: string};
    expect(dados.body).toContain("Localização indisponível");
  });

  it("segundo disparo em menos de 2 min dá 429 com retryEmSeg; depois reenvia o aberto", async () => {
    const primeiro = await chamar("POST", "/roles/r1/sos", {tipo: "acidente"});
    expect(primeiro.status).toBe(201);
    const segundo = await chamar("POST", "/roles/r1/sos", {tipo: "acidente"});
    expect(segundo.status).toBe(429);
    expect(segundo.json.retryEmSeg).toBeGreaterThan(100);
    expect(segundo.json.retryEmSeg).toBeLessThanOrEqual(120);

    banco.sos.get(primeiro.json.sos.id)!.ultimoEnvioEm = new Date(Date.now() - 3 * MIN).toISOString();
    const reenvio = await chamar("POST", "/roles/r1/sos", {tipo: "acidente"});
    expect(reenvio.status).toBe(200);
    expect(reenvio.json.reenviado).toBe(true);
    expect(reenvio.json.sos.id).toBe(primeiro.json.sos.id);
    expect(banco.sos.size).toBe(1);
    expect(espias.sos).toHaveBeenCalledTimes(2);
  });

  it("teto por rolê/usuário dá 429 sem retryEmSeg", async () => {
    banco.configSos = {ativo: true, maxPorRoleUsuario: 1};
    const primeiro = await chamar("POST", "/roles/r1/sos", {tipo: "acidente"});
    banco.sos.get(primeiro.json.sos.id)!.ultimoEnvioEm = new Date(Date.now() - 3 * MIN).toISOString();
    const segundo = await chamar("POST", "/roles/r1/sos", {tipo: "acidente"});
    expect(segundo.status).toBe(429);
    expect(segundo.json.retryEmSeg).toBeNull();
  });
});

describe("SOS3 — GET /roles/:id/sos", () => {
  it("lista abertos e resolvidos com quem está indo; esconde SOS de bloqueado", async () => {
    const criado = await chamar("POST", "/roles/r1/sos", {tipo: "acidente"});
    await chamar("POST", `/sos/${criado.json.sos.id}/indo`, undefined, "beto");
    const lista = await chamar("GET", "/roles/r1/sos", undefined, "lider");
    expect(lista.status).toBe(200);
    expect(lista.json.abertos).toHaveLength(1);
    expect(lista.json.abertos[0]).toMatchObject({possoResolver: true, souAutor: false, euEstouIndo: false});
    expect(lista.json.abertos[0].indo.map((p: {uid: string}) => p.uid)).toEqual(["beto"]);
    expect(lista.json.resolvidos).toEqual([]);

    banco.bloqueios.set("caio", new Set(["ana"]));
    const doCaio = await chamar("GET", "/roles/r1/sos", undefined, "caio");
    expect(doCaio.json.abertos).toHaveLength(0);
    expect((await chamar("GET", `/sos/${criado.json.sos.id}`, undefined, "caio")).status).toBe(404);
  });
});

describe("SOS4 — indo e resolver", () => {
  it("'Estou indo' duplicado não cria segunda resposta e avisa o autor uma vez", async () => {
    const criado = await chamar("POST", "/roles/r1/sos", {tipo: "acidente"});
    const id = criado.json.sos.id;
    const um = await chamar("POST", `/sos/${id}/indo`, undefined, "lider");
    expect(um.status).toBe(200);
    expect(um.json.criada).toBe(true);
    expect(um.json.sos.euEstouIndo).toBe(true);
    const dois = await chamar("POST", `/sos/${id}/indo`, undefined, "lider");
    expect(dois.json.criada).toBe(false);
    expect(banco.respostas.size).toBe(1);
    expect(espias.sosResposta).toHaveBeenCalledTimes(1);
    expect(espias.sosResposta.mock.calls[0][0]).toBe("ana");
    expect((espias.sosResposta.mock.calls[0][1] as {title: string}).title).toBe("lider está indo até você");

    expect((await chamar("POST", `/sos/${id}/indo`)).status).toBe(400);
    expect((await chamar("POST", `/sos/${id}/indo`, undefined, "pendente")).status).toBe(403);
  });

  it("sos_resposta respeita notificar=false do autor", async () => {
    const criado = await chamar("POST", "/roles/r1/sos", {tipo: "acidente"}, "beto");
    await chamar("POST", `/sos/${criado.json.sos.id}/indo`, undefined, "ana");
    expect(espias.sosResposta).not.toHaveBeenCalled();
    expect(banco.respostas.size).toBe(1);
  });

  it("só autor ou líder resolve; resolver de novo é idempotente; indo depois dá 409", async () => {
    const criado = await chamar("POST", "/roles/r1/sos", {tipo: "acidente"});
    const id = criado.json.sos.id;
    expect((await chamar("POST", `/sos/${id}/resolver`, undefined, "beto")).status).toBe(403);
    const lider = await chamar("POST", `/sos/${id}/resolver`, undefined, "lider");
    expect(lider.status).toBe(200);
    expect(lider.json).toMatchObject({mudou: true, sos: {status: "resolvido", resolvidoPor: "lider"}});
    const deNovo = await chamar("POST", `/sos/${id}/resolver`);
    expect(deNovo.json).toMatchObject({mudou: false, sos: {resolvidoPor: "lider"}});
    expect((await chamar("POST", `/sos/${id}/indo`, undefined, "caio")).status).toBe(409);
    expect((await chamar("POST", "/sos/naoexiste/resolver")).status).toBe(404);
  });
});
