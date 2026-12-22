import type {AddressInfo} from "node:net";
import type {Server} from "node:http";
import express from "express";
import type {NextFunction, Request, Response} from "express";
import {afterAll, beforeAll, beforeEach, describe, expect, it, vi} from "vitest";
import type {
  Conquista,
  ConquistaCreate,
  ConquistaUpdate,
  PassagemNova,
  PassagemTempoNova,
  UsuarioConquista,
} from "../types/conquista";
import type {RoleTelemetriaNovo} from "../types/role-telemetria";

const banco = vi.hoisted(() => ({
  conquistas: new Map<string, Conquista>(),
  carimbos: new Map<string, UsuarioConquista>(),
  usuarios: new Map<string, {admin: boolean; apelido?: string; fotoUrl?: string}>(),
  telemetrias: new Map<string, Record<string, unknown>>(),
  /** `seguidorId` → seguidos do mais antigo ao mais recente. */
  /** Membros ativos do único clube do teste (`clube-1`). */
  clube: new Set<string>(),
  falharConcessao: false,
  falharLimpeza: false,
  falharMedalhas: false,
  falharTrecho: false,
  relogio: 0,
}));

const agoraIso = (): string => {
  banco.relogio += 1000;
  return new Date(Date.UTC(2026, 10, 11) + banco.relogio).toISOString();
};

vi.mock("../lib/log", () => ({
  log: {info: vi.fn(), warn: vi.fn(), error: vi.fn()},
  erroDe: (e: unknown) => ({detalhe: String(e)}),
}));

