import {describe, expect, it} from "vitest";
import {
  avisoDaFaixa,
  corpoPushAviso,
  corpoPushMensagem,
  diaSaoPaulo,
  lerAnexoPedido,
  podeApagarMensagem,
  podeEnviarAviso,
  previaDoChat,
  validarEnvio,
  validarTextoChat,
} from "./clube-chat";
import {
  estaNoClube,
  liberaSolicitacaoEm,
  podeRemover,
  roleVisivelPara,
  statusSolicitacaoEfetivo,
  validarConvite,
  validarMensagemSolicitacao,
  decidirSaida,
  ordenarMembros,
} from "./motoclube";

const ctx = (papel: "lider" | "admin" | "membro", extra = {}) => ({
  papel,
  chatAberto: false,
  arquivado: false,
  semLider: false,
  ...extra,
});

describe("chat do clube — envio", () => {
  it("chat fechado: membro recebe 403, diretoria escreve", () => {
    expect(validarEnvio("normal", ctx("membro"))).toMatchObject({ok: false, status: 403});
    expect(validarEnvio("normal", ctx("admin"))).toEqual({ok: true, tipo: "normal"});
    expect(validarEnvio("normal", ctx("lider"))).toEqual({ok: true, tipo: "normal"});
  });

  it("chat aberto: membro escreve mensagem normal, mas não aviso", () => {
    const aberto = ctx("membro", {chatAberto: true});
    expect(validarEnvio("normal", aberto)).toEqual({ok: true, tipo: "normal"});
    expect(validarEnvio("aviso", aberto)).toMatchObject({ok: false, status: 403});
  });

  it("clube sem líder: admin escreve, mas ninguém manda aviso", () => {
    const semLider = ctx("admin", {semLider: true});
    expect(validarEnvio("normal", semLider).ok).toBe(true);
    expect(validarEnvio("aviso", semLider)).toMatchObject({ok: false, status: 403});
    expect(podeEnviarAviso(ctx("admin", {semLider: true}))).toBe(false);
    expect(podeEnviarAviso(ctx("lider"))).toBe(true);
  });

  it("clube arquivado: 409 para qualquer envio", () => {
    expect(validarEnvio("normal", ctx("lider", {arquivado: true})))
      .toMatchObject({ok: false, status: 409});
  });

  it("tipo inválido", () => {
    expect(validarEnvio("sistema", ctx("lider"))).toMatchObject({ok: false, status: 400});
  });

  it("texto: 1 a 1000 caracteres, sem só espaços", () => {
    expect(validarTextoChat("  oi  ")).toBe("oi");
    expect(validarTextoChat("   ")).toMatchObject({ok: false});
    expect(validarTextoChat("a".repeat(1001))).toMatchObject({ok: false});
    expect(validarTextoChat("a".repeat(1000))).toBe("a".repeat(1000));
    expect(validarTextoChat(5)).toMatchObject({ok: false});
  });
});

describe("chat do clube — apagar e faixa", () => {
  it("autor, líder e admin apagam; membro não apaga a dos outros; sistema nunca", () => {
    expect(podeApagarMensagem("a", "membro", "a", "normal")).toBe(true);
    expect(podeApagarMensagem("a", "membro", "b", "normal")).toBe(false);
    expect(podeApagarMensagem("a", "admin", "b", "aviso")).toBe(true);
    expect(podeApagarMensagem("a", "lider", null, "sistema")).toBe(false);
  });

  it("faixa do último aviso dura 7 dias", () => {
    const agora = new Date("2026-12-15T12:00:00Z");
    const dias = (n: number) => new Date(agora.getTime() - n * 86400000).toISOString();
    expect(avisoDaFaixa({ultimoAvisoId: "x", ultimoAvisoEm: dias(6)}, agora)).toBe("x");
    expect(avisoDaFaixa({ultimoAvisoId: "x", ultimoAvisoEm: dias(8)}, agora)).toBeNull();
    expect(avisoDaFaixa({ultimoAvisoId: null, ultimoAvisoEm: null}, agora)).toBeNull();
  });

  it("dia no fuso de São Paulo", () => {
    expect(diaSaoPaulo(new Date("2026-12-15T02:30:00Z"))).toBe("2026-12-14");
    expect(diaSaoPaulo(new Date("2026-12-15T12:00:00Z"))).toBe("2026-12-15");
  });

  it("anexo: só rolê ou evento", () => {
    expect(lerAnexoPedido(undefined)).toBeNull();
    expect(lerAnexoPedido({tipo: "role", id: "r1"})).toEqual({tipo: "role", id: "r1"});
    expect(lerAnexoPedido({tipo: "foto", id: "r1"})).toMatchObject({ok: false});
    expect(lerAnexoPedido({tipo: "role", id: "a/b"})).toMatchObject({ok: false});
  });
});

