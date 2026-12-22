import type {AddressInfo} from "node:net";
import type {Server} from "node:http";
import express from "express";
import type {NextFunction, Request, Response} from "express";
import {afterAll, beforeAll, beforeEach, describe, expect, it, vi} from "vitest";
import type {StoryLocal, StoryLocalCreate} from "../types/story-local";

const DIA_MS = 24 * 60 * 60 * 1000;

type Dado = Record<string, unknown>;

const banco = vi.hoisted(() => ({
  stories: new Map<string, StoryLocal>(),
  roles: new Map<string, Dado>(),
  eventos: new Map<string, Dado>(),
  telemetrias: new Map<string, Dado>(),
  vinculos: new Set<string>(),
  clubes: new Map<string, string>(),
  avisos: [] as Array<{para: string; ator: string; nome: string; rotulo: string}>,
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
      res.status(401).json({erro: "Token ausente"});
      return;
    }
    req.usuario = {uid, email: undefined, claims: {} as never};
    next();
  },
}));
vi.mock("../lib/firebase-admin", () => ({
  adminAuth: {},
  adminStorage: {bucket: () => ({name: "b", file: () => ({})})},
  firestore: {},
}));
vi.mock("../lib/notificacoes", () => ({
  notificarStory: async () => undefined,
  notificarNovoSeguidor: async () => undefined,
  notificarStoryCompartilhado: async (para: string, ator: string, nome: string, rotulo: string) => {
    banco.avisos.push({para, ator, nome, rotulo});
  },
}));
vi.mock("../lib/config-role-ao-vivo", () => ({
  carregarConfigRoleAoVivo: async () => ({duracaoPadraoHoras: 12, inicioAntecipadoMaxMin: 60}),
}));

vi.mock("../repositories", () => {
  const ativa = (s: StoryLocal) => Date.parse(s.expiresAt) > Date.now();
  const novaStory = (dados: StoryLocalCreate): StoryLocal => {
    banco.seq += 1;
    const createdAt = new Date(Date.now() + banco.seq).toISOString();
    const story: StoryLocal = {
      ...dados,
      id: `story${banco.seq}`,
      postId: dados.postId ?? null,
      marcaTipo: dados.marcaTipo ?? null,
      marcaId: dados.marcaId ?? null,
      conteudo: dados.conteudo ?? null,
      createdAt,
      expiresAt: new Date(Date.parse(createdAt) + DIA_MS).toISOString(),
    };
    banco.stories.set(story.id, story);
    return story;
  };
  const doUid = (uid: string) =>
    [...banco.stories.values()].filter((s) => s.usuarioId === uid);
  const usuario = (uid: string) => ({
    uid, nome: uid, apelido: uid, fotoUrl: "", admin: false,
    motoclube: banco.clubes.has(uid) ? {id: banco.clubes.get(uid), slug: "c"} : null,
  });
  return {
    storyLocalRepository: {
      listarPorUsuario: async (uid: string) => doUid(uid),
      listarRecentesNaoExpiradas: async () => [...banco.stories.values()].filter(ativa),
      listarCopiasAtivas: async () => [],
      buscarVistos: async () => [],
      buscarPorId: async (id: string) => banco.stories.get(id) ?? null,
      compartilharConteudo: async (dados: StoryLocalCreate, teto: number) => {
        const dup = doUid(dados.usuarioId).find((s) =>
          s.conteudo?.tipo === dados.conteudo?.tipo &&
          s.conteudo?.id === dados.conteudo?.id && ativa(s));
        if (dup) return {tipo: "existente" as const, storyId: dup.id};
        if (doUid(dados.usuarioId).filter((s) => s.album === "perfil").length >= teto) {
          return {tipo: "teto" as const};
        }
        return {tipo: "criada" as const, storyId: novaStory(dados).id};
      },
    },
    usuarioRepository: {
      buscarPorId: async (uid: string) => usuario(uid),
      buscarPorIds: async (uids: string[]) => uids.map(usuario),
    },
    roleRepository: {
      buscarPorId: async (id: string) => banco.roles.get(id) ?? null,
      buscarPorIds: async (ids: string[]) => ids.flatMap((id) => banco.roles.get(id) ?? []),
    },
    eventoRepository: {
      buscarPorId: async (id: string) => banco.eventos.get(id) ?? null,
      buscarPorIds: async (ids: string[]) => ids.flatMap((id) => banco.eventos.get(id) ?? []),
    },
    roleTelemetriaRepository: {buscarPorId: async (id: string) => banco.telemetrias.get(id) ?? null},
    usuarioRoleRepository: {
      buscarPorId: async (id: string) => banco.vinculos.has(id) ? {aceito: true} : null,
    },
    usuarioEventoRepository: {buscarPorId: async () => null},
    localRepository: {buscarPorIds: async () => []},
    postFotoRepository: {buscarPorIds: async () => []},
    dispositivoRepository: {},
    usuarioLocalFavoritoRepository: {},
    bloqueioRepository: {setDoPar: async () => new Set<string>()},
  };
});

