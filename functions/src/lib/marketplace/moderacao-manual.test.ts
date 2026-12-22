import {beforeEach, describe, expect, it, vi} from "vitest";

const m = vi.hoisted(() => ({
  anuncio: null as Record<string, unknown> | null,
  config: {} as Record<string, unknown>,
  atualizar: vi.fn(async () => undefined),
  avisar: vi.fn(async () => undefined),
  ia: vi.fn(async () => ({ok: false, erro: "x", modelo: "m"})),
}));

vi.mock("../log", () => ({
  log: {info: vi.fn(), warn: vi.fn(), error: vi.fn()},
  erroDe: (e: unknown) => ({detalhe: String(e)}),
}));
vi.mock("../notificacoes", () => ({
  notificarAdminsAnuncio: m.avisar,
  notificarAnuncioAprovado: vi.fn(),
  notificarAnuncioRecusado: vi.fn(),
}));
vi.mock("./moderacao-ia", () => ({moderarComIa: m.ia}));
vi.mock("./config", async () => {
  const {lerConfigMarketplace} = await import("./regras");
  return {carregarConfigMarketplace: async () => lerConfigMarketplace(m.config)};
});
vi.mock("../../repositories", () => ({
  marketplaceRepository: {
    buscarAnuncio: async () => m.anuncio,
    atualizarAnuncio: m.atualizar,
  },
  usuarioRepository: {listarAdmins: async () => ["adm"]},
}));

const {processarModeracao} = await import("./servico");

const anuncio = (moderacao: Record<string, unknown> = {}) => ({
  titulo: "Capacete",
  estado: "em_analise",
  fotos: [],
  moderacao: {pendenteIa: true, solicitacaoId: "s1", contexto: "criacao", ...moderacao},
});

describe("moderação do Marketplace sem IA (padrão)", () => {
  beforeEach(() => {
    vi.clearAllMocks();
    m.config = {};
  });

  it("anúncio novo vai para a fila, avisa o admin e não chama a IA nem publica", async () => {
    m.anuncio = anuncio();
    await processarModeracao("a1", "s1");
    expect(m.ia).not.toHaveBeenCalled();
    expect(m.atualizar).toHaveBeenCalledTimes(1);
    const campos = (m.atualizar.mock.calls as unknown[][])[0][1] as Record<string, unknown>;
    expect(campos).toMatchObject({"moderacao.pendenteAdmin": true, "moderacao.motivoFila": "novo"});
    expect(campos).not.toHaveProperty("estado");
    expect(m.avisar).toHaveBeenCalledWith(["adm"], "Capacete", "anúncio novo");
  });

  it("edição entra como editado e denúncia aberta não some", async () => {
    m.anuncio = anuncio({contexto: "edicao"});
    await processarModeracao("a1", "s1");
    m.anuncio = anuncio({contexto: "edicao", motivoFila: "denuncia"});
    await processarModeracao("a1", "s1");
    const motivos = (m.atualizar.mock.calls as unknown[][])
      .map((c) => (c[1] as Record<string, unknown>)["moderacao.motivoFila"]);
    expect(motivos).toEqual(["editado", "denuncia"]);
  });

  it("só chama a IA com moderacaoIa ligada", async () => {
    m.config = {moderacaoIa: true};
    m.anuncio = anuncio();
    await processarModeracao("a1", "s1");
    expect(m.ia).toHaveBeenCalledTimes(1);
  });
});
