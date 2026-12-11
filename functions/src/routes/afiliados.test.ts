import type {AddressInfo} from "node:net";
import type {Server} from "node:http";
import express from "express";
import type {NextFunction, Request, Response} from "express";
import {afterAll, beforeAll, describe, expect, it, vi} from "vitest";

const espias = vi.hoisted(() => ({
  listarContas: vi.fn(async (_codigo: string) => [
    {uid: "u2", nome: "Ana", apelido: "ana", fotoUrl: "", createdAt: "2026-12-10T12:00:00.000Z"},
    {uid: "u1", nome: "Beto", apelido: "", fotoUrl: "x.jpg", createdAt: "2026-12-09T12:00:00.000Z"},
  ]),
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

vi.mock("../repositories", () => ({
  usuarioRepository: {
    buscarPorId: async (uid: string) => (uid === "admin" || uid === "comum" ? {uid, admin: uid === "admin"} : null),
  },
  afiliadoRepository: {listarContas: espias.listarContas},
}));

const {afiliadosRouter} = await import("./afiliados");

let server: Server;
let base = "";

beforeAll(async () => {
  const app = express();
  app.use(express.json());
  app.use("/afiliados", afiliadosRouter);
  server = app.listen(0);
  await new Promise<void>((resolve) => server.once("listening", () => resolve()));
  base = `http://127.0.0.1:${(server.address() as AddressInfo).port}`;
});

afterAll(() => {
  server.close();
});

const get = async (caminho: string, uid?: string) => {
  const res = await fetch(`${base}${caminho}`, {headers: uid ? {"x-uid": uid} : {}});
  return {status: res.status, json: await res.json()};
};

describe("GET /afiliados/:codigo/contas", () => {
  it("admin recebe as contas do código", async () => {
    const res = await get("/afiliados/bemvindo/contas", "admin");
    expect(res.status).toBe(200);
    expect(espias.listarContas).toHaveBeenCalledWith("bemvindo");
    expect(res.json.itens.map((c: {uid: string}) => c.uid)).toEqual(["u2", "u1"]);
  });

  it("não-admin leva 403 e sem login leva 401", async () => {
    expect((await get("/afiliados/bemvindo/contas", "comum")).status).toBe(403);
    expect((await get("/afiliados/bemvindo/contas")).status).toBe(401);
  });

  it("código inválido é 404 e não consulta o banco", async () => {
    espias.listarContas.mockClear();
    const res = await get("/afiliados/Código%20Ruim/contas", "admin");
    expect(res.status).toBe(404);
    expect(espias.listarContas).not.toHaveBeenCalled();
  });
});
