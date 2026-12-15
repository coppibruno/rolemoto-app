import type {AddressInfo} from "node:net";
import type {Server} from "node:http";
import express, {Router} from "express";
import type {NextFunction, Request, Response} from "express";
import {afterAll, beforeAll, beforeEach, describe, expect, it, vi} from "vitest";
import type {Role, RoleCreate, RoleUpdate} from "../types/role";
import type {UsuarioRole} from "../types/usuario-role";

const banco = vi.hoisted(() => ({
  roles: new Map<string, Role>(),
  vinculos: new Map<string, UsuarioRole>(),
  flags: {comboio: false, sos: false},
  verificados: new Set<string>(),
  seq: 0,
}));

const espias = vi.hoisted(() => ({
  aoEncerrar: vi.fn(async (..._args: unknown[]) => undefined),
  agendar: vi.fn(async (..._args: unknown[]) => undefined),
  remarcar: vi.fn(async (..._args: unknown[]) => undefined),
  cancelar: vi.fn(async (..._args: unknown[]) => undefined),
  disparar: vi.fn(async (..._args: unknown[]) => 0),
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

vi.mock("../lib/lembretes", () => ({
  agendarLembrete: async () => undefined,
  cancelarLembrete: async () => undefined,
  cancelarLembretesDoRole: async () => undefined,
  reagendarLembretesDoRole: async () => undefined,
}));

vi.mock("../lib/role-ao-vivo", () => ({
  agendarTarefasAoVivo: espias.agendar,
  cancelarTarefasAoVivo: espias.cancelar,
  remarcarTarefasAoVivo: espias.remarcar,
}));

vi.mock("../lib/envio-role-ao-vivo", () => ({dispararInicioRoleAoVivo: espias.disparar}));
vi.mock("../lib/encerrar-role", () => ({aoEncerrarRole: espias.aoEncerrar}));

vi.mock("../lib/config-role-ao-vivo", () => ({
  carregarConfigRoleAoVivo: async () => ({
    duracaoPadraoHoras: 12,
    inicioAntecipadoMaxMin: 60,
  }),
  carregarFlagsAoVivo: async () => ({...banco.flags}),
}));

vi.mock("../lib/notificacoes", () => ({
  notificarPedidoVaga: async () => ({tokens: 0, sucesso: 0, falha: 0, erros: []}),
  notificarEntradaRole: async () => ({tokens: 0, sucesso: 0, falha: 0, erros: []}),
  notificarCancelamentoRole: async () => ({tokens: 0, sucesso: 0, falha: 0, erros: []}),
}));

vi.mock("../lib/participantes", () => ({
  blocoVazio: () => ({total: 0, destaques: []}),
  enriquecerParticipantesRoles: async () => new Map(),
  listarParticipantesRole: async () => [],
}));

vi.mock("./feedback-role", () => ({feedbackRoleRouter: Router()}));

vi.mock("../repositories", () => ({
  roleRepository: {
    listar: async () => [...banco.roles.values()],
    buscarPorId: async (id: string) => {
      const role = banco.roles.get(id);
      return role ? structuredClone(role) : null;
    },
    criar: async (dados: RoleCreate) => {
      banco.seq += 1;
      const role: Role = {
        ...dados,
        fixado: false,
        iniciadoEm: null,
        iniciadoPor: null,
        encerradoEm: null,
        id: `role${banco.seq}`,
        createdAt: new Date().toISOString(),
        updatedAt: new Date().toISOString(),
      };
      banco.roles.set(role.id, role);
      return structuredClone(role);
    },
    atualizar: async (id: string, dados: RoleUpdate) => {
      const atual = banco.roles.get(id);
      if (!atual) return null;
      const novo = {...atual, ...dados} as Role;
      banco.roles.set(id, novo);
      return structuredClone(novo);
    },
  },
  motoclubeRepository: {
    buscarPorId: async () => null,
    buscarPorIds: async () => [],
    listarMembrosAtivos: async () => [],
    uidsQueJaForamMembros: async () => [],
  },
  usuarioRepository: {
    buscarPorId: async (uid: string) => ({
      uid,
      nome: "Ana Lima",
      apelido: "ana",
      fotoUrl: "",
      verificadoLocalizacaoAoVivo: banco.verificados.has(uid),
    }),
    buscarPorIds: async () => [],
  },
  usuarioRoleRepository: {
    listarPorUsuario: async () => [],
    contarConfirmados: async () => 0,
    buscarPorUsuarioERole: async (uid: string, roleId: string) =>
      banco.vinculos.get(`${uid}_${roleId}`) ?? null,
    listarConfirmadosDoRole: async () => [],
  },
  usuarioRoleFeedbackRepository: {},
  bloqueioRepository: {setDoPar: async () => new Set<string>()},
  seguirRepository: {
    vinculosCom: async (_uid: string, uids: string[]) =>
      new Map(uids.map((id) => [id, {seguidoPorMim: false, segueVoce: false}])),
  },
}));

const {rolesRouter} = await import("./roles");

const MIN = 60 * 1000;
const HORA = 60 * MIN;
const DIA = 24 * HORA;
const BLUMENAU = {lat: -26.9189, lng: -49.0661, endereco: "Blumenau, SC", nome: "Posto"};
const JOINVILLE = {lat: -26.3045, lng: -48.8487, endereco: "Joinville, SC", nome: "Mirante"};

const roleCom = (id: string, saidaMs: number, extra: Partial<Role> = {}): Role => ({
  id,
  titulo: "Serra",
  descricao: "",
  fotoCapaUrl: "",
  ritmo: "moderada",
  dataHoraSaida: new Date(saidaMs).toISOString(),
  localSaida: BLUMENAU,
  paradas: [],
  destinoFinal: JOINVILLE,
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
});

const vincular = (uid: string, roleId: string, aceito: boolean) => {
  const agora = new Date().toISOString();
  banco.vinculos.set(`${uid}_${roleId}`, {
    id: `${uid}_${roleId}`,
    usuarioId: uid,
    roleId,
    criadorId: "ana",
    aceito,
    notificar: true,
    createdAt: agora,
    updatedAt: agora,
    aceitoEm: aceito ? agora : null,
    recusadoEm: null,
  });
};

let server: Server;
let base = "";

beforeAll(async () => {
  const app = express();
  app.use(express.json());
  app.use("/roles", rolesRouter);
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
  banco.flags = {comboio: false, sos: false};
  banco.verificados.clear();
  banco.seq = 0;
  espias.aoEncerrar.mockClear();
  espias.agendar.mockClear();
  espias.remarcar.mockClear();
  espias.cancelar.mockClear();
  espias.disparar.mockClear();
});

const chamar = async (
  metodo: string,
  caminho: string,
  body?: unknown,
  uid: string | null = "ana",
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

const corpo = (extra: Record<string, unknown> = {}) => ({
  titulo: "Serra aberta",
  ritmo: "moderada",
  dataHoraSaida: new Date(Date.now() + 3 * DIA).toISOString(),
  localSaida: BLUMENAU,
  destinoFinal: JOINVILLE,
  ...extra,
});

describe("previsão de término removida — SPEC 076 CR4", () => {
  it("POST ignora dataHoraFimPrevisto: não valida nem grava", async () => {
    const saida = Date.now() + 3 * DIA;
    const res = await chamar("POST", "/roles", corpo({
      dataHoraSaida: new Date(saida).toISOString(),
      dataHoraFimPrevisto: new Date(saida - HORA).toISOString(),
    }));
    expect(res.status).toBe(201);
    expect(res.json.dataHoraFimPrevisto).toBeNull();
    expect(espias.agendar).toHaveBeenCalledTimes(1);
  });
});

describe("localização ao vivo — SPEC 076 CR6", () => {
  it("qualquer piloto, verificado ou não, cria rolê com localização ao vivo", async () => {
    const res = await chamar("POST", "/roles", corpo({localizacaoAoVivo: true}));
    expect(res.status).toBe(201);
    expect(res.json.localizacaoAoVivo).toBe(true);
  });

  it("verificado cria rolê marcado; sem o campo vale false", async () => {
    banco.verificados.add("ana");
    const marcado = await chamar("POST", "/roles", corpo({localizacaoAoVivo: true}));
    expect(marcado.status).toBe(201);
    expect(marcado.json.localizacaoAoVivo).toBe(true);
    const comum = await chamar("POST", "/roles", corpo());
    expect(comum.json.localizacaoAoVivo).toBe(false);
  });

  it("central só liga comboio e SOS em rolê marcado", async () => {
    banco.flags = {comboio: true, sos: true};
    banco.roles.set("r1", roleCom("r1", Date.now() - HORA, {localizacaoAoVivo: false}));
    const sem = await chamar("GET", "/roles/r1/ao-vivo");
    expect(sem.json.flags).toEqual({comboio: false, sos: false});
    banco.roles.set("r2", roleCom("r2", Date.now() - HORA));
    const com = await chamar("GET", "/roles/r2/ao-vivo");
    expect(com.json.flags).toEqual({comboio: true, sos: true});
  });
});

describe("iniciar rolê — SPEC 076 CR5", () => {
  it("só o líder inicia", async () => {
    banco.roles.set("r1", roleCom("r1", Date.now() + 30 * MIN));
    vincular("bia", "r1", true);
    expect((await chamar("POST", "/roles/r1/iniciar", undefined, "bia")).status).toBe(403);
  });

  it("mais de 60 min antes da saída dá 409 cedo_demais", async () => {
    banco.roles.set("r1", roleCom("r1", Date.now() + 2 * HORA));
    const res = await chamar("POST", "/roles/r1/iniciar");
    expect(res.status).toBe(409);
    expect(res.json.codigo).toBe("cedo_demais");
  });

  it("inicia, vira ao vivo, dispara os passos e é idempotente", async () => {
    banco.roles.set("r1", roleCom("r1", Date.now() + 30 * MIN));
    expect((await chamar("GET", "/roles/r1")).json.status).toBe("agendado");
    const res = await chamar("POST", "/roles/r1/iniciar");
    expect(res.status).toBe(200);
    expect(res.json.status).toBe("ao_vivo");
    expect(banco.roles.get("r1")?.iniciadoEm).toBeTruthy();
    expect(espias.disparar).toHaveBeenCalledTimes(1);
    expect(espias.remarcar).toHaveBeenCalledTimes(1);
    const de_novo = await chamar("POST", "/roles/r1/iniciar");
    expect(de_novo.status).toBe(200);
    expect(espias.disparar).toHaveBeenCalledTimes(1);
  });

  it("rolê já encerrado dá 409", async () => {
    banco.roles.set("r1", roleCom("r1", Date.now() - 13 * HORA));
    expect((await chamar("POST", "/roles/r1/iniciar")).status).toBe(409);
  });
});

describe("status no detalhe e na listagem — AV3", () => {
  it("detalhe traz ao_vivo dentro da janela e agendado antes", async () => {
    banco.roles.set("vivo", roleCom("vivo", Date.now() - HORA));
    banco.roles.set("depois", roleCom("depois", Date.now() + DIA));
    expect((await chamar("GET", "/roles/vivo")).json.status).toBe("ao_vivo");
    expect((await chamar("GET", "/roles/depois")).json.status).toBe("agendado");
  });

  it("listagem e detalhe trazem o mesmo status", async () => {
    banco.roles.set("r1", roleCom("r1", Date.now() + 2 * DIA, {criadorId: "bia"}));
    const lista = await chamar("GET", "/roles?lat=-26.9189&lng=-49.0661");
    expect(lista.status).toBe(200);
    const item = (lista.json as {id: string; status: string}[]).find((r) => r.id === "r1");
    const detalhe = await chamar("GET", "/roles/r1");
    expect(item?.status).toBe(detalhe.json.status);
  });
});

describe("encerrar — AV4", () => {
  it("só o líder encerra", async () => {
    banco.roles.set("r1", roleCom("r1", Date.now() - HORA));
    vincular("bia", "r1", true);
    const res = await chamar("POST", "/roles/r1/encerrar", undefined, "bia");
    expect(res.status).toBe(403);
    expect(espias.aoEncerrar).not.toHaveBeenCalled();
  });

  it("fora do ao vivo dá 409", async () => {
    banco.roles.set("antes", roleCom("antes", Date.now() + DIA));
    banco.roles.set("depois", roleCom("depois", Date.now() - 13 * HORA));
    expect((await chamar("POST", "/roles/antes/encerrar")).status).toBe(409);
    expect((await chamar("POST", "/roles/depois/encerrar")).status).toBe(409);
    expect(espias.aoEncerrar).not.toHaveBeenCalled();
  });

  it("ao vivo grava encerradoEm, chama o ponto de extensão e o status vira encerrado", async () => {
    banco.roles.set("r1", roleCom("r1", Date.now() - HORA));
    const res = await chamar("POST", "/roles/r1/encerrar");
    expect(res.status).toBe(200);
    expect(res.json.status).toBe("encerrado");
    expect(typeof res.json.encerradoEm).toBe("string");
    expect(banco.roles.get("r1")?.encerradoEm).toBe(res.json.encerradoEm);
    expect(espias.aoEncerrar).toHaveBeenCalledWith("r1", "lider");
    expect((await chamar("GET", "/roles/r1")).json.status).toBe("encerrado");
    expect((await chamar("POST", "/roles/r1/encerrar")).status).toBe(409);
  });

  it("rolê inexistente dá 404", async () => {
    expect((await chamar("POST", "/roles/nada/encerrar")).status).toBe(404);
  });
});

describe("central do rolê — AV7", () => {
  it("não participante e pendente recebem 403", async () => {
    banco.roles.set("r1", roleCom("r1", Date.now() - HORA));
    vincular("caio", "r1", false);
    expect((await chamar("GET", "/roles/r1/ao-vivo", undefined, "bia")).status).toBe(403);
    expect((await chamar("GET", "/roles/r1/ao-vivo", undefined, "caio")).status).toBe(403);
  });

  it("aceito vê status e flags, sem ser líder", async () => {
    banco.roles.set("r1", roleCom("r1", Date.now() - HORA));
    vincular("bia", "r1", true);
    banco.flags = {comboio: true, sos: false};
    const res = await chamar("GET", "/roles/r1/ao-vivo", undefined, "bia");
    expect(res.status).toBe(200);
    expect(res.json.status).toBe("ao_vivo");
    expect(res.json.souLider).toBe(false);
    expect(res.json.flags).toEqual({comboio: true, sos: false});
    expect(res.json.role.id).toBe("r1");
  });

  it("o criador é líder", async () => {
    banco.roles.set("r1", roleCom("r1", Date.now() + DIA));
    const res = await chamar("GET", "/roles/r1/ao-vivo");
    expect(res.status).toBe(200);
    expect(res.json.souLider).toBe(true);
    expect(res.json.status).toBe("agendado");
  });
});
