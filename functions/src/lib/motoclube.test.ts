import {describe, expect, it} from "vitest";
import {
  baseSlug,
  calcularEstatisticas,
  clubeBateBusca,
  decidirSaida,
  ehFalha,
  gerarSlug,
  normalizarInstagram,
  ordenarMembros,
  ordenarPorDistancia,
  roleVisivelPara,
  slugLivre,
  statusEfetivo,
  transicaoConvite,
  validarCadastro,
  validarCamposRoleClube,
  validarCargo,
  validarConvite,
  validarDescricao,
  validarSigla,
  validarTransferencia,
  VALIDADE_CONVITE_MS,
} from "./motoclube";

const agora = new Date("2026-12-06T12:00:00Z");
const futuro = new Date(agora.getTime() + 1000).toISOString();
const passado = new Date(agora.getTime() - 1000).toISOString();

describe("MC1 — slug", () => {
  it("tira acento, espaço e símbolo", () => {
    expect(gerarSlug("Águias do Asfalto M.C.")).toBe("aguias-do-asfalto-m-c");
    expect(gerarSlug("  --Lobos  ")).toBe("lobos");
  });
  it("usa a sigla com sufixo -mc e cai no nome quando a sigla não serve", () => {
    expect(baseSlug("AMC", "Abutres")).toBe("amc");
    expect(baseSlug("LDS", "Lobos da Serra")).toBe("lds-mc");
    expect(baseSlug("Abutres MC", "x")).toBe("abutres-mc");
    expect(baseSlug("!", "Lobos da Serra")).toBe("lobos-da-serra");
  });
  it("resolve colisão com -2, -3", () => {
    expect(slugLivre("amc", [])).toBe("amc");
    expect(slugLivre("amc", ["amc"])).toBe("amc-2");
    expect(slugLivre("amc", ["amc", "amc-2"])).toBe("amc-3");
  });
});

describe("MC1 — validações", () => {
  it("sigla de 2 a 10 caracteres, em maiúsculas", () => {
    expect(validarSigla("amc")).toBe("AMC");
    expect(ehFalha(validarSigla("A"))).toBe(true);
    expect(ehFalha(validarSigla("ABCDEFGHIJK"))).toBe(true);
    expect(validarSigla("ABCDEFGHIJ")).toBe("ABCDEFGHIJ");
  });
  it("cargo opcional até 30", () => {
    expect(validarCargo("")).toBeNull();
    expect(validarCargo(undefined)).toBeNull();
    expect(validarCargo("  Vice-presidente ")).toBe("Vice-presidente");
    expect(ehFalha(validarCargo("x".repeat(31)))).toBe(true);
    expect(validarCargo("x".repeat(30))).toBe("x".repeat(30));
  });
  it("descrição até 500", () => {
    expect(validarDescricao("x".repeat(500))).toHaveLength(500);
    expect(ehFalha(validarDescricao("x".repeat(501)))).toBe(true);
  });
  it("instagram guarda só o @", () => {
    expect(normalizarInstagram("@Abutres.MC")).toBe("abutres.mc");
    expect(normalizarInstagram("https://instagram.com/abutres_mc/?hl=pt")).toBe("abutres_mc");
    expect(normalizarInstagram("")).toBeNull();
    expect(ehFalha(normalizarInstagram("com espaço"))).toBe(true);
  });
  it("cadastro exige nome, sigla, brasão, cidade/UF e líder", () => {
    const ok = validarCadastro({
      nome: "Abutres Moto Clube",
      sigla: "amc",
      brasaoUrl: "https://x/b.jpg",
      cidade: "Curitiba",
      uf: "pr",
      liderId: "u1",
      anoFundacao: 1989,
    }, agora);
    expect(ok.ok).toBe(true);
    const semBrasao = validarCadastro({nome: "Abutres", sigla: "AMC", cidade: "X", uf: "PR", liderId: "u"}, agora);
    expect(semBrasao.ok).toBe(false);
    const ufRuim = validarCadastro({
      nome: "Abutres", sigla: "AMC", brasaoUrl: "https://x", cidade: "X", uf: "ZZ", liderId: "u",
    }, agora);
    expect(ufRuim.ok).toBe(false);
  });
});

