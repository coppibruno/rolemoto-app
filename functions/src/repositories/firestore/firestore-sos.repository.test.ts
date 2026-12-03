import {beforeEach, describe, expect, it, vi} from "vitest";

/** Firestore em memória, só o que o repositório de SOS usa. */
const fake = vi.hoisted(() => {
  class TimestampFake {
    constructor(private readonly ms: number) {}
    static now() {
      return new TimestampFake(Date.now());
    }
    static fromDate(d: Date) {
      return new TimestampFake(d.getTime());
    }
    toDate() {
      return new Date(this.ms);
    }
    toMillis() {
      return this.ms;
    }
  }
  const SERVER_TS = {__sentinela: "ts"};
  const colecoes = new Map<string, Map<string, Record<string, unknown>>>();
  let seq = 0;
  const colecao = (nome: string) => {
    if (!colecoes.has(nome)) colecoes.set(nome, new Map());
    return colecoes.get(nome)!;
  };
  const resolver = (atual: Record<string, unknown>, patch: Record<string, unknown>) => {
    const saida = {...atual};
    for (const [k, v] of Object.entries(patch)) {
      if (v === SERVER_TS) {
        seq += 1;
        saida[k] = new TimestampFake(Date.now() + seq);
      } else if (v && typeof v === "object" && "__inc" in (v as object)) {
        saida[k] = Number(saida[k] ?? 0) + (v as {__inc: number}).__inc;
      } else {
        saida[k] = v;
      }
    }
    return saida;
  };
  const snapDe = (nome: string, id: string) => {
    const dados = colecao(nome).get(id);
    return {id, exists: Boolean(dados), data: () => dados, ref: refDe(nome, id)};
  };
  const refDe = (nome: string, id: string): {
    id: string;
    get: () => Promise<ReturnType<typeof snapDe>>;
    set: (d: Record<string, unknown>) => Promise<void>;
    update: (d: Record<string, unknown>) => Promise<void>;
  } => ({
    id,
    get: async () => snapDe(nome, id),
    set: async (d) => {
      colecao(nome).set(id, resolver({}, d));
    },
    update: async (d) => {
      colecao(nome).set(id, resolver(colecao(nome).get(id) ?? {}, d));
    },
  });
  type Filtro = {campo: string; op: string; valor: unknown};
  const consulta = (nome: string, filtros: Filtro[], ordem?: string, limite?: number) => ({
    where: (campo: string, op: string, valor: unknown) =>
      consulta(nome, [...filtros, {campo, op, valor}], ordem, limite),
    orderBy: (campo: string) => consulta(nome, filtros, campo, limite),
    limit: (n: number) => consulta(nome, filtros, ordem, n),
    get: async () => {
      let docs = [...colecao(nome).entries()]
        .filter(([, d]) => filtros.every((f) =>
          f.op === "in" ? (f.valor as unknown[]).includes(d[f.campo]) : d[f.campo] === f.valor))
        .map(([id]) => snapDe(nome, id));
      if (ordem) {
        docs = docs.sort((a, b) =>
          (b.data()![ordem] as TimestampFake).toMillis() -
          (a.data()![ordem] as TimestampFake).toMillis());
      }
      if (limite !== undefined) docs = docs.slice(0, limite);
      return {docs, size: docs.length};
    },
  });
  let auto = 0;
  const firestore = {
    collection: (nome: string) => ({
      doc: (id?: string) => {
        auto += 1;
        return refDe(nome, id ?? `auto${auto}`);
      },
      where: (campo: string, op: string, valor: unknown) =>
        consulta(nome, [{campo, op, valor}]),
    }),
    runTransaction: async <T>(fn: (tx: unknown) => Promise<T>) => fn({
      get: (ref: {get: () => Promise<unknown>}) => ref.get(),
      set: (ref: {set: (d: unknown) => Promise<void>}, d: unknown) => void ref.set(d),
      update: (ref: {update: (d: unknown) => Promise<void>}, d: unknown) => void ref.update(d),
    }),
    batch: () => {
      const ops: Array<() => Promise<void>> = [];
      return {
        update: (ref: {update: (d: Record<string, unknown>) => Promise<void>}, d: Record<string, unknown>) =>
          ops.push(() => ref.update(d)),
        commit: async () => {
          for (const op of ops) await op();
        },
      };
    },
  };
  return {firestore, colecoes, TimestampFake, SERVER_TS};
});

