import {beforeEach, describe, expect, it, vi} from "vitest";

const usuarios = new Map<string, {admin?: boolean; organizador?: unknown}>();
const membros = new Map<string, {motoclubeId: string; papel: "lider" | "membro"}>();
const clubes = new Map<string, {id: string; status: string; liderId: string | null; tipo?: string}>();

vi.mock("../repositories", () => ({
  usuarioRepository: {buscarPorId: vi.fn(async (uid: string) => usuarios.get(uid) ?? null)},
  motoclubeRepository: {
    membroAtivoDoUsuario: vi.fn(async (uid: string) => membros.get(uid) ?? null),
    membrosAtivosDoUsuario: vi.fn(async (uid: string) => {
      const m = membros.get(uid);
      return m ? [m] : [];
    }),
    buscarPorId: vi.fn(async (id: string) => clubes.get(id) ?? null),
  },
}));

const {podeGerenciarEvento, resolverClubeDoEvento} = await import("./permissao-evento");

beforeEach(() => {
  usuarios.clear();
  membros.clear();
  clubes.clear();
  usuarios.set("admin", {admin: true});
  usuarios.set("lider", {});
  usuarios.set("membro", {});
  usuarios.set("piloto", {});
  usuarios.set("org", {
    organizador: {status: "aprovado", permissoes: ["criarEvento"]},
  });
  usuarios.set("orgPendente", {
    organizador: {status: "pendente", permissoes: ["criarEvento"]},
  });
  clubes.set("rrc", {id: "rrc", status: "ativo", liderId: "lider"});
  clubes.set("outro", {id: "outro", status: "ativo", liderId: "x"});
  clubes.set("velho", {id: "velho", status: "arquivado", liderId: "y"});
  membros.set("lider", {motoclubeId: "rrc", papel: "lider"});
  membros.set("membro", {motoclubeId: "rrc", papel: "membro"});
});

describe("líder de Grupo", () => {
  beforeEach(() => {
    clubes.set("grp", {id: "grp", status: "ativo", liderId: "gl", tipo: "grupo"});
    usuarios.set("gl", {});
    usuarios.set("glOrg", {organizador: {status: "aprovado", permissoes: ["criarEvento"]}});
    clubes.set("grp2", {id: "grp2", status: "ativo", liderId: "glOrg", tipo: "grupo"});
    membros.set("gl", {motoclubeId: "grp", papel: "lider"});
    membros.set("glOrg", {motoclubeId: "grp2", papel: "lider"});
  });

  it("sem criarEvento não cria evento (criar rolê é livre)", async () => {
    expect(await resolverClubeDoEvento("gl", null)).toMatchObject({ok: false, status: 403});
    expect(await resolverClubeDoEvento("gl", "grp")).toMatchObject({ok: false, status: 403});
  });

  it("com criarEvento cria, do grupo ou aberto", async () => {
    expect(await resolverClubeDoEvento("glOrg", "grp2")).toEqual({ok: true, motoclubeId: "grp2"});
    expect(await resolverClubeDoEvento("glOrg", null)).toEqual({ok: true, motoclubeId: null});
  });
});

describe("resolverClubeDoEvento", () => {
  it("admin cria sem clube ou com qualquer clube ativo", async () => {
    expect(await resolverClubeDoEvento("admin", null)).toEqual({ok: true, motoclubeId: null});
    expect(await resolverClubeDoEvento("admin", "outro")).toEqual({ok: true, motoclubeId: "outro"});
  });

  it("admin com clube arquivado ou inexistente é 404", async () => {
    expect(await resolverClubeDoEvento("admin", "velho")).toMatchObject({ok: false, status: 404});
    expect(await resolverClubeDoEvento("admin", "nada")).toMatchObject({ok: false, status: 404});
  });

  it("líder sempre publica pelo próprio clube, mesmo sem mandar o id", async () => {
    expect(await resolverClubeDoEvento("lider", null)).toEqual({ok: true, motoclubeId: "rrc"});
    expect(await resolverClubeDoEvento("lider", "rrc")).toEqual({ok: true, motoclubeId: "rrc"});
  });

  it("líder não publica por outro clube", async () => {
    expect(await resolverClubeDoEvento("lider", "outro")).toMatchObject({ok: false, status: 403});
  });

  it("membro comum e piloto sem clube não criam evento", async () => {
    expect(await resolverClubeDoEvento("membro", null)).toMatchObject({ok: false, status: 403});
    expect(await resolverClubeDoEvento("piloto", "rrc")).toMatchObject({ok: false, status: 403});
  });

  it("líder que perdeu a liderança (clube com outro líder) não cria", async () => {
    clubes.set("rrc", {id: "rrc", status: "ativo", liderId: "novo"});
    expect(await resolverClubeDoEvento("lider", null)).toMatchObject({ok: false, status: 403});
  });
});

describe("podeGerenciarEvento", () => {
  it("admin gerencia qualquer evento", async () => {
    expect(await podeGerenciarEvento("admin", null)).toBe(true);
    expect(await podeGerenciarEvento("admin", "outro")).toBe(true);
  });

  it("o líder atual gerencia só os eventos do clube dele", async () => {
    expect(await podeGerenciarEvento("lider", "rrc")).toBe(true);
    expect(await podeGerenciarEvento("lider", "outro")).toBe(false);
    expect(await podeGerenciarEvento("lider", null)).toBe(false);
  });

  it("membro comum não gerencia", async () => {
    expect(await podeGerenciarEvento("membro", "rrc")).toBe(false);
  });

  it("quem assume a liderança passa a gerenciar os eventos do clube", async () => {
    clubes.set("rrc", {id: "rrc", status: "ativo", liderId: "membro"});
    expect(await podeGerenciarEvento("membro", "rrc")).toBe(true);
    expect(await podeGerenciarEvento("lider", "rrc")).toBe(false);
  });
});

describe("organizador (SPEC 080)", () => {
  it("cria evento sem clube, nunca de um clube", async () => {
    expect(await resolverClubeDoEvento("org", null)).toEqual({ok: true, motoclubeId: null});
    expect(await resolverClubeDoEvento("org", "rrc")).toMatchObject({ok: false, status: 403});
  });

  it("pendente não cria", async () => {
    expect(await resolverClubeDoEvento("orgPendente", null)).toMatchObject({ok: false, status: 403});
  });

  it("gerencia o evento sem clube que criou", async () => {
    expect(await podeGerenciarEvento("org", null, "org")).toBe(true);
    expect(await podeGerenciarEvento("org", null, "outro")).toBe(false);
    expect(await podeGerenciarEvento("org", "rrc", "org")).toBe(false);
    // SPEC 093 AB4: o criador mantém o controle mesmo sem a permissão hoje.
    expect(await podeGerenciarEvento("piloto", null, "piloto")).toBe(true);
    expect(await podeGerenciarEvento("piloto", null, "outro")).toBe(false);
  });
});