const {storiesAoVivoRouter} = await import("./stories-ao-vivo");
const {usuariosRouter} = await import("./usuarios");

let server: Server;
let base = "";

beforeAll(async () => {
  const app = express();
  app.use(express.json());
  app.use("/stories", storiesAoVivoRouter);
  app.use("/usuarios", usuariosRouter);
  server = app.listen(0);
  await new Promise((ok) => server.once("listening", ok));
  base = `http://127.0.0.1:${(server.address() as AddressInfo).port}`;
});
afterAll(() => {
  server.close();
});

const futuro = () => new Date(Date.now() + 3 * DIA_MS).toISOString();
const ponto = (nome: string) => ({lat: 0, lng: 0, endereco: nome, nome});

beforeEach(() => {
  banco.stories.clear();
  banco.roles.clear();
  banco.eventos.clear();
  banco.telemetrias.clear();
  banco.vinculos.clear();
  banco.clubes.clear();
  banco.avisos = [];
  banco.roles.set("r1", {
    id: "r1", titulo: "Serra", fotoCapaUrl: "c.jpg", criadorId: "ana", acesso: "aberto",
    dataHoraSaida: futuro(), iniciadoEm: null, encerradoEm: null,
    localSaida: ponto("Posto Central"), destinoFinal: ponto("Mirante"),
  });
  banco.roles.set("rf", {
    id: "rf", titulo: "Fechado", fotoCapaUrl: "c.jpg", criadorId: "ana", acesso: "fechado",
    dataHoraSaida: futuro(), iniciadoEm: null, encerradoEm: null,
    localSaida: ponto("Segredo"), destinoFinal: ponto("Mirante"),
  });
  banco.roles.set("rc", {
    id: "rc", titulo: "Clube", fotoCapaUrl: "", criadorId: "ana", acesso: "aberto",
    motoclubeId: "c1", soMembros: true,
    dataHoraSaida: futuro(), iniciadoEm: null, encerradoEm: null,
    localSaida: ponto("X"), destinoFinal: ponto("Y"),
  });
  banco.eventos.set("e1", {
    id: "e1", titulo: "Encontro", fotoCapaUrl: "e.jpg", criadorId: "ana", cancelada: false,
    participacao: "aberto", motoclubeId: null, dataHoraAbertura: futuro(),
    dataHoraEncerramento: null, local: ponto("Praça"),
  });
  banco.eventos.set("er", {
    id: "er", titulo: "Restrito", fotoCapaUrl: "e.jpg", criadorId: "ana", cancelada: false,
    participacao: "fechado", motoclubeId: null, dataHoraAbertura: futuro(),
    dataHoraEncerramento: null, local: ponto("Praça"),
  });
  banco.telemetrias.set("t1", {
    id: "t1", usuarioId: "ana", titulo: "Passeio", publica: true, tracado: "",
    distanciaKm: 12, tempoMovimentoSegundos: 600, velocidadeMediaKmh: 70,
  });
  banco.telemetrias.set("tp", {
    id: "tp", usuarioId: "ana", titulo: "Privado", publica: false, tracado: "",
    distanciaKm: 1, tempoMovimentoSegundos: 60, velocidadeMediaKmh: 60,
  });
});

const chamar = async (metodo: string, caminho: string, uid: string, body?: unknown) => {
  const res = await fetch(`${base}${caminho}`, {
    method: metodo,
    headers: {"Content-Type": "application/json", "x-uid": uid},
    body: body === undefined ? undefined : JSON.stringify(body),
  });
  return {status: res.status, json: await res.json() as Dado};
};

const compartilhar = (uid: string, tipo: string, id: string) =>
  chamar("POST", "/stories/compartilhar", uid, {tipo, id});

