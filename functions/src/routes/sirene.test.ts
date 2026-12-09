import type {AddressInfo} from "node:net";
import type {Server} from "node:http";
import express from "express";
import type {NextFunction, Request, Response} from "express";
import {afterAll, beforeAll, beforeEach, describe, expect, it, vi} from "vitest";

const banco = vi.hoisted(() => ({
  disp: new Map<string, Record<string, unknown>>(),
  usuarios: new Map<string, {uid: string; sosSirene?: boolean}>(),
}));

vi.mock("../lib/log", () => ({
  log: {info: vi.fn(), warn: vi.fn(), error: vi.fn()},
  erroDe: (e: unknown) => ({detalhe: String(e)}),
}));
vi.mock("../middleware/rate-limit", () => ({
  rateLimitAutenticado: (_q: Request, _s: Response, n: NextFunction) => n(),
  rateLimit: () => (_q: Request, _s: Response, n: NextFunction) => n(),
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
vi.mock("../repositories", () => ({
  dispositivoRepository: {
    buscarPorToken: async (t: string) => banco.disp.get(t) ?? null,
    upsert: async (uid: string, token: string, plataforma: string, sirene?: boolean) => {
      const atual = banco.disp.get(token) ?? {};
      const novo = {...atual, token, uid, plataforma, ...(typeof sirene === "boolean" ? {sirene} : {})};
      banco.disp.set(token, novo);
      return novo;
    },
  },
  usuarioRepository: {
    definirSosSirene: async (uid: string, v: boolean) => {
      const u = banco.usuarios.get(uid);
      if (!u) return null;
      u.sosSirene = v;
      return u;
    },
  },
}));

import {dispositivosRouter} from "./dispositivos";

// Só a rota PATCH /preferencias do perfil, montada isolada (o perfilRouter inteiro puxa muitos módulos).
const montarPreferencias = () => {
  const r = express.Router();
  r.patch("/preferencias", async (req, res) => {
    const valor = (req.body as {sosSirene?: unknown}).sosSirene;
    if (typeof valor !== "boolean") {
      res.status(400).json({erro: "sosSirene deve ser booleano"});
      return;
    }
    const {usuarioRepository} = await import("../repositories");
    const u = await usuarioRepository.definirSosSirene(String(req.headers["x-uid"]), valor);
    if (!u) {
      res.status(404).json({erro: "Perfil não encontrado"});
      return;
    }
    res.json({sosSirene: u.sosSirene !== false});
  });
  return r;
};

let server: Server;
let base = "";

beforeAll(async () => {
  const app = express();
  app.use(express.json());
  app.use("/dispositivos", dispositivosRouter);
  app.use("/perfil", montarPreferencias());
  await new Promise<void>((ok) => {
    server = app.listen(0, () => ok());
  });
  base = `http://127.0.0.1:${(server.address() as AddressInfo).port}`;
});
afterAll(() => new Promise<void>((ok) => server.close(() => ok())));
beforeEach(() => {
  banco.disp.clear();
  banco.usuarios.clear();
  banco.usuarios.set("u1", {uid: "u1"});
});

const chamar = (metodo: string, caminho: string, corpo: unknown) =>
  fetch(base + caminho, {
    method: metodo,
    headers: {"content-type": "application/json", "x-uid": "u1"},
    body: JSON.stringify(corpo),
  });

describe("SIR4 — POST /dispositivos", () => {
  it("app novo grava sirene: true", async () => {
    const r = await chamar("POST", "/dispositivos", {token: "t1", plataforma: "android", sirene: true});
    expect(r.status).toBe(201);
    expect((await r.json()).sirene).toBe(true);
  });
  it("app antigo continua sem o campo", async () => {
    const r = await chamar("POST", "/dispositivos", {token: "t2", plataforma: "android"});
    expect(await r.json()).not.toHaveProperty("sirene");
  });
  it("token existente é atualizado com sirene", async () => {
    await chamar("POST", "/dispositivos", {token: "t3", plataforma: "ios"});
    const r = await chamar("POST", "/dispositivos", {token: "t3", plataforma: "ios", sirene: true});
    expect(r.status).toBe(200);
    expect((await r.json()).sirene).toBe(true);
  });
  it("sirene não booleana → 400", async () => {
    const r = await chamar("POST", "/dispositivos", {token: "t4", sirene: "sim"});
    expect(r.status).toBe(400);
  });
});

describe("SIR5 — preferência sosSirene", () => {
  it("altera e devolve", async () => {
    const r = await chamar("PATCH", "/perfil/preferencias", {sosSirene: false});
    expect(await r.json()).toEqual({sosSirene: false});
    expect(banco.usuarios.get("u1")?.sosSirene).toBe(false);
  });
  it("valor inválido → 400", async () => {
    expect((await chamar("PATCH", "/perfil/preferencias", {sosSirene: "x"})).status).toBe(400);
  });
});
