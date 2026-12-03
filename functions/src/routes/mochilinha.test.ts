import type {AddressInfo} from "node:net";
import type {Server} from "node:http";
import express from "express";
import type {NextFunction, Request, Response} from "express";
import {afterAll, beforeAll, beforeEach, describe, expect, it, vi} from "vitest";
import type {
  StatusVinculoMochilinha,
  TipoConta,
  VinculoMochilinha,
  VinculoMochilinhaCreate,
  VinculoMochilinhaPatch,
} from "../types/vinculo-mochilinha";

const banco = vi.hoisted(() => ({
  vinculos: new Map<string, VinculoMochilinha>(),
  tipos: new Map<string, TipoConta>(),
  bloqueios: new Set<string>(),
  seq: 0,
}));

const espias = vi.hoisted(() => ({
  aviso: vi.fn(async (..._args: unknown[]) => ({
    uid: "",
    tokens: 0,
    sucesso: 0,
    falha: 0,
    erros: [],
    ignoradoEmulator: false,
  })),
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

vi.mock("../lib/firebase-admin", () => ({firestore: {}, adminAuth: {}, adminStorage: {}}));

vi.mock("../lib/notificacoes", () => ({
  notificarVinculoMochilinha: espias.aviso,
}));

vi.mock("../repositories", () => {
  const usuario = (uid: string) => ({
    uid,
    nome: `Nome ${uid}`,
    apelido: uid,
    fotoUrl: "",
    tipoConta: banco.tipos.get(uid),
  });
  const vivos = (v: VinculoMochilinha) => v.status === "pendente" || v.status === "ativo";
  const filtrar = (lista: VinculoMochilinha[], status?: StatusVinculoMochilinha[]) =>
    lista.filter((v) => !status || status.includes(v.status)).map((v) => structuredClone(v));
  const agora = () => new Date().toISOString();
  return {
    usuarioRepository: {
      buscarPorId: async (uid: string) => (banco.tipos.has(uid) ? usuario(uid) : null),
      buscarPorIds: async (uids: string[]) =>
        uids.filter((uid) => banco.tipos.has(uid)).map(usuario),
    },
    bloqueioRepository: {
      setDoPar: async (uid: string) => {
        const set = new Set<string>();
        for (const par of banco.bloqueios) {
          const [a, b] = par.split(">");
          if (a === uid) set.add(b);
          if (b === uid) set.add(a);
        }
        return set;
      },
    },
    vinculoMochilinhaRepository: {
      criar: async (dados: VinculoMochilinhaCreate) => {
        banco.seq += 1;
        const v: VinculoMochilinha = {
          id: `v${banco.seq}`,
          ...dados,
          relacaoPendente: null,
          status: "pendente",
          encerradoPor: null,
          recusadoEm: null,
          aceitoEm: null,
          encerradoEm: null,
          createdAt: agora(),
          updatedAt: agora(),
        };
        banco.vinculos.set(v.id, v);
        return structuredClone(v);
      },
      buscarPorId: async (id: string) => {
        const v = banco.vinculos.get(id);
        return v ? structuredClone(v) : null;
      },
      listarPorMochilinha: async (uid: string, status?: StatusVinculoMochilinha[]) =>
        filtrar([...banco.vinculos.values()].filter((v) => v.mochilinhaId === uid), status),
      listarPorUsuario: async (uid: string, status?: StatusVinculoMochilinha[]) =>
        filtrar(
          [...banco.vinculos.values()].filter((v) => v.mochilinhaId === uid || v.pilotoId === uid),
          status,
        ),
      atualizar: async (
        id: string,
        patch: VinculoMochilinhaPatch,
        esperado: StatusVinculoMochilinha[],
      ) => {
        const v = banco.vinculos.get(id);
        if (!v || !esperado.includes(v.status)) return null;
        Object.assign(v, patch, {updatedAt: agora()});
        return structuredClone(v);
      },
      aceitar: async (id: string, iso: string) => {
        const v = banco.vinculos.get(id);
        if (!v) return {ok: false, motivo: "ausente"};
        if (v.status !== "pendente") return {ok: false, motivo: "status"};
        const outros = [...banco.vinculos.values()]
          .filter((o) => o.id !== id && o.mochilinhaId === v.mochilinhaId && vivos(o));
        if (outros.some((o) => o.status === "ativo")) return {ok: false, motivo: "ja_ativo"};
        const antes = outros.map((o) => structuredClone(o));
        for (const o of outros) {
          Object.assign(o, {status: "encerrado", encerradoPor: v.mochilinhaId, encerradoEm: iso});
        }
        Object.assign(v, {status: "ativo", aceitoEm: iso});
        return {ok: true, vinculo: structuredClone(v), encerrados: antes};
      },
    },
  };
});

const {mochilinhaRouter} = await import("./mochilinha");

let server: Server;
let base = "";

beforeAll(async () => {
  const app = express();
  app.use(express.json());
  app.use("/mochilinha", mochilinhaRouter);
  server = app.listen(0);
  await new Promise<void>((resolve) => server.once("listening", () => resolve()));
  base = `http://127.0.0.1:${(server.address() as AddressInfo).port}`;
});

afterAll(() => {
  server.close();
});

beforeEach(() => {
  banco.vinculos.clear();
  banco.bloqueios.clear();
  banco.seq = 0;
  banco.tipos.clear();
  // mel e lia: mochilinhas. beto e caio: pilotos. zé: terceiro piloto.
  banco.tipos.set("mel", "mochilinha");
  banco.tipos.set("lia", "mochilinha");
  banco.tipos.set("beto", "piloto");
  banco.tipos.set("caio", "piloto");
  banco.tipos.set("ze", "piloto");
  espias.aviso.mockClear();
});

const chamar = async (
  metodo: string,
  caminho: string,
  body?: unknown,
  uid: string | null = "mel",
) => {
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

const pedir = (pilotoId: string, uid = "mel", relacao = "namorada") =>
  chamar("POST", "/mochilinha/vinculos", {pilotoId, relacao}, uid);

describe("pedido de vínculo — MO4", () => {
  it("mochilinha pede: nasce pendente e o piloto recebe push", async () => {
    const res = await pedir("beto");
    expect(res.status).toBe(201);
    expect(res.json).toMatchObject({
      papel: "mochilinha",
      status: "pendente",
      relacao: "namorada",
      parceiro: {uid: "beto", apelido: "beto"},
    });
    expect(espias.aviso).toHaveBeenCalledWith("beto", "pedido", "mel", "Namorada", "mel");
  });

  it("qualquer conta pede; alvo mochilinha é 400; relação inválida 400", async () => {
    expect((await pedir("caio", "beto")).status).toBe(201);
    expect((await pedir("lia")).status).toBe(400);
    expect((await pedir("beto", "mel", "ex")).status).toBe(400);
  });

  it("bloqueio esconde o piloto (404)", async () => {
    banco.bloqueios.add("beto>mel");
    expect((await pedir("beto")).status).toBe(404);
  });

  it("pedido repetido ao mesmo piloto é 409", async () => {
    await pedir("beto");
    expect((await pedir("beto")).status).toBe(409);
  });
});

describe("aceite — MO4", () => {
  it("piloto aceita e a mochilinha é avisada; lista mostra ativo dos dois lados", async () => {
    const criado = await pedir("beto");
    const aceite = await chamar(
      "PATCH",
      `/mochilinha/vinculos/${criado.json.id}`,
      {acao: "aceitar"},
      "beto",
    );
    expect(aceite.status).toBe(200);
    expect(aceite.json).toMatchObject({status: "ativo", papel: "piloto"});
    expect(espias.aviso).toHaveBeenLastCalledWith("mel", "aceito", "beto", "Namorada", "beto");

    const meus = await chamar("GET", "/mochilinha/vinculos", undefined, "mel");
    expect(meus.json.itens).toHaveLength(1);
    expect(meus.json.itens[0]).toMatchObject({status: "ativo", parceiro: {uid: "beto"}});
  });

  it("mochilinha com vínculo ativo não pede outro (409)", async () => {
    const criado = await pedir("beto");
    await chamar("PATCH", `/mochilinha/vinculos/${criado.json.id}`, {acao: "aceitar"}, "beto");
    const outro = await pedir("caio");
    expect(outro.status).toBe(409);
  });

  it("aceite com outro ativo da mochilinha é 409", async () => {
    const a = await pedir("beto");
    const b = await pedir("caio");
    // Simula corrida: o pedido a caio já virou ativo por fora.
    banco.vinculos.get(b.json.id)!.status = "ativo";
    const aceite = await chamar(
      "PATCH",
      `/mochilinha/vinculos/${a.json.id}`,
      {acao: "aceitar"},
      "beto",
    );
    expect(aceite.status).toBe(409);
  });

  it("aceitar encerra os outros pendentes da mochilinha", async () => {
    const a = await pedir("beto");
    const b = await pedir("caio");
    await chamar("PATCH", `/mochilinha/vinculos/${a.json.id}`, {acao: "aceitar"}, "beto");
    expect(banco.vinculos.get(b.json.id)!.status).toBe("encerrado");
  });

  it("piloto aceita várias mochilinhas", async () => {
    const mel = await pedir("beto", "mel");
    const lia = await pedir("beto", "lia", "amiga");
    for (const id of [mel.json.id, lia.json.id]) {
      const r = await chamar("PATCH", `/mochilinha/vinculos/${id}`, {acao: "aceitar"}, "beto");
      expect(r.status).toBe(200);
    }
    const doPiloto = await chamar("GET", "/mochilinha/vinculos", undefined, "beto");
    expect(doPiloto.json.itens.map((i: {status: string}) => i.status)).toEqual(["ativo", "ativo"]);
  });

  it("mochilinha não aceita o próprio pedido (403)", async () => {
    const criado = await pedir("beto");
    const r = await chamar("PATCH", `/mochilinha/vinculos/${criado.json.id}`, {acao: "aceitar"});
    expect(r.status).toBe(403);
  });

  it("recusa avisa a mochilinha e bloqueia novo pedido por 7 dias", async () => {
    const criado = await pedir("beto");
    const r = await chamar(
      "PATCH",
      `/mochilinha/vinculos/${criado.json.id}`,
      {acao: "recusar"},
      "beto",
    );
    expect(r.json.status).toBe("recusado");
    expect(espias.aviso).toHaveBeenLastCalledWith("mel", "recusado", "beto", "Namorada", "beto");
    expect((await pedir("beto")).status).toBe(409);
  });
});

describe("terceiro e encerramento — MO4", () => {
  it("terceiro uid recebe 404 em todas as rotas do vínculo", async () => {
    const criado = await pedir("beto");
    const id = criado.json.id;
    expect((await chamar("PATCH", `/mochilinha/vinculos/${id}`, {acao: "aceitar"}, "ze")).status)
      .toBe(404);
    expect((await chamar("POST", `/mochilinha/vinculos/${id}/relacao`, {relacao: "amiga"}, "ze"))
      .status).toBe(404);
    expect((await chamar("PATCH", `/mochilinha/vinculos/${id}/relacao`, {acao: "aceitar"}, "ze"))
      .status).toBe(404);
    expect((await chamar("DELETE", `/mochilinha/vinculos/${id}`, undefined, "ze")).status)
      .toBe(404);
    const lista = await chamar("GET", "/mochilinha/vinculos", undefined, "ze");
    expect(lista.json.itens).toEqual([]);
  });

  it("desvincular é livre e avisa a outra parte", async () => {
    const criado = await pedir("beto");
    await chamar("PATCH", `/mochilinha/vinculos/${criado.json.id}`, {acao: "aceitar"}, "beto");
    const fim = await chamar("DELETE", `/mochilinha/vinculos/${criado.json.id}`, undefined, "mel");
    expect(fim.status).toBe(204);
    expect(espias.aviso).toHaveBeenLastCalledWith("beto", "encerrado", "mel", "Namorada", "mel");
    const lista = await chamar("GET", "/mochilinha/vinculos", undefined, "beto");
    expect(lista.json.itens).toEqual([]);
  });

  it("mudança de relação mantém o texto antigo até o aceite", async () => {
    const criado = await pedir("beto");
    const id = criado.json.id;
    await chamar("PATCH", `/mochilinha/vinculos/${id}`, {acao: "aceitar"}, "beto");
    const proposta = await chamar(
      "POST",
      `/mochilinha/vinculos/${id}/relacao`,
      {relacao: "esposa_companheira"},
      "beto",
    );
    expect(proposta.json).toMatchObject({
      relacao: "namorada",
      relacaoPendente: {relacao: "esposa_companheira", propostaPor: "beto"},
    });
    expect(espias.aviso).toHaveBeenLastCalledWith(
      "mel",
      "relacao_proposta",
      "beto",
      "Esposa/companheira",
      "beto",
    );
    const proprio = await chamar("PATCH", `/mochilinha/vinculos/${id}/relacao`, {acao: "aceitar"}, "beto");
    expect(proprio.status).toBe(403);
    const aceite = await chamar("PATCH", `/mochilinha/vinculos/${id}/relacao`, {acao: "aceitar"}, "mel");
    expect(aceite.json).toMatchObject({relacao: "esposa_companheira", relacaoPendente: null});
  });
});