vi.mock("firebase-admin/firestore", () => ({
  Timestamp: fake.TimestampFake,
  FieldValue: {
    serverTimestamp: () => fake.SERVER_TS,
    increment: (n: number) => ({__inc: n}),
  },
}));

vi.mock("../../lib/firebase-admin", () => ({firestore: fake.firestore}));

const {FirestoreSosRepository, FirestoreSosRespostaRepository} =
  await import("./firestore-sos.repository");

const repo = new FirestoreSosRepository();
const respostas = new FirestoreSosRespostaRepository();
const POS = {lat: -26.9, lng: -49.06, precisaoM: 10};

beforeEach(() => {
  fake.colecoes.clear();
});

describe("SOS2 — rolessos", () => {
  it("cria aberto com posição e lista por rolê", async () => {
    const sos = await repo.criar({
      roleId: "r1", usuarioId: "u1", tipo: "acidente", mensagem: "caí", posicao: POS,
    });
    expect(sos).toMatchObject({
      roleId: "r1", usuarioId: "u1", tipo: "acidente", status: "aberto",
      lat: -26.9, lng: -49.06, precisaoM: 10, envios: 1, resolvidoPor: null,
    });
    expect(sos.localizacaoEm).not.toBeNull();
    await repo.criar({roleId: "r2", usuarioId: "u1", tipo: "outro", mensagem: "", posicao: null});

    const abertos = await repo.listarDoRole("r1", "aberto", 10);
    expect(abertos.map((s) => s.id)).toEqual([sos.id]);
    expect(await repo.listarDoUsuarioNoRole("r1", "u1")).toHaveLength(1);
  });

  it("reenvio soma envios; resolver é idempotente", async () => {
    const sos = await repo.criar({
      roleId: "r1", usuarioId: "u1", tipo: "perdido", mensagem: "", posicao: null,
    });
    const reenviado = await repo.registrarReenvio(sos.id, POS);
    expect(reenviado?.envios).toBe(2);
    expect(reenviado?.lat).toBe(-26.9);

    const primeira = await repo.resolver(sos.id, "u1");
    expect(primeira?.mudou).toBe(true);
    expect(primeira?.sos.status).toBe("resolvido");
    const segunda = await repo.resolver(sos.id, "lider");
    expect(segunda?.mudou).toBe(false);
    expect(segunda?.sos.resolvidoPor).toBe("u1");
    expect(await repo.listarDoRole("r1", "aberto", 10)).toHaveLength(0);
    expect(await repo.listarDoRole("r1", "resolvido", 10)).toHaveLength(1);
  });

  it("encerramento resolve os abertos e apaga coordenadas", async () => {
    const a = await repo.criar({roleId: "r1", usuarioId: "u1", tipo: "acidente", mensagem: "x", posicao: POS});
    await repo.criar({roleId: "r1", usuarioId: "u2", tipo: "outro", mensagem: "", posicao: POS});
    expect(await repo.resolverAbertosDoRole("r1")).toBe(2);
    expect(await repo.apagarCoordenadasDoRole("r1")).toBe(2);
    const depois = await repo.buscarPorId(a.id);
    expect(depois).toMatchObject({status: "resolvido", resolvidoPor: null, lat: null, lng: null, mensagem: "x"});
    expect(await repo.resolverAbertosDoRole("r1")).toBe(0);
  });
});

describe("SOS2 — rolessosresposta", () => {
  it("'indo' é idempotente por usuário e agrupa por sos", async () => {
    const um = await respostas.registrarIndo({id: "s1", roleId: "r1"}, "u2");
    expect(um.criada).toBe(true);
    expect(um.resposta.id).toBe("s1_u2");
    const dois = await respostas.registrarIndo({id: "s1", roleId: "r1"}, "u2");
    expect(dois.criada).toBe(false);
    await respostas.registrarIndo({id: "s2", roleId: "r1"}, "u3");
    const mapa = await respostas.listarDosSos(["s1", "s2", "s3"]);
    expect(mapa.get("s1")?.map((r) => r.usuarioId)).toEqual(["u2"]);
    expect(mapa.get("s2")?.map((r) => r.usuarioId)).toEqual(["u3"]);
    expect(mapa.has("s3")).toBe(false);
  });
});
