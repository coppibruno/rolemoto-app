import type {AddressInfo} from "node:net";
import type {Server} from "node:http";
import express from "express";
import type {NextFunction, Request, Response} from "express";
import {afterAll, beforeAll, beforeEach, describe, expect, it, vi} from "vitest";
import type {Local, LocalCreate, LocalPublicacao, TipoLocal} from "../types/local";

type UsuarioMem = {nome: string; admin: boolean};

const banco = vi.hoisted(() => ({
  locais: new Map<string, Local & {donoId: string | null}>(),
  usuarios: new Map<string, UsuarioMem>(),
  sugestoes: [] as Array<Record<string, unknown>>,
  apagados: [] as string[],
  seq: 0,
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
      res.status(401).json({erro: "Não autenticado"});
      return;
    }
    req.usuario = {uid, email: undefined, claims: {} as never};
    next();
  },
}));

vi.mock("../lib/firebase-admin", () => ({firestore: {}, adminAuth: {}, adminStorage: {}}));

vi.mock("../lib/story-local", () => ({
  detalheStoriesLocal: async () => ({storiesAtivas: 0, eventoAoVivo: null}),
}));

vi.mock("../lib/checkin-local", () => ({
  registrarCheckin: async () => ({ok: false, status: 400, erro: "x"}),
  validarBodyCheckin: () => ({ok: false, erro: "x"}),
  RAIO_CHECKIN_KM: 0.4,
}));

vi.mock("../lib/atividade-gancho", () => ({
  registrarAtividade: async () => undefined,
  removerAtividadesDoAlvo: async () => undefined,
}));

vi.mock("../lib/apagar-catalogo", () => ({
  apagarLocal: async (id: string) => {
    if (!banco.locais.has(id)) return "ausente";
    banco.locais.delete(id);
    banco.apagados.push(id);
    return "ok";
  },
}));

vi.mock("../repositories", () => {
  const semDono = (l: Local & {donoId: string | null}): Local => {
    const {donoId: _d, ...resto} = l;
    return resto;
  };
  return {
    localRepository: {
      listar: async () => [...banco.locais.values()].map(semDono),
      buscarPorId: async (id: string) => {
        const l = banco.locais.get(id);
        return l ? semDono(l) : null;
      },
      buscarComDono: async (id: string) => {
        const l = banco.locais.get(id);
        return l ? {local: semDono(l), donoId: l.donoId} : null;
      },
      definirDono: async (id: string, donoId: string | null) => {
        const l = banco.locais.get(id);
        if (l) l.donoId = donoId;
      },
      criar: async (dados: LocalCreate) => {
        banco.seq += 1;
        const id = `novo${banco.seq}`;
        const criado = {
          ...dados,
          id,
          tipo: dados.tipo ?? "local",
          fotoAtribuicao: "",
          googlePlaceId: null,
          notaMedia: 0,
          totalAvaliacoes: 0,
          recomendacoesComboio: 0,
          createdAt: "",
          updatedAt: "",
          donoId: null,
        };
        banco.locais.set(id, criado);
        return semDono(criado);
      },
      atualizar: async (id: string, dados: LocalPublicacao & {tipo: TipoLocal}) => {
        const l = banco.locais.get(id);
        if (!l) return null;
        Object.assign(l, dados);
        return semDono(l);
      },
    },
    pedidoDonoRepository: {buscarPendente: async () => null},
    ofertaLocalRepository: {
      listarPorLocal: async () => [],
      listarAtivas: async () => [],
      pausarPorLocal: async () => undefined,
    },
    bloqueioRepository: {setDoPar: async () => new Set<string>()},
    usuarioRepository: {
      buscarPorId: async (uid: string) => {
        const u = banco.usuarios.get(uid);
        return u ? {uid, apelido: "", ...u} : null;
      },
      buscarAgregadoCheckin: async () => null,
    },
    usuarioLocalCheckinRepository: {
      buscarUltimoPorUsuarioELocal: async () => null,
    },
    usuarioLocalFeedbackRepository: {
      buscarPorIds: async () => [],
      buscarPorUsuarioELocal: async () => null,
    },
    usuarioLocalFavoritoRepository: {
      listarLocalIdsPorUsuario: async () => [],
      buscarPorUsuarioELocal: async () => null,
    },
    sugestaoLocalRepository: {
      criarSugestaoServico: async (dados: Record<string, unknown>) => {
        banco.sugestoes.push({...dados, tipo: "servico"});
        return `sug${banco.sugestoes.length}`;
      },
    },
  };
});