describe("chat do clube — textos de push", () => {
  it("aviso: corta em ~180 e junta o anexo", () => {
    const longo = "x".repeat(300);
    expect(corpoPushAviso(longo, null).length).toBeLessThanOrEqual(180);
    expect(corpoPushAviso("Saída às 8h", {
      tipo: "role", id: "1", titulo: "Serra", capaUrl: null, data: "",
    })).toBe("Saída às 8h · Rolê: Serra");
  });

  it("mensagem: a partir da 2ª não lida vira 'N novas mensagens'", () => {
    expect(corpoPushMensagem("Ana", "oi", 1)).toBe("Ana: oi");
    expect(corpoPushMensagem("Ana", "oi", 3)).toBe("3 novas mensagens");
  });

  it("prévia do aviso leva o prefixo", () => {
    expect(previaDoChat("Reunião", "aviso")).toBe("⚠️ AVISO: Reunião");
    expect(previaDoChat("oi", "normal")).toBe("oi");
    expect(previaDoChat("", null)).toBe("");
  });
});

describe("clube — papéis, convite e solicitação", () => {
  it("admin remove só membro; líder remove todos", () => {
    expect(podeRemover("admin", "membro")).toBe(true);
    expect(podeRemover("admin", "admin")).toBe(false);
    expect(podeRemover("admin", "lider")).toBe(false);
    expect(podeRemover("lider", "admin")).toBe(true);
    expect(podeRemover("membro", "membro")).toBe(false);
  });

  it("decidirSaida: admin remove membro, não remove admin", () => {
    expect(decidirSaida({uid: "a", papel: "admin"}, {uid: "m", papel: "membro"}, 5))
      .toEqual({ok: true, tipo: "remover"});
    expect(decidirSaida({uid: "a", papel: "admin"}, {uid: "b", papel: "admin"}, 5))
      .toMatchObject({ok: false, status: 403});
  });

  it("admin convida; membro não", () => {
    const base = {
      clube: {status: "ativo" as const, liderId: "l"},
      liderUid: "x",
      convidadoUid: "y",
      convidadoExiste: true,
      clubeDoConvidado: null,
      bloqueado: false,
      convitesDoClubeParaEle: [],
      agora: new Date(),
    };
    expect(validarConvite({...base, papelConvidante: "admin"}).ok).toBe(true);
    expect(validarConvite({...base, papelConvidante: "membro"})).toMatchObject({status: 403});
  });

  it("ordem dos membros: líder, admin, membro", () => {
    const m = (papel: "lider" | "admin" | "membro", entrouEm: string) =>
      ({papel, cargo: null, entrouEm});
    const r = ordenarMembros([m("membro", "1"), m("admin", "2"), m("lider", "3")]);
    expect(r.map((x) => x.papel)).toEqual(["lider", "admin", "membro"]);
  });

  it("mensagem da solicitação: opcional até 200", () => {
    expect(validarMensagemSolicitacao(undefined)).toBeNull();
    expect(validarMensagemSolicitacao("  ")).toBeNull();
    expect(validarMensagemSolicitacao("oi")).toBe("oi");
    expect(validarMensagemSolicitacao("a".repeat(201))).toMatchObject({ok: false});
  });

  it("carência de 7 dias depois da recusa", () => {
    const agora = new Date("2026-12-15T12:00:00Z");
    const recusadaHa = (d: number) => ({
      status: "recusada",
      respondidaEm: new Date(agora.getTime() - d * 86400000).toISOString(),
    });
    expect(liberaSolicitacaoEm(recusadaHa(3), agora)).toBe("2026-12-19T12:00:00.000Z");
    expect(liberaSolicitacaoEm(recusadaHa(8), agora)).toBeNull();
    expect(liberaSolicitacaoEm({status: "cancelada", respondidaEm: null}, agora)).toBeNull();
    expect(liberaSolicitacaoEm(null, agora)).toBeNull();
  });

  it("pendente vencida vale expirada", () => {
    const agora = new Date("2026-12-15T12:00:00Z");
    expect(statusSolicitacaoEfetivo({status: "pendente", expiraEm: "2026-12-01T00:00:00Z"}, agora))
      .toBe("expirada");
    expect(statusSolicitacaoEfetivo({status: "pendente", expiraEm: "2027-01-01T00:00:00Z"}, agora))
      .toBe("pendente");
  });

  it("rolê só para membros vale para o Motoclube e para Grupos do leitor", () => {
    const role = {motoclubeId: "g1", soMembros: true};
    expect(roleVisivelPara(role, ["m1", "g1"])).toBe(true);
    expect(roleVisivelPara(role, ["m1"])).toBe(false);
    expect(roleVisivelPara(role, "g1")).toBe(true);
    expect(roleVisivelPara(role, null)).toBe(false);
    expect(estaNoClube([], "g1")).toBe(false);
  });
});