vi.mock("../lib/firebase-admin", () => ({
  adminAuth: {deleteUser: vi.fn(async () => undefined)},
  firestore: {},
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

vi.mock("../lib/checkin-local", () => ({
  hidratarSelosSeVazio: async (_uid: string, selos: unknown[]) => selos,
}));

vi.mock("../lib/story-local", () => ({
  apagarStoriesDoUsuario: async () => undefined,
}));

vi.mock("../repositories", () => {
  const conquistaRepository = {
    listar: async () => [...banco.conquistas.values()],
    buscarPorId: async (id: string) => banco.conquistas.get(id) ?? null,
    criar: async (dados: ConquistaCreate) => {
      const c: Conquista = {
        id: `auto-${banco.conquistas.size + 1}`,
        ...dados,
        ativa: true,
        createdAt: agoraIso(),
        updatedAt: agoraIso(),
      };
      banco.conquistas.set(c.id, c);
      return c;
    },
    criarSeAusente: async (id: string, dados: ConquistaCreate) => {
      if (banco.conquistas.has(id)) return false;
      banco.conquistas.set(id, {
        id,
        ...dados,
        ativa: true,
        createdAt: agoraIso(),
        updatedAt: agoraIso(),
      });
      return true;
    },
    atualizar: async (id: string, dados: ConquistaUpdate) => {
      const atual = banco.conquistas.get(id);
      if (!atual) return null;
      const proximo = {...atual, ...dados, updatedAt: agoraIso()};
      banco.conquistas.set(id, proximo);
      return proximo;
    },
    registrarPassagem: async (p: PassagemNova) => {
      if (banco.falharConcessao) throw new Error("forçada");
      const id = `${p.usuarioId}_${p.conquistaId}`;
      const atual = banco.carimbos.get(id);
      const agora = agoraIso();
      if (!atual) {
        banco.carimbos.set(id, {
          id,
          ...p,
          primeiraVezEm: agora,
          recordeEm: agora,
          createdAt: agora,
          updatedAt: agora,
        });
        return "primeira";
      }
      if (p.velocidadeMaxKmh <= atual.velocidadeMaxKmh) return null;
      banco.carimbos.set(id, {
        ...atual,
        velocidadeMaxKmh: p.velocidadeMaxKmh,
        telemetriaId: p.telemetriaId,
        recordeEm: agora,
        updatedAt: agora,
      });
      return "recorde";
    },
    registrarPassagemTempo: async (p: PassagemTempoNova) => {
      if (banco.falharTrecho) throw new Error("forçada");
      const id = `${p.usuarioId}_${p.conquistaId}`;
      const atual = banco.carimbos.get(id);
      const agora = agoraIso();
      if (!atual) {
        banco.carimbos.set(id, {
          id,
          ...p,
          velocidadeMaxKmh: 0,
          primeiraVezEm: agora,
          recordeEm: agora,
          createdAt: agora,
          updatedAt: agora,
        });
        return "primeira";
      }
      if (p.tempoSegundos >= (atual.tempoSegundos ?? Infinity)) return null;
      banco.carimbos.set(id, {
        ...atual,
        tempoSegundos: p.tempoSegundos,
        velocidadeMediaKmh: p.velocidadeMediaKmh,
        telemetriaId: p.telemetriaId,
        recordeEm: agora,
        updatedAt: agora,
      });
      return "recorde";
    },
    listarPorUsuario: async (uid: string) =>
      [...banco.carimbos.values()]
        .filter((c) => c.usuarioId === uid)
        .sort((a, b) => a.primeiraVezEm.localeCompare(b.primeiraVezEm)),
    buscarCarimbos: async (uids: string[], conquistaId: string) =>
      uids.flatMap((uid) => {
        const c = banco.carimbos.get(`${uid}_${conquistaId}`);
        return c ? [c] : [];
      }),
    listarCarimbosDaConquista: async (conquistaId: string, limite: number) =>
      [...banco.carimbos.values()]
        .filter((c) => c.conquistaId === conquistaId)
        .slice(0, limite),
    limparPorUsuario: async (uid: string) => {
      if (banco.falharLimpeza) throw new Error("forçada");
      for (const [id, c] of banco.carimbos) {
        if (c.usuarioId === uid) banco.carimbos.delete(id);
      }
    },
  };
  let telemetrias = 0;
  const usuario = (uid: string) => ({
    uid,
    nome: "Piloto Teste",
    apelido: banco.usuarios.get(uid)?.apelido ?? "teste",
    moto: "XRE",
    tipoMoto: null,
    pilotagem: "moderada",
    fotoUrl: banco.usuarios.get(uid)?.fotoUrl ?? "",
    cidade: "",
    garupaFrequente: false,
    admin: banco.usuarios.get(uid)?.admin ?? false,
    locaisVisitadosUnicos: 0,
    selos: [],
    seguindo: 0,
    seguidores: 0,
    createdAt: "2026-01-01T00:00:00.000Z",
  });
  return {
    conquistaRepository,
    roleTelemetriaRepository: {
      criar: async (dados: RoleTelemetriaNovo) => {
        telemetrias += 1;
        const doc = {
          id: `tele-${telemetrias}`,
          ...dados,
          medalhas: [],
          createdAt: agoraIso(),
          updatedAt: agoraIso(),
        };
        banco.telemetrias.set(doc.id, doc);
        return {...doc};
      },
      buscarPorId: async (id: string) => {
        const doc = banco.telemetrias.get(id);
        return doc ? {...doc} : null;
      },
      listarPorUsuario: async (uid: string) =>
        [...banco.telemetrias.values()]
          .filter((t) => t.usuarioId === uid)
          .map((t) => {
            const resumo = {...t};
            delete resumo.tracado;
            delete resumo.medalhas;
            return resumo;
          }),
      atualizarMedalhas: async (id: string, medalhas: unknown[]) => {
        if (banco.falharMedalhas) throw new Error("forçada");
        const doc = banco.telemetrias.get(id);
        if (doc) doc.medalhas = medalhas;
      },
    },
    telemetriaSessaoRepository: {},
    bloqueioRepository: {
      setDoPar: async () => new Set<string>(),
      existe: async () => false,
    },
    usuarioRepository: {
      buscarPorId: async (uid: string) =>
        banco.usuarios.has(uid) ? usuario(uid) : null,
      buscarPorIds: async (uids: string[]) =>
        uids.filter((uid) => banco.usuarios.has(uid)).map(usuario),
      lerCamposBusca: async () => null,
      remover: async (uid: string) => {
        banco.usuarios.delete(uid);
      },
    },
    seguirRepository: {
      vinculosCom: async () => new Map(),
      limparPorUsuario: async () => undefined,
    },
    motoclubeRepository: {
      membrosAtivosDoUsuario: async (uid: string) =>
        banco.clube.has(uid) ? [{motoclubeId: "clube-1", usuarioId: uid}] : [],
      buscarPorIds: async (ids: string[]) =>
        ids.includes("clube-1") ?
          [{id: "clube-1", slug: "clube-um", nome: "Clube Um", sigla: "CU", tipo: "motoclube", status: "ativo"}] :
          [],
      listarMembrosAtivos: async () =>
        [...banco.clube].map((uid) => ({motoclubeId: "clube-1", usuarioId: uid})),
    },
    dispositivoRepository: {removerPorUid: async () => undefined},
    conviteEventoRepository: {limparPorUsuario: async () => undefined},
    postFotoRepository: {
      contarPorUsuario: async () => 0,
      limparPorUsuario: async () => [],
    },
    localRepository: {listarPorDono: async () => []},
    roleRepository: {},
    usuarioRoleRepository: {},
    historicoOcultoRepository: {},
  };
});

const {conquistasRouter} = await import("./conquistas");
const {telemetriaRouter} = await import("./telemetria");
const {perfilRouter} = await import("./perfil");
const {usuariosRouter} = await import("./usuarios");
const {codificarPolyline} = await import("../lib/tracado");

let server: Server;
let base = "";

beforeAll(async () => {
  const app = express();
  app.use(express.json());
  app.use("/conquistas", conquistasRouter);
  app.use("/telemetria", telemetriaRouter);
  app.use("/perfil", perfilRouter);
  app.use("/usuarios", usuariosRouter);
  server = app.listen(0);
  await new Promise((ok) => server.once("listening", ok));
  base = `http://127.0.0.1:${(server.address() as AddressInfo).port}`;
});

afterAll(() => {
  server.close();
});

beforeEach(() => {
  banco.conquistas.clear();
  banco.carimbos.clear();
  banco.usuarios.clear();
  banco.usuarios.set("admin1", {admin: true});
  banco.usuarios.set("piloto", {admin: false});
  banco.telemetrias.clear();
  banco.clube.clear();
  banco.falharConcessao = false;
  banco.falharLimpeza = false;
  banco.falharMedalhas = false;
  banco.falharTrecho = false;
});

const chamar = async (
  metodo: string,
  caminho: string,
  uid: string | null,
  body?: unknown,
): Promise<{status: number; json: Record<string, unknown>}> => {
  const headers: Record<string, string> = {"Content-Type": "application/json"};
  if (uid) headers["x-uid"] = uid;
  const res = await fetch(`${base}${caminho}`, {
    method: metodo,
    headers,
    body: body === undefined ? undefined : JSON.stringify(body),
  });
  const ehJson = res.headers.get("content-type")?.includes("json");
  return {status: res.status, json: ehJson ? await res.json() : {}};
};

const itens = (json: Record<string, unknown>) =>
  json.itens as Record<string, unknown>[];

const sul = {lat: -27.6, lng: -48.6};

describe("CQ2 — catálogo", () => {
  it("GET /admin na base vazia cria os três pontos e não os recria", async () => {
    const primeira = await chamar("GET", "/conquistas/admin", "admin1");
    expect(primeira.status).toBe(200);
    expect(itens(primeira.json).map((i) => i.id).sort()).toEqual([
      "morro-da-igreja",
      "serra-corvo-branco",
      "serra-rio-do-rastro",
    ]);
    await chamar("PATCH", "/conquistas/morro-da-igreja", "admin1", {lat: -28.13});
    const segunda = await chamar("GET", "/conquistas/admin", "admin1");
    expect(itens(segunda.json)).toHaveLength(3);
    const morro = itens(segunda.json).find((i) => i.id === "morro-da-igreja");
    expect(morro?.lat).toBe(-28.13);
  });

  it("GET / do piloto devolve só ativas, sem ativa e sem criadorId", async () => {
    await chamar("GET", "/conquistas/admin", "admin1");
    const res = await chamar("GET", "/conquistas", "piloto");
    expect(res.status).toBe(200);
    expect(itens(res.json)).toHaveLength(3);
    for (const item of itens(res.json)) {
      expect(Object.keys(item).sort()).toEqual(["id", "lat", "lng", "nome", "raioMetros"]);
    }
    expect(itens(res.json).map((i) => i.nome)).toEqual([
      "Morro da Igreja",
      "Serra do Corvo Branco",
      "Serra do Rio do Rastro",
    ]);
  });

  it("piloto comum não roda seed nem cria", async () => {
    expect((await chamar("GET", "/conquistas/admin", "piloto")).status).toBe(403);
    const post = await chamar("POST", "/conquistas", "piloto", {
      nome: "Mirante",
      ...sul,
      raioMetros: 500,
    });
    expect(post.status).toBe(403);
    expect(post.json.erro).toBe("Apenas administradores");
    expect(banco.conquistas.size).toBe(0);
  });

  it("sem token responde 401", async () => {
    expect((await chamar("GET", "/conquistas", null)).status).toBe(401);
  });

  it("POST válido responde 201 com o item admin", async () => {
    const res = await chamar("POST", "/conquistas", "admin1", {
      nome: "  Serra   do Faxinal ",
      ...sul,
      raioMetros: 650,
    });
    expect(res.status).toBe(201);
    expect(res.json).toEqual({
      id: "auto-1",
      nome: "Serra do Faxinal",
      ...sul,
      raioMetros: 650,
      tipo: "pino",
      ativa: true,
    });
    expect(banco.conquistas.get("auto-1")?.criadorId).toBe("admin1");
  });

  it("nome repetido, raio 100, raio 2050 e pino fora do Sul são recusados", async () => {
    await chamar("GET", "/conquistas/admin", "admin1");
    const casos: [Record<string, unknown>, number][] = [
      [{nome: "morro da IGREJA", ...sul, raioMetros: 500}, 409],
      [{nome: "Ponto A", ...sul, raioMetros: 100}, 400],
      [{nome: "Ponto A", ...sul, raioMetros: 2050}, 400],
      [{nome: "Ponto A", ...sul, raioMetros: 525}, 400],
      [{nome: "Ponto A", lat: -23.55, lng: -46.63, raioMetros: 500}, 400],
      [{nome: "PA", ...sul, raioMetros: 500}, 400],
    ];
    for (const [body, status] of casos) {
      const res = await chamar("POST", "/conquistas", "admin1", body);
      expect(res.status, JSON.stringify(body)).toBe(status);
    }
    const fora = await chamar("POST", "/conquistas", "admin1", {
      nome: "Paulista",
      lat: -23.55,
      lng: -46.63,
      raioMetros: 500,
    });
    expect(fora.json.erro).toBe("Só cadastramos pontos em SC, PR e RS");
  });

  it("PATCH move pino e raio; ativa false tira do piloto e mantém no admin", async () => {
    await chamar("GET", "/conquistas/admin", "admin1");
    const movida = await chamar("PATCH", "/conquistas/serra-corvo-branco", "admin1", {
      lat: -28.06,
      lng: -49.37,
      raioMetros: 800,
    });
    expect(movida.status).toBe(200);
    expect(movida.json).toMatchObject({lat: -28.06, lng: -49.37, raioMetros: 800});

    const arquivada = await chamar("PATCH", "/conquistas/serra-corvo-branco", "admin1", {
      ativa: false,
    });
    expect(arquivada.json.ativa).toBe(false);
    const piloto = await chamar("GET", "/conquistas", "piloto");
    expect(itens(piloto.json).map((i) => i.id)).not.toContain("serra-corvo-branco");
    const admin = await chamar("GET", "/conquistas/admin", "admin1");
    expect(itens(admin.json).find((i) => i.id === "serra-corvo-branco")?.ativa).toBe(false);
  });

  it("PATCH: 404, 409 com outro doc, 400 fora do Sul", async () => {
    await chamar("GET", "/conquistas/admin", "admin1");
    expect((await chamar("PATCH", "/conquistas/nada", "admin1", {ativa: true})).status)
      .toBe(404);
    expect((await chamar("PATCH", "/conquistas/morro-da-igreja", "admin1", {
      nome: "Serra do Rio do Rastro",
    })).status).toBe(409);
    expect((await chamar("PATCH", "/conquistas/morro-da-igreja", "admin1", {
      nome: "Morro da Igreja",
    })).status).toBe(200);
    expect((await chamar("PATCH", "/conquistas/morro-da-igreja", "admin1", {
      lng: -46,
    })).status).toBe(400);
  });

  it("não existe rota de delete", async () => {
    await chamar("GET", "/conquistas/admin", "admin1");
    const res = await chamar("DELETE", "/conquistas/morro-da-igreja", "admin1");
    expect(res.status).toBe(404);
    expect(banco.conquistas.has("morro-da-igreja")).toBe(true);
  });
});

const METROS_POR_GRAU = (6371 * 1000 * Math.PI) / 180;
const rastro = {lat: -28.399, lng: -49.5478};
const inicio = Date.parse("2026-11-11T13:00:00.000Z");

const passagem = (speedMs: number, inicioMs = inicio + 60_000) =>
  Array.from({length: 6}, (_, i) => ({
    lat: rastro.lat + (i * 2 * speedMs) / METROS_POR_GRAU,
    lng: rastro.lng,
    t: inicioMs + i * 2000,
    speed: speedMs,
    accuracy: 5,
    provider: "gps",
  }));

const bodyPasseio = (amostras?: unknown, tracadoOk = true) => ({
  velocidadeMaxKmh: 60,
  velocidadeMediaKmh: 40,
  distanciaKm: 12,
  tempoSegundos: 1800,
  tempoMovimentoSegundos: 1500,
  iniciadoEm: new Date(inicio).toISOString(),
  encerradoEm: new Date(inicio + 1_800_000).toISOString(),
  pontoInicio: {lat: rastro.lat - 0.05, lng: rastro.lng, nome: "", endereco: ""},
  pontoFim: {lat: rastro.lat + 0.05, lng: rastro.lng, nome: "", endereco: ""},
  tracado: tracadoOk ?
    codificarPolyline([
      {lat: rastro.lat - 0.05, lng: rastro.lng},
      {lat: rastro.lat + 0.05, lng: rastro.lng},
    ]) :
    "",
  ...(amostras === undefined ? {} : {amostras}),
});

const amostraRastro = (speedMs: number) => [
  {conquistaId: "serra-rio-do-rastro", pontos: passagem(speedMs)},
];

describe("CQ3 — concessão no POST /telemetria", () => {
  beforeEach(async () => {
    await chamar("GET", "/conquistas/admin", "admin1");
  });

  it("sem amostras responde 201 como hoje, com conquistas []", async () => {
    const res = await chamar("POST", "/telemetria", "piloto", bodyPasseio());
    expect(res.status).toBe(201);
    expect(res.json.id).toBe("tele-1");
    expect(res.json.conquistas).toEqual([]);
  });

  it("primeira passagem cria o carimbo com uma casa", async () => {
    const res = await chamar("POST", "/telemetria", "piloto", bodyPasseio(amostraRastro(10)));
    expect(res.status).toBe(201);
    expect(res.json.conquistas).toEqual([{
      id: "serra-rio-do-rastro",
      nome: "Serra do Rio do Rastro",
      velocidadeMaxKmh: 36,
      novidade: "primeira",
    }]);
    const doc = banco.carimbos.get("piloto_serra-rio-do-rastro");
    expect(doc).toMatchObject({velocidadeMaxKmh: 36, telemetriaId: res.json.id});
    expect(doc?.primeiraVezEm).toBe(doc?.recordeEm);
  });

  it("passagem mais rápida sobe o recorde; igual ou mais lenta não escreve", async () => {
    await chamar("POST", "/telemetria", "piloto", bodyPasseio(amostraRastro(10)));
    const primeira = {...banco.carimbos.get("piloto_serra-rio-do-rastro")};

    const recorde = await chamar("POST", "/telemetria", "piloto", bodyPasseio(amostraRastro(11)));
    expect(recorde.json.conquistas).toEqual([
      expect.objectContaining({novidade: "recorde", velocidadeMaxKmh: 39.6}),
    ]);
    const depois = banco.carimbos.get("piloto_serra-rio-do-rastro");
    expect(depois?.primeiraVezEm).toBe(primeira.primeiraVezEm);
    expect(depois?.recordeEm).not.toBe(primeira.recordeEm);
    expect(depois?.telemetriaId).toBe(recorde.json.id);

    const congelado = {...depois};
    for (const speed of [11, 10]) {
      const res = await chamar("POST", "/telemetria", "piloto", bodyPasseio(amostraRastro(speed)));
      expect(res.status).toBe(201);
      expect(res.json.conquistas).toEqual([]);
    }
    expect(banco.carimbos.get("piloto_serra-rio-do-rastro")).toEqual(congelado);
  });

  it("arquivada, id inventado ou traçado vazio não criam doc", async () => {
    await chamar("PATCH", "/conquistas/serra-rio-do-rastro", "admin1", {ativa: false});
    await chamar("POST", "/telemetria", "piloto", bodyPasseio(amostraRastro(10)));
    await chamar("PATCH", "/conquistas/serra-rio-do-rastro", "admin1", {ativa: true});
    await chamar("POST", "/telemetria", "piloto", bodyPasseio([
      {conquistaId: "inventada", pontos: passagem(10)},
    ]));
    await chamar("POST", "/telemetria", "piloto", bodyPasseio(amostraRastro(10), false));
    expect(banco.carimbos.size).toBe(0);
  });

  it("amostras com tipo errado não derrubam o 201", async () => {
    const lixos = [
      "texto",
      42,
      {conquistaId: "serra-rio-do-rastro"},
      [null, 3, "x", {conquistaId: 9, pontos: []}],
      [{conquistaId: "serra-rio-do-rastro", pontos: [{lat: "a", lng: 1, t: "b"}]}],
    ];
    for (const amostras of lixos) {
      const res = await chamar("POST", "/telemetria", "piloto", bodyPasseio(amostras));
      expect(res.status).toBe(201);
      expect(res.json.conquistas).toEqual([]);
    }
  });

  it("exceção forçada na concessão devolve 201 e conquistas []", async () => {
    banco.falharConcessao = true;
    const res = await chamar("POST", "/telemetria", "piloto", bodyPasseio(amostraRastro(10)));
    expect(res.status).toBe(201);
    expect(res.json.id).toBeTruthy();
    expect(res.json.conquistas).toEqual([]);
  });

  it("body do passeio inválido continua 400", async () => {
    const res = await chamar("POST", "/telemetria", "piloto", {
      ...bodyPasseio(amostraRastro(10)),
      distanciaKm: -1,
    });
    expect(res.status).toBe(400);
  });
});

describe("CQ4 — perfil e conta", () => {
  beforeEach(async () => {
    await chamar("GET", "/conquistas/admin", "admin1");
    await chamar("POST", "/telemetria", "piloto", bodyPasseio(amostraRastro(10)));
  });

  it("GET /perfil traz a velocidade; GET /usuarios/:uid não, nem para o próprio uid", async () => {
    const proprio = await chamar("GET", "/perfil", "piloto");
    expect(proprio.json.conquistas).toEqual([
      {
        id: "serra-rio-do-rastro",
        nome: "Serra do Rio do Rastro",
        tipo: "pino",
        velocidadeMaxKmh: 36,
      },
    ]);
    for (const quem of ["piloto", "admin1"]) {
      const publico = await chamar("GET", "/usuarios/piloto", quem);
      expect(publico.json.conquistas).toEqual([
        {id: "serra-rio-do-rastro", nome: "Serra do Rio do Rastro", tipo: "pino"},
      ]);
    }
  });

  it("renomear acompanha; arquivar mantém o carimbo; sumida sai", async () => {
    await chamar("PATCH", "/conquistas/serra-rio-do-rastro", "admin1", {
      nome: "Rio do Rastro",
      ativa: false,
    });
    const proprio = await chamar("GET", "/perfil", "piloto");
    expect((proprio.json.conquistas as {nome: string}[])[0]?.nome).toBe("Rio do Rastro");
    const publico = await chamar("GET", "/usuarios/piloto", "admin1");
    expect((publico.json.conquistas as {nome: string}[])[0]?.nome).toBe("Rio do Rastro");

    banco.conquistas.delete("serra-rio-do-rastro");
    expect((await chamar("GET", "/perfil", "piloto")).json.conquistas).toEqual([]);
  });

  it("ordem é primeiraVezEm crescente", async () => {
    await chamar("POST", "/telemetria", "piloto", {
      ...bodyPasseio(),
      amostras: [{
        conquistaId: "morro-da-igreja",
        pontos: passagem(10).map((p) => ({
          ...p,
          lat: p.lat - rastro.lat + -28.1258,
          lng: -49.4808,
        })),
      }],
      tracado: codificarPolyline([
        {lat: -28.2, lng: -49.4808},
        {lat: -28.0, lng: -49.4808},
      ]),
    });
    const proprio = await chamar("GET", "/perfil", "piloto");
    expect((proprio.json.conquistas as {id: string}[]).map((c) => c.id)).toEqual([
      "serra-rio-do-rastro",
      "morro-da-igreja",
    ]);
  });

  it("DELETE /perfil apaga os carimbos; falha na limpeza ainda dá 204", async () => {
    const res = await chamar("DELETE", "/perfil", "piloto");
    expect(res.status).toBe(204);
    expect(banco.carimbos.size).toBe(0);
    expect(banco.conquistas.size).toBe(3);

    banco.usuarios.set("piloto", {admin: false});
    await chamar("POST", "/telemetria", "piloto", bodyPasseio(amostraRastro(10)));
    banco.falharLimpeza = true;
    expect((await chamar("DELETE", "/perfil", "piloto")).status).toBe(204);
  });
});

const medalhasDoDoc = (id: unknown) =>
  banco.telemetrias.get(String(id))?.medalhas as Record<string, unknown>[] | undefined;

describe("MD1 — gravar a medalha", () => {
  beforeEach(async () => {
    await chamar("GET", "/conquistas/admin", "admin1");
  });

  it("primeira vez grava medalha com nome, coordenada e uma casa", async () => {
    const res = await chamar("POST", "/telemetria", "piloto", bodyPasseio(amostraRastro(10)));
    expect(res.status).toBe(201);
    expect(medalhasDoDoc(res.json.id)).toEqual([{
      conquistaId: "serra-rio-do-rastro",
      nome: "Serra do Rio do Rastro",
      lat: rastro.lat,
      lng: rastro.lng,
      velocidadeMaxKmh: 36,
      novidade: "primeira",
    }]);
    expect(res.json).not.toHaveProperty("medalhas");
  });

  it("recorde e passagem; a passagem guarda a velocidade do passeio e não mexe no carimbo",
    async () => {
      await chamar("POST", "/telemetria", "piloto", bodyPasseio(amostraRastro(10)));
      const recorde = await chamar(
        "POST", "/telemetria", "piloto", bodyPasseio(amostraRastro(11)),
      );
      expect(medalhasDoDoc(recorde.json.id)?.[0]).toMatchObject({
        novidade: "recorde",
        velocidadeMaxKmh: 39.6,
      });
      const carimbo = {...banco.carimbos.get("piloto_serra-rio-do-rastro")};

      const lenta = await chamar("POST", "/telemetria", "piloto", bodyPasseio(amostraRastro(10)));
      expect(lenta.status).toBe(201);
      expect(lenta.json.conquistas).toEqual([]);
      expect(medalhasDoDoc(lenta.json.id)).toEqual([
        expect.objectContaining({novidade: "passagem", velocidadeMaxKmh: 36}),
      ]);
      expect(banco.carimbos.get("piloto_serra-rio-do-rastro")).toEqual(carimbo);
    });

  it("sem amostras o doc fica com medalhas [] e o 201 mantém o contrato", async () => {
    const res = await chamar("POST", "/telemetria", "piloto", bodyPasseio());
    expect(res.json.conquistas).toEqual([]);
    expect(res.json).not.toHaveProperty("medalhas");
    expect(medalhasDoDoc(res.json.id)).toEqual([]);
  });

  it("mover e renomear o pino depois não reescreve a medalha", async () => {
    const res = await chamar("POST", "/telemetria", "piloto", bodyPasseio(amostraRastro(10)));
    await chamar("PATCH", "/conquistas/serra-rio-do-rastro", "admin1", {
      lat: -28.41,
      nome: "Rio do Rastro",
    });
    expect(medalhasDoDoc(res.json.id)?.[0]).toMatchObject({
      lat: rastro.lat,
      nome: "Serra do Rio do Rastro",
    });
  });

  it("falha no update das medalhas ainda dá 201 e mantém o carimbo", async () => {
    banco.falharMedalhas = true;
    const res = await chamar("POST", "/telemetria", "piloto", bodyPasseio(amostraRastro(10)));
    expect(res.status).toBe(201);
    expect(res.json.conquistas).toEqual([expect.objectContaining({novidade: "primeira"})]);
    expect(banco.carimbos.has("piloto_serra-rio-do-rastro")).toBe(true);
    expect(medalhasDoDoc(res.json.id)).toEqual([]);
  });
});

describe("MD2 — leitura do passeio", () => {
  let publicoId = "";
  let privadoId = "";

  beforeEach(async () => {
    await chamar("GET", "/conquistas/admin", "admin1");
    publicoId = String((await chamar("POST", "/telemetria", "piloto", {
      ...bodyPasseio(amostraRastro(10)),
      publica: true,
    })).json.id);
    privadoId = String((await chamar("POST", "/telemetria", "piloto", {
      ...bodyPasseio(amostraRastro(11)),
      publica: false,
    })).json.id);
  });

  it("lista não traz medalhas", async () => {
    const res = await chamar("GET", "/telemetria", "piloto");
    for (const item of res.json as unknown as Record<string, unknown>[]) {
      expect(item).not.toHaveProperty("medalhas");
    }
  });

  it("dono recebe a velocidade; outro piloto recebe só nome, coordenada e novidade", async () => {
    const dono = await chamar("GET", `/telemetria/${publicoId}`, "piloto");
    expect((dono.json.medalhas as unknown[])[0]).toMatchObject({velocidadeMaxKmh: 36});

    const outro = await chamar("GET", `/telemetria/${publicoId}`, "admin1");
    expect(outro.json.medalhas).toEqual([{
      conquistaId: "serra-rio-do-rastro",
      nome: "Serra do Rio do Rastro",
      lat: rastro.lat,
      lng: rastro.lng,
      novidade: "primeira",
    }]);
  });

  it("privado continua 404 para quem não é o dono", async () => {
    expect((await chamar("GET", `/telemetria/${privadoId}`, "admin1")).status).toBe(404);
    expect((await chamar("GET", `/telemetria/${privadoId}`, "piloto")).status).toBe(200);
  });

  it("doc antigo sem o campo devolve medalhas []", async () => {
    delete banco.telemetrias.get(publicoId)?.medalhas;
    const res = await chamar("GET", `/telemetria/${publicoId}`, "admin1");
    expect(res.json.medalhas).toEqual([]);
  });
});

const carimbar = (uid: string, velocidadeMaxKmh: number, recordeEm: string) => {
  const id = `${uid}_serra-rio-do-rastro`;
  banco.carimbos.set(id, {
    id,
    usuarioId: uid,
    conquistaId: "serra-rio-do-rastro",
    velocidadeMaxKmh,
    telemetriaId: `t-${uid}`,
    primeiraVezEm: recordeEm,
    recordeEm,
    createdAt: recordeEm,
    updatedAt: recordeEm,
  });
};

const ranking = (uid: string, id = "serra-rio-do-rastro") =>
  chamar("GET", `/conquistas/${id}/ranking`, uid);

describe("RK1 — placar", () => {
  beforeEach(async () => {
    await chamar("GET", "/conquistas/admin", "admin1");
    for (const uid of ["a", "b", "c"]) {
      banco.usuarios.set(uid, {admin: false, apelido: uid.toUpperCase()});
    }
  });

  it("sem o doc da conquista responde 404", async () => {
    const res = await ranking("a", "inexistente");
    expect(res.status).toBe(404);
    expect(res.json.erro).toBe("Conquista não encontrada");
  });

  it("arquivada responde 200 com o nome atual", async () => {
    await chamar("PATCH", "/conquistas/serra-rio-do-rastro", "admin1", {
      ativa: false,
      nome: "Rio do Rastro",
    });
    const res = await ranking("a");
    expect(res.status).toBe(200);
    expect(res.json.conquista).toEqual({
      id: "serra-rio-do-rastro",
      nome: "Rio do Rastro",
      tipo: "pino",
    });
    expect(res.json.teto).toBe(1000);
  });

  it("só os membros do clube; quem não é membro não entra", async () => {
    banco.clube.add("a");
    banco.clube.add("b");
    carimbar("a", 50, "2026-11-01T10:00:00.000Z");
    carimbar("b", 70.25, "2026-11-02T10:00:00.000Z");
    carimbar("c", 90, "2026-11-03T10:00:00.000Z");

    const deA = await ranking("a");
    expect(deA.json.clube).toMatchObject({id: "clube-1", nome: "Clube Um", tipo: "motoclube"});
    expect(itens(deA.json)).toEqual([
      {posicao: 1, uid: "b", apelido: "B", fotoUrl: "", velocidadeMaxKmh: 70.3, eu: false},
      {posicao: 2, uid: "a", apelido: "A", fotoUrl: "", velocidadeMaxKmh: 50, eu: true},
    ]);
  });

  it("não precisa seguir o membro; quem está fora do clube pedido leva 403", async () => {
    banco.clube.add("a");
    banco.clube.add("b");
    carimbar("b", 40, "2026-11-01T10:00:00.000Z");
    const res = await chamar("GET", "/conquistas/serra-rio-do-rastro/ranking?clube=clube-1", "a");
    expect(itens(res.json).map((i) => i.uid)).toEqual(["b", "a"]);
    const fora = await chamar("GET", "/conquistas/serra-rio-do-rastro/ranking?clube=clube-1", "c");
    expect(fora.status).toBe(403);
  });

  it("sem clube nenhum: placar vazio com clube nulo", async () => {
    const res = await ranking("a");
    expect(res.status).toBe(200);
    expect(res.json.clube).toBeNull();
    expect(res.json.clubes).toEqual([]);
    expect(itens(res.json).map((i) => i.uid)).toEqual(["a"]);
  });

  it("empate na casa decimal: recordeEm mais antigo vem antes", async () => {
    banco.clube = new Set(["a", "b", "c"]);
    carimbar("b", 60, "2026-11-05T10:00:00.000Z");
    carimbar("c", 60, "2026-11-04T10:00:00.000Z");
    const res = await ranking("a");
    expect(itens(res.json).map((i) => [i.uid, i.posicao])).toEqual([
      ["c", 1],
      ["b", 2],
      ["a", null],
    ]);
  });

  it("token sem carimbo fecha a lista sem posição e sem número", async () => {
    banco.clube.add("a");
    const res = await ranking("a");
    expect(itens(res.json)).toEqual([
      {posicao: null, uid: "a", apelido: "A", fotoUrl: "", velocidadeMaxKmh: null, eu: true},
    ]);
  });

  it("uid sem doc em users não vira linha", async () => {
    banco.clube = new Set(["a", "b", "fantasma"]);
    carimbar("b", 40, "2026-11-01T10:00:00.000Z");
    carimbar("fantasma", 99, "2026-11-01T10:00:00.000Z");
    const res = await ranking("a");
    expect(itens(res.json).map((i) => i.uid)).toEqual(["b", "a"]);
  });

  it("GET /usuarios/:uid continua sem velocidade nas conquistas", async () => {
    carimbar("b", 40, "2026-11-01T10:00:00.000Z");
    const publico = await chamar("GET", "/usuarios/b", "a");
    expect(publico.json.conquistas).toEqual([
      {id: "serra-rio-do-rastro", nome: "Serra do Rio do Rastro", tipo: "pino"},
    ]);
  });
});

describe("TR — trecho A→B por tempo (SPEC 077)", () => {
  const A = {lat: rastro.lat - 0.03, lng: rastro.lng};
  const B = {lat: rastro.lat + 0.03, lng: rastro.lng};

  const criarTrecho = async (extra: Record<string, unknown> = {}) => {
    const res = await chamar("POST", "/conquistas", "admin1", {
      nome: "Subida do Rastro",
      tipo: "trecho",
      lat: A.lat,
      lng: A.lng,
      latFim: B.lat,
      lngFim: B.lng,
      raioMetros: 300,
      ...extra,
    });
    return res;
  };

  const borda = (centro: {lat: number; lng: number}, inicioMs: number) =>
    Array.from({length: 3}, (_, i) => ({
      lat: centro.lat + (i * 20) / METROS_POR_GRAU,
      lng: centro.lng,
      t: inicioMs + i * 2000,
      speed: 10,
      accuracy: 5,
    }));

  /** Sai de A em `inicio + 60 s + 4 s` e entra em B `segundos` depois. */
  const amostraTrecho = (id: string, segundos: number) => {
    const saida = inicio + 64_000;
    return [{
      conquistaId: id,
      pontosA: borda(A, saida - 4000),
      pontosB: borda(B, saida + segundos * 1000),
    }];
  };

  const passeio = (id: string, segundos: number) => ({
    ...bodyPasseio(),
    amostrasTrecho: amostraTrecho(id, segundos),
  });

  it("POST cria trecho com duração padrão; catálogo antigo não o mostra", async () => {
    const criado = await criarTrecho();
    expect(criado.status).toBe(201);
    expect(criado.json).toMatchObject({tipo: "trecho", duracaoMaxSegundos: 7200});

    const antigo = await chamar("GET", "/conquistas", "piloto");
    expect(itens(antigo.json).map((i) => i.id)).not.toContain(criado.json.id);

    const novo = await chamar("GET", "/conquistas?tipos=pino,trecho", "piloto");
    const trecho = itens(novo.json).find((i) => i.id === criado.json.id);
    expect(trecho).toMatchObject({tipo: "trecho", latFim: B.lat, lngFim: B.lng});
  });

  it("recusa A e B perto demais, B fora do Sul, pino com B e mudar o tipo", async () => {
    const perto = await criarTrecho({latFim: A.lat + 0.004});
    expect(perto.status).toBe(400);
    expect(perto.json.erro).toBe("A e B estão perto demais para este raio");

    const foraSul = await criarTrecho({latFim: -20, lngFim: -45});
    expect(foraSul.status).toBe(400);

    const pinoComB = await chamar("POST", "/conquistas", "admin1", {
      nome: "Pino errado", ...sul, raioMetros: 300, latFim: -27.7,
    });
    expect(pinoComB.status).toBe(400);
    expect(pinoComB.json.erro).toBe("Pino não tem ponto B");

    const criado = await criarTrecho();
    const mudar = await chamar("PATCH", `/conquistas/${criado.json.id}`, "admin1", {tipo: "pino"});
    expect(mudar.status).toBe(400);
    expect(mudar.json.erro).toBe("Não dá para mudar o tipo da conquista");
  });

  it("primeira, recorde e passagem pelo tempo", async () => {
    const id = String((await criarTrecho()).json.id);

    const primeira = await chamar("POST", "/telemetria", "piloto", passeio(id, 300));
    expect(primeira.status).toBe(201);
    expect(primeira.json.conquistas).toEqual([expect.objectContaining({
      id, tipo: "trecho", tempoSegundos: 300, novidade: "primeira",
    })]);
    expect(banco.carimbos.get(`piloto_${id}`)?.tempoSegundos).toBe(300);

    const recorde = await chamar("POST", "/telemetria", "piloto", passeio(id, 250));
    expect(recorde.json.conquistas).toEqual([
      expect.objectContaining({novidade: "recorde", tempoSegundos: 250}),
    ]);

    const lenta = await chamar("POST", "/telemetria", "piloto", passeio(id, 280));
    expect(lenta.json.conquistas).toEqual([]);
    const medalhas = banco.telemetrias.get(String(lenta.json.id))?.medalhas as
      Record<string, unknown>[];
    expect(medalhas).toEqual([expect.objectContaining({
      tipo: "trecho", novidade: "passagem", tempoSegundos: 280, latFim: B.lat,
    })]);
    expect(banco.carimbos.get(`piloto_${id}`)?.tempoSegundos).toBe(250);
  });

  it("amostra de pino com id de trecho é ignorada; lixo em amostrasTrecho não derruba", async () => {
    const id = String((await criarTrecho()).json.id);
    const pinoErrado = await chamar("POST", "/telemetria", "piloto", bodyPasseio([
      {conquistaId: id, pontos: passagem(10)},
    ]));
    expect(pinoErrado.json.conquistas).toEqual([]);
    for (const lixo of ["x", 3, [{conquistaId: id}], [{conquistaId: id, pontosA: "a"}]]) {
      const res = await chamar("POST", "/telemetria", "piloto", {
        ...bodyPasseio(), amostrasTrecho: lixo,
      });
      expect(res.status).toBe(201);
    }
    expect(banco.carimbos.size).toBe(0);
  });

  it("falha no trecho não desfaz o pino do mesmo passeio", async () => {
    await chamar("GET", "/conquistas/admin", "admin1");
    const id = String((await criarTrecho()).json.id);
    banco.falharTrecho = true;
    const res = await chamar("POST", "/telemetria", "piloto", {
      ...bodyPasseio(amostraRastro(10)),
      amostrasTrecho: amostraTrecho(id, 300),
    });
    expect(res.status).toBe(201);
    expect(res.json.conquistas).toEqual([
      expect.objectContaining({id: "serra-rio-do-rastro", novidade: "primeira"}),
    ]);
  });

  it("placar ordena pelo menor tempo; /minhas sem tempo, /perfil com tempo", async () => {
    const id = String((await criarTrecho()).json.id);
    banco.usuarios.set("b", {admin: false, apelido: "bia"});
    banco.clube = new Set(["piloto", "b"]);
    await chamar("POST", "/telemetria", "piloto", passeio(id, 300));
    await chamar("POST", "/telemetria", "b", passeio(id, 200));

    const res = await chamar("GET", `/conquistas/${id}/ranking`, "piloto");
    expect(res.status).toBe(200);
    expect(res.json.conquista).toMatchObject({tipo: "trecho"});
    const linhas = itens(res.json);
    expect(linhas.map((l) => [l.uid, l.posicao, l.tempoSegundos])).toEqual([
      ["b", 1, 200],
      ["piloto", 2, 300],
    ]);

    const minhas = await chamar("GET", "/conquistas/minhas", "piloto");
    expect(itens(minhas.json)).toEqual([{id, nome: "Subida do Rastro", tipo: "trecho"}]);
    const perfil = await chamar("GET", "/perfil", "piloto");
    expect(perfil.json.conquistas).toEqual([
      {id, nome: "Subida do Rastro", tipo: "trecho", tempoSegundos: 300},
    ]);

    const detalhe = await chamar("GET", `/telemetria/${"tele-2"}`, "piloto");
    const medalha = (detalhe.json.medalhas as Record<string, unknown>[] | undefined)?.[0];
    if (medalha) expect(medalha.tempoSegundos).toBeUndefined();
  });
});