const {locaisRouter} = await import("./locais");
const {servicosRouter} = await import("./servicos");

let server: Server;
let base = "";

beforeAll(async () => {
  const app = express();
  app.use(express.json());
  app.use("/locais", locaisRouter);
  app.use("/servicos", servicosRouter);
  server = app.listen(0);
  await new Promise((ok) => server.once("listening", ok));
  base = `http://127.0.0.1:${(server.address() as AddressInfo).port}`;
});

afterAll(() => {
  server.close();
});

const doc = (
  id: string,
  nome: string,
  tipo: TipoLocal | undefined,
  categoria: Local["categoria"],
  lat = -27,
): Local & {donoId: string | null} => ({
  id,
  nome,
  endereco: "Rua A, 1",
  lat,
  lng: -48.5,
  // Documento antigo sem o campo: o repositório preencheria `local`.
  tipo: tipo ?? "local",
  categoria,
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
  donoId: null,
});

beforeEach(() => {
  banco.locais.clear();
  banco.usuarios.clear();
  banco.sugestoes = [];
  banco.apagados = [];
  banco.seq = 0;
  banco.locais.set("posto", doc("posto", "Posto Estrela", "local", "posto"));
  banco.locais.set("antigo", doc("antigo", "Mirante Velho", undefined, "mirante"));
  banco.locais.set("pneus", doc("pneus", "Zé Pneus", "servico", "pneus", -27.01));
  banco.locais.set("oficina", doc("oficina", "Auto Moto", "servico", "oficina_mecanica", -28));
  banco.usuarios.set("admin", {nome: "Ana Admin", admin: true});
  banco.usuarios.set("rafa", {nome: "Rafael", admin: false});
  banco.usuarios.set("ze", {nome: "Zé Dono", admin: false});
});

type Json = Record<string, unknown>;

