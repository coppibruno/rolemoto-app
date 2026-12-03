import type {AddressInfo} from "node:net";
import type {Server} from "node:http";
import express, {Router} from "express";
import type {NextFunction, Request, Response} from "express";
import {afterAll, beforeAll, beforeEach, describe, expect, it, vi} from "vitest";

const banco = vi.hoisted(() => ({
  usuarios: new Map<string, Record<string, unknown>>(),
}));

const espias = vi.hoisted(() => ({
  encerrar: vi.fn(async (..._args: unknown[]) => []),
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

vi.mock("../lib/firebase-admin", () => ({firestore: {}, adminAuth: {}, adminStorage: {}}));
vi.mock("./historico", () => ({historicoRouter: Router()}));
vi.mock("../lib/checkin-local", () => ({hidratarSelosSeVazio: async () => []}));
vi.mock("../lib/conquistas", () => ({
  conquistasDoPerfil: async () => [],
  semFalhar: async (_c: string, _u: string, fn: () => Promise<unknown>) => fn(),
}));
vi.mock("../lib/dono-local", () => ({soltarLocaisDoUsuario: async () => undefined}));
vi.mock("../lib/post-foto-publico", () => ({apagarPostsDoUsuario: async () => undefined}));
vi.mock("../lib/story-local", () => ({apagarStoriesDoUsuario: async () => undefined}));
vi.mock("../lib/roles-fixados", () => ({rolesFixadosDe: async () => []}));
vi.mock("../lib/vinculo-mochilinha-publico", () => ({
  encerrarVinculosDoUsuario: espias.encerrar,
  vinculosPublicosDe: async () => new Map(),
}));

vi.mock("../repositories", () => {
  const ler = (uid: string) => {
    const doc = banco.usuarios.get(uid);
    return doc ? {uid, ...doc} : null;
  };
  return {
    usuarioRepository: {
      buscarPorId: async (uid: string) => ler(uid),
      criar: async (uid: string, dados: Record<string, unknown>) => {
        banco.usuarios.set(uid, {...dados});
        return ler(uid);
      },
      atualizar: async (uid: string, dados: Record<string, unknown>) => {
        const atual = banco.usuarios.get(uid);
        if (!atual) return null;
        banco.usuarios.set(uid, {...atual, ...dados});
        return ler(uid);
      },
      lerCamposBusca: async () => null,
    },
    localRepository: {listarPorDono: async () => []},
    postFotoRepository: {contarPorUsuario: async () => 0},
    afiliadoRepository: {vincularConta: async () => false},
  };
});

const {perfilRouter} = await import("./perfil");

let server: Server;
let base = "";

beforeAll(async () => {
  const app = express();
  app.use(express.json());
  app.use("/perfil", perfilRouter);
  server = app.listen(0);
  await new Promise<void>((resolve) => server.once("listening", () => resolve()));
  base = `http://127.0.0.1:${(server.address() as AddressInfo).port}`;
});

afterAll(() => {
  server.close();
});

beforeEach(() => {
  banco.usuarios.clear();
  espias.encerrar.mockClear();
});

const chamar = async (metodo: string, body: unknown, uid = "mel") => {
  const res = await fetch(`${base}/perfil`, {
    method: metodo,
    headers: {"Content-Type": "application/json", "x-uid": uid},
    body: JSON.stringify(body),
  });
  const texto = await res.text();
  return {status: res.status, json: texto ? JSON.parse(texto) : null};
};

describe("tipo de conta no perfil — MO1", () => {
  it("POST de mochilinha passa sem moto e sem pilotagem", async () => {
    const res = await chamar("POST", {nome: "Mel Souza", tipoConta: "mochilinha"});
    expect(res.status).toBe(201);
    expect(res.json).toMatchObject({tipoConta: "mochilinha", moto: "", vinculos: []});
  });

  it("piloto sem moto continua 400; tipo inválido é 400", async () => {
    const semMoto = await chamar("POST", {nome: "Beto Lima", pilotagem: "moderada"}, "beto");
    expect(semMoto.status).toBe(400);
    const invalido = await chamar("POST", {nome: "Beto", tipoConta: "garupa"}, "beto");
    expect(invalido.status).toBe(400);
  });

  it("conta antiga sem tipoConta lê como piloto", async () => {
    banco.usuarios.set("velho", {nome: "Velho", apelido: "", moto: "CB 500"});
    const put = await chamar("PUT", {nome: "Velho", moto: "", pilotagem: "moderada"}, "velho");
    expect(put.status).toBe(400);
  });

  it("mochilinha → piloto exige moto e encerra os vínculos de mochilinha", async () => {
    banco.usuarios.set("mel", {nome: "Mel", apelido: "mel", moto: "", tipoConta: "mochilinha"});
    const semMoto = await chamar("PUT", {nome: "Mel", tipoConta: "piloto", pilotagem: "moderada"});
    expect(semMoto.status).toBe(400);
    const ok = await chamar("PUT", {
      nome: "Mel",
      tipoConta: "piloto",
      moto: "Biz 125",
      pilotagem: "tranquila",
    });
    expect(ok.status).toBe(200);
    expect(ok.json.tipoConta).toBe("piloto");
    expect(espias.encerrar).toHaveBeenCalledWith("mel", "Mel", "mochilinha");
  });

  it("piloto → mochilinha limpa a moto e encerra os vínculos como piloto", async () => {
    banco.usuarios.set("beto", {nome: "Beto", apelido: "beto", moto: "XRE", tipoConta: "piloto"});
    const res = await chamar("PUT", {nome: "Beto", tipoConta: "mochilinha"}, "beto");
    expect(res.status).toBe(200);
    expect(res.json).toMatchObject({tipoConta: "mochilinha", moto: "", garupaFrequente: false});
    expect(espias.encerrar).toHaveBeenCalledWith("beto", "Beto", "piloto");
  });

  it("editar sem trocar de tipo não encerra nada", async () => {
    banco.usuarios.set("mel", {nome: "Mel", apelido: "mel", moto: "", tipoConta: "mochilinha"});
    const res = await chamar("PUT", {nome: "Mel Souza"});
    expect(res.status).toBe(200);
    expect(espias.encerrar).not.toHaveBeenCalled();
  });
});