describe("MC1 — convite", () => {
  const base = {
    clube: {status: "ativo" as const, liderId: "lider"},
    liderUid: "lider",
    convidadoUid: "ana",
    convidadoExiste: true,
    clubeDoConvidado: null,
    bloqueado: false,
    convitesDoClubeParaEle: [],
    agora,
  };
  it("convite válido", () => {
    expect(validarConvite(base)).toEqual({ok: true});
  });
  it("quem tem clube dá 409 com o nome", () => {
    const r = validarConvite({...base, clubeDoConvidado: "Lobos MC"});
    expect(r).toMatchObject({ok: false, status: 409, erro: "Já é membro de Lobos MC"});
  });
  it("bloqueio e perfil ausente viram 404", () => {
    expect(validarConvite({...base, bloqueado: true})).toMatchObject({status: 404});
    expect(validarConvite({...base, convidadoExiste: false})).toMatchObject({status: 404});
  });
  it("não líder recebe 403; o próprio líder não se convida", () => {
    expect(validarConvite({...base, liderUid: "outro"})).toMatchObject({status: 403});
    expect(validarConvite({...base, convidadoUid: "lider"})).toMatchObject({status: 400});
  });
  it("pendente válido do mesmo clube dá 409; expirado ou recusado libera", () => {
    expect(validarConvite({
      ...base,
      convitesDoClubeParaEle: [{status: "pendente", expiraEm: futuro}],
    })).toMatchObject({status: 409});
    expect(validarConvite({
      ...base,
      convitesDoClubeParaEle: [{status: "pendente", expiraEm: passado}],
    })).toEqual({ok: true});
    expect(validarConvite({
      ...base,
      convitesDoClubeParaEle: [{status: "recusado", expiraEm: futuro}],
    })).toEqual({ok: true});
  });
  it("expira em 30 dias (calculado na leitura)", () => {
    const criado = new Date(agora.getTime() - VALIDADE_CONVITE_MS - 1);
    const expiraEm = new Date(criado.getTime() + VALIDADE_CONVITE_MS).toISOString();
    expect(statusEfetivo({status: "pendente", expiraEm}, agora)).toBe("expirado");
    expect(statusEfetivo({status: "aceito", expiraEm}, agora)).toBe("aceito");
  });
  it("transições: aceitar, recusar, cancelar", () => {
    const convite = {status: "pendente" as const, expiraEm: futuro, convidadoId: "ana"};
    expect(transicaoConvite(convite, "ana", "aceitar", agora, "lider"))
      .toEqual({ok: true, status: "aceito"});
    expect(transicaoConvite(convite, "ana", "recusar", agora, "lider"))
      .toEqual({ok: true, status: "recusado"});
    expect(transicaoConvite(convite, "lider", "cancelar", agora, "lider"))
      .toEqual({ok: true, status: "cancelado"});
    expect(transicaoConvite(convite, "ana", "cancelar", agora, "lider")).toMatchObject({status: 403});
    expect(transicaoConvite(convite, "bia", "aceitar", agora, "lider")).toMatchObject({status: 404});
    expect(transicaoConvite(convite, "ana", "xyz", agora, "lider")).toMatchObject({status: 400});
  });
  it("não sai de expirado nem de decidido", () => {
    expect(transicaoConvite(
      {status: "pendente", expiraEm: passado, convidadoId: "ana"}, "ana", "aceitar", agora, null,
    )).toMatchObject({status: 409, erro: "Esse convite expirou"});
    expect(transicaoConvite(
      {status: "recusado", expiraEm: futuro, convidadoId: "ana"}, "ana", "aceitar", agora, null,
    )).toMatchObject({status: 409});
  });
});