const chamar = async (
  metodo: string,
  caminho: string,
  uid: string | null,
  body?: unknown,
): Promise<{status: number; json: Json & Json[]}> => {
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

const ids = (lista: Json[]) => lista.map((item) => item.id);

const servicoBody = (patch: Json = {}) => ({
  nome: "Moto Peças Sul",
  endereco: "Av. Brasil, 100",
  lat: -27.1,
  lng: -48.6,
  categoria: "loja_pecas",
  aberto24h: true,
  fotosUrls: [],
  ...patch,
});

describe("SV2 — listagens separadas", () => {
  it("GET /locais não traz serviço e mantém o documento sem tipo", async () => {
    const r = await chamar("GET", "/locais", "rafa");
    expect(r.status).toBe(200);
    expect(ids(r.json).sort()).toEqual(["antigo", "posto"]);
  });

  it("GET /locais com lat/lng também filtra", async () => {
    const r = await chamar("GET", "/locais?lat=-27&lng=-48.5&raio=200", "rafa");
    expect(r.status).toBe(200);
    expect(ids(r.json)).not.toContain("pneus");
  });

  it("GET /servicos só traz serviço, por nome sem lat/lng", async () => {
    const r = await chamar("GET", "/servicos", "rafa");
    expect(r.status).toBe(200);
    expect(ids(r.json)).toEqual(["oficina", "pneus"]);
    expect(r.json[0]).toMatchObject({distanciaKm: null, ofertaVigente: null, favorito: false});
  });

  it("GET /servicos com lat/lng ordena por distância e filtra categoria e busca", async () => {
    const perto = await chamar("GET", "/servicos?lat=-27&lng=-48.5", "rafa");
    expect(ids(perto.json)).toEqual(["pneus", "oficina"]);
    expect(typeof perto.json[0].distanciaKm).toBe("number");
    const cat = await chamar("GET", "/servicos?categoria=oficina_mecanica", "rafa");
    expect(ids(cat.json)).toEqual(["oficina"]);
    const busca = await chamar("GET", "/servicos?q=pneu", "rafa");
    expect(ids(busca.json)).toEqual(["pneus"]);
  });

  it("GET /servicos com categoria de local responde 400", async () => {
    const r = await chamar("GET", "/servicos?categoria=posto", "rafa");
    expect(r.status).toBe(400);
  });

  it("detalhe de tipo errado dá 404 nos dois lados", async () => {
    expect((await chamar("GET", "/locais/pneus", "rafa")).status).toBe(404);
    expect((await chamar("GET", "/servicos/posto", "rafa")).status).toBe(404);
    expect((await chamar("GET", "/servicos/antigo", "rafa")).status).toBe(404);
    const ok = await chamar("GET", "/servicos/pneus", "rafa");
    expect(ok.status).toBe(200);
    expect(ok.json).toMatchObject({id: "pneus", tipo: "servico", souDono: false});
    expect((await chamar("GET", "/locais/antigo", "rafa")).status).toBe(200);
  });

  it("sem login responde 401", async () => {
    expect((await chamar("GET", "/servicos", null)).status).toBe(401);
  });
});

describe("SV3 — cadastro só pelo admin", () => {
  it("piloto recebe 403 em POST, PUT e DELETE", async () => {
    expect((await chamar("POST", "/servicos", "rafa", servicoBody())).status).toBe(403);
    expect((await chamar("PUT", "/servicos/pneus", "rafa", servicoBody())).status).toBe(403);
    expect((await chamar("DELETE", "/servicos/pneus", "rafa")).status).toBe(403);
    expect(banco.locais.has("pneus")).toBe(true);
  });

  it("admin cadastra com tipo servico e aparece só em /servicos", async () => {
    const r = await chamar("POST", "/servicos", "admin", servicoBody());
    expect(r.status).toBe(201);
    expect(r.json).toMatchObject({tipo: "servico", categoria: "loja_pecas"});
    expect(ids((await chamar("GET", "/servicos", "rafa")).json)).toContain(r.json.id);
    expect(ids((await chamar("GET", "/locais", "rafa")).json)).not.toContain(r.json.id);
  });

  it("categoria de local no cadastro de serviço responde 400", async () => {
    const r = await chamar("POST", "/servicos", "admin", servicoBody({categoria: "posto"}));
    expect(r.status).toBe(400);
    expect(r.json.erro).toBe("categoria inválida");
  });

  it("POST /locais não aceita mais oficina", async () => {
    const r = await chamar("POST", "/locais", "admin", servicoBody({categoria: "oficina"}));
    expect(r.status).toBe(400);
  });

  it("admin edita; editar local por /servicos dá 404", async () => {
    const r = await chamar("PUT", "/servicos/pneus", "admin", servicoBody({nome: "Pneus do Zé"}));
    expect(r.status).toBe(200);
    expect(r.json).toMatchObject({nome: "Pneus do Zé", tipo: "servico"});
    expect((await chamar("PUT", "/servicos/posto", "admin", servicoBody())).status).toBe(404);
  });

  it("admin apaga serviço; DELETE cruzado dá 404", async () => {
    expect((await chamar("DELETE", "/servicos/posto", "admin")).status).toBe(404);
    expect((await chamar("DELETE", "/locais/pneus", "admin")).status).toBe(404);
    expect((await chamar("DELETE", "/servicos/pneus", "admin")).status).toBe(204);
    expect(banco.apagados).toEqual(["pneus"]);
  });

  it("PUT /locais/:id/dono vincula dono de serviço e ele vê souDono", async () => {
    const r = await chamar("PUT", "/locais/oficina/dono", "admin", {uid: "ze"});
    expect(r.status).toBe(200);
    expect(r.json).toEqual({donoId: "ze"});
    const det = await chamar("GET", "/servicos/oficina", "ze");
    expect(det.json.souDono).toBe(true);
    expect((await chamar("PUT", "/locais/oficina/dono", "rafa", {uid: "rafa"})).status).toBe(403);
  });
});

describe("SV4 — sugestão de serviço removida (SPEC 076 CR2)", () => {
  it("POST /servicos/sugestoes não existe mais", async () => {
    const r = await chamar("POST", "/servicos/sugestoes", "rafa", {
      nome: "Guincho 24h",
      endereco: "BR-101, km 200",
      lat: -27.2,
      lng: -48.6,
      categoria: "guincho_socorro",
    });
    expect(r.status).toBe(404);
    expect(banco.sugestoes).toHaveLength(0);
  });
});