describe("SPEC 081 — POST /stories/compartilhar", () => {
  it("cria o card, guarda só {tipo,id} e avisa o autor", async () => {
    const res = await compartilhar("beto", "role", "r1");
    expect(res.status).toBe(201);
    const story = banco.stories.get(res.json.storyId as string);
    expect(story).toMatchObject({
      album: "perfil", fotoUrl: "", storagePath: "", postId: null,
      conteudo: {tipo: "role", id: "r1"},
    });
    expect(banco.avisos).toEqual([{para: "ana", ator: "beto", nome: "beto", rotulo: "rolê"}]);
  });

  it("duplicada devolve 200 com o mesmo id e não avisa de novo", async () => {
    const um = await compartilhar("beto", "evento", "e1");
    const dois = await compartilhar("beto", "evento", "e1");
    expect(dois.status).toBe(200);
    expect(dois.json.storyId).toBe(um.json.storyId);
    expect(banco.stories.size).toBe(1);
    expect(banco.avisos).toHaveLength(1);
  });

  it("não avisa quando o autor compartilha o próprio item", async () => {
    expect((await compartilhar("ana", "telemetria", "t1")).status).toBe(201);
    expect(banco.avisos).toHaveLength(0);
  });

  it("404 para item apagado ou evento cancelado; 400 para corpo inválido", async () => {
    expect((await compartilhar("beto", "role", "nao-existe")).status).toBe(404);
    (banco.eventos.get("e1") as Dado).cancelada = true;
    expect((await compartilhar("beto", "evento", "e1")).status).toBe(404);
    expect((await compartilhar("beto", "local", "x")).status).toBe(400);
  });

  it("403 para rolê de clube de quem é de fora e telemetria privada de outro", async () => {
    expect((await compartilhar("beto", "role", "rc")).status).toBe(403);
    expect((await compartilhar("beto", "telemetria", "tp")).status).toBe(403);
    banco.clubes.set("caio", "c1");
    expect((await compartilhar("caio", "role", "rc")).status).toBe(201);
  });

  it("rolê e evento restritos podem ir para o story (Q7)", async () => {
    expect((await compartilhar("beto", "role", "rf")).status).toBe(201);
    expect((await compartilhar("beto", "evento", "er")).status).toBe(201);
  });

  it("429 no teto de 5 somando foto e card", async () => {
    for (let i = 0; i < 3; i += 1) {
      banco.stories.set(`foto${i}`, {
        id: `foto${i}`, usuarioId: "beto", album: "perfil", fotoUrl: "x", postId: `p${i}`,
        createdAt: new Date().toISOString(), expiresAt: futuro(), conteudo: null,
      } as unknown as StoryLocal);
    }
    expect((await compartilhar("beto", "role", "r1")).status).toBe(201);
    expect((await compartilhar("beto", "evento", "e1")).status).toBe(201);
    const cheio = await compartilhar("beto", "telemetria", "t1");
    expect(cheio.status).toBe(429);
    expect(cheio.json.erro).toBe("Você já postou 5 stories no seu perfil hoje");
  });
});

describe("SPEC 081 — listagem do story de perfil", () => {
  const listar = async (dono: string, leitor: string) =>
    (await chamar("GET", `/usuarios/${dono}/stories`, leitor)).json.stories as Dado[];

  it("rolê fechado esconde a saída de quem não foi aceito; aceito vê", async () => {
    await compartilhar("beto", "role", "rf");
    const [visto] = await listar("beto", "caio");
    expect(visto.conteudo).toMatchObject({tipo: "role", saidaOculta: true});
    expect((visto.conteudo as Dado).saidaNome).toBe("Local revelado após a aprovação");
    banco.vinculos.add("caio_rf");
    const [aceito] = await listar("beto", "caio");
    expect(aceito.conteudo).toMatchObject({saidaOculta: false, saidaNome: "Segredo"});
  });

  it("evento restrito esconde a hora de quem não entrou", async () => {
    await compartilhar("beto", "evento", "er");
    const [visto] = await listar("beto", "caio");
    expect(visto.conteudo).toMatchObject({tipo: "evento", dataHora: null, localNome: ""});
  });

  it("pula story de rolê apagado e de evento cancelado, e mantém encerrado", async () => {
    await compartilhar("beto", "role", "r1");
    await compartilhar("beto", "evento", "e1");
    await compartilhar("beto", "telemetria", "t1");
    banco.roles.delete("r1");
    (banco.eventos.get("e1") as Dado).cancelada = true;
    const lista = await listar("beto", "caio");
    expect(lista.map((s) => (s.conteudo as Dado).tipo)).toEqual(["telemetria"]);
    const resumo = await chamar("GET", "/usuarios/beto/stories?resumo=1", "caio");
    expect(resumo.json.storiesAtivas).toBe(1);
  });

  it("evento que já aconteceu continua com o selo encerrado", async () => {
    // SPEC 092 AM2: sem encerramento vale até o fim do dia; aqui o evento tem encerramento vencido.
    const e = banco.eventos.get("e1") as Dado;
    e.dataHoraAbertura = new Date(Date.now() - 3 * 3600_000).toISOString();
    e.dataHoraEncerramento = new Date(Date.now() - 1000).toISOString();
    await compartilhar("beto", "evento", "e1");
    const [s] = await listar("beto", "caio");
    expect(s.conteudo).toMatchObject({tipo: "evento", encerrado: true});
  });
});