describe("MC1 — membros", () => {
  it("ordena: líder, com cargo, entrouEm asc", () => {
    const lista = ordenarMembros([
      {id: "c", papel: "membro" as const, cargo: null, entrouEm: "2026-01-01"},
      {id: "d", papel: "membro" as const, cargo: null, entrouEm: "2025-01-01"},
      {id: "b", papel: "membro" as const, cargo: "Vice", entrouEm: "2026-06-01"},
      {id: "a", papel: "lider" as const, cargo: null, entrouEm: "2026-09-01"},
    ]);
    expect(lista.map((m) => m.id)).toEqual(["a", "b", "d", "c"]);
  });
  it("saída: líder com outros membros não sai; sozinho arquiva", () => {
    const lider = {uid: "l", papel: "lider" as const};
    expect(decidirSaida(lider, lider, 3)).toMatchObject({status: 409});
    expect(decidirSaida(lider, lider, 1)).toEqual({ok: true, tipo: "arquivar"});
  });
  it("membro sai; líder remove; não líder não remove", () => {
    const m = {uid: "m", papel: "membro" as const};
    expect(decidirSaida(m, m, 3)).toEqual({ok: true, tipo: "sair"});
    expect(decidirSaida({uid: "l", papel: "lider"}, m, 3)).toEqual({ok: true, tipo: "remover"});
    expect(decidirSaida({uid: "x", papel: "membro"}, m, 3)).toMatchObject({status: 403});
  });
  it("transferência só pelo líder, para outro membro", () => {
    const l = {uid: "l", papel: "lider" as const};
    expect(validarTransferencia(l, {uid: "m", papel: "membro"})).toEqual({ok: true});
    expect(validarTransferencia({uid: "m", papel: "membro"}, l)).toMatchObject({status: 403});
    expect(validarTransferencia(l, null)).toMatchObject({status: 404});
  });
});

describe("MC14 — busca e distância", () => {
  it("bate por sigla e por palavra do nome", () => {
    const c = {nomeBusca: "abutres moto clube", siglaBusca: "amc"};
    expect(clubeBateBusca(c, "AM")).toBe(true);
    expect(clubeBateBusca(c, "moto")).toBe(true);
    expect(clubeBateBusca(c, "lobo")).toBe(false);
  });
  it("mais perto primeiro, sem coordenada no fim, empate por membros", () => {
    const ordenados = ordenarPorDistancia([
      {id: "semCoord", distanciaKm: null, totalMembros: 99},
      {id: "longe", distanciaKm: 300, totalMembros: 5},
      {id: "pertoPequeno", distanciaKm: 10, totalMembros: 2},
      {id: "pertoGrande", distanciaKm: 10, totalMembros: 20},
    ]);
    expect(ordenados.map((c) => c.id)).toEqual(["pertoGrande", "pertoPequeno", "longe", "semCoord"]);
  });
});

describe("MC18/MC19 — rolê do clube", () => {
  it("só o líder marca o próprio clube", () => {
    const lider = {id: "c1", papel: "lider" as const};
    expect(validarCamposRoleClube({motoclubeId: "c1", soMembros: true}, lider, null))
      .toEqual({ok: true, campos: {motoclubeId: "c1", soMembros: true}});
    expect(validarCamposRoleClube({motoclubeId: "c2"}, lider, null)).toMatchObject({status: 403});
    expect(validarCamposRoleClube({motoclubeId: "c1"}, {id: "c1", papel: "membro"}, null))
      .toMatchObject({status: 403});
    expect(validarCamposRoleClube({}, null, null)).toEqual({ok: true, campos: null});
  });
  it("sem mudança não exige liderança (ex-líder editando)", () => {
    const atual = {motoclubeId: "c1", soMembros: true};
    expect(validarCamposRoleClube({motoclubeId: "c1", soMembros: true}, null, atual))
      .toEqual({ok: true, campos: null});
  });
  it("soMembros some para quem é de fora", () => {
    expect(roleVisivelPara({motoclubeId: "c1", soMembros: true}, null)).toBe(false);
    expect(roleVisivelPara({motoclubeId: "c1", soMembros: true}, "c1")).toBe(true);
    expect(roleVisivelPara({motoclubeId: "c1", soMembros: false}, null)).toBe(true);
  });
  it("estatística: só passado com membro aceito; km uma vez por rolê", () => {
    const membros = new Set(["a", "b"]);
    const r = calcularEstatisticas([
      {id: "1", dataHoraSaida: passado, encerrado: false, distanciaKm: 120.4, participantesAceitos: ["a", "b"]},
      {id: "2", dataHoraSaida: futuro, encerrado: true, distanciaKm: 80, participantesAceitos: ["a"]},
      {id: "3", dataHoraSaida: futuro, encerrado: false, distanciaKm: 50, participantesAceitos: ["a"]},
      {id: "4", dataHoraSaida: passado, encerrado: false, distanciaKm: 999, participantesAceitos: ["x"]},
    ], membros, agora);
    expect(r).toEqual({totalRolesRealizados: 2, kmJuntos: 200});
  });
});
