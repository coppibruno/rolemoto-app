import type {
  PapelVinculo,
  RelacaoMochilinha,
  StatusVinculoMochilinha,
  SubtipoNotificacaoVinculo,
  TipoConta,
  VinculoMochilinha,
  VinculoMochilinhaPatch,
} from "../types/vinculo-mochilinha";
import {RELACOES_MOCHILINHA, TIPOS_CONTA} from "../types/vinculo-mochilinha";

/**
 * Regras puras do vínculo mochilinha ↔ piloto (SPEC 070 §2.3 e §4).
 * Sem rede: a rota lê o banco, chama estas funções e grava o patch.
 */

/** Pedidos `pendente` simultâneos de uma mochilinha (cada um a um piloto). */
export const LIMITE_PENDENTES_MOCHILINHA = 3;

/** Depois de recusado, a mesma dupla só pede de novo após 7 dias. */
export const ESPERA_APOS_RECUSA_MS = 7 * 24 * 60 * 60 * 1000;

export const ERRO_VINCULO_AUSENTE = "Vínculo não encontrado";
export const ERRO_RELACAO_INVALIDA = "relacao inválida";
export const ERRO_SO_MOCHILINHA_PEDE = "só conta mochilinha pede vínculo";
export const ERRO_ALVO_NAO_PILOTO = "a pessoa escolhida não é piloto";
export const ERRO_VINCULO_SI = "não dá para se vincular a si mesma";
export const ERRO_JA_TEM_ATIVO = "você já tem um piloto vinculado";
export const ERRO_JA_PEDIU = "você já pediu vínculo a esse piloto";
export const ERRO_TETO_PENDENTES =
  `você já tem ${LIMITE_PENDENTES_MOCHILINHA} pedidos aguardando resposta`;
export const ERRO_RECUSA_RECENTE =
  "esse piloto recusou há pouco; tente de novo em alguns dias";
export const ERRO_MOCHILINHA_JA_VINCULADA = "essa mochilinha já tem outro piloto";
export const ERRO_ACAO_INVALIDA = "acao inválida";
export const ERRO_SO_PILOTO_DECIDE = "só o piloto decide o pedido";
export const ERRO_PEDIDO_DECIDIDO = "esse pedido já foi decidido";
export const ERRO_VINCULO_INATIVO = "o vínculo não está ativo";
export const ERRO_RELACAO_IGUAL = "essa já é a relação de vocês";
export const ERRO_SEM_PROPOSTA = "não há mudança de relação aguardando";
export const ERRO_PROPOSTA_PROPRIA = "quem decide a mudança é a outra pessoa";
export const ERRO_VINCULO_ENCERRADO = "esse vínculo já foi encerrado";

export type Falha = {ok: false; status: 400 | 403 | 404 | 409; erro: string};

const falha = (status: Falha["status"], erro: string): Falha => ({
  ok: false,
  status,
  erro,
});

export const ehTipoConta = (valor: unknown): valor is TipoConta =>
  typeof valor === "string" && (TIPOS_CONTA as readonly string[]).includes(valor);

/** Conta antiga sem o campo (ou valor estranho) lê como piloto. */
export const tipoContaDe = (valor: unknown): TipoConta =>
  ehTipoConta(valor) ? valor : "piloto";

export const ehRelacao = (valor: unknown): valor is RelacaoMochilinha =>
  typeof valor === "string" &&
  (RELACOES_MOCHILINHA as readonly string[]).includes(valor);

/** Texto da relação. `outra` não expõe nada além de "mochilinha". */
export const ROTULO_RELACAO: Record<RelacaoMochilinha, string> = {
  esposa_companheira: "Esposa/companheira",
  namorada: "Namorada",
  amiga: "Amiga",
  familiar: "Familiar",
  outra: "Mochilinha",
};

export const papelNoVinculo = (
  vinculo: Pick<VinculoMochilinha, "mochilinhaId" | "pilotoId">,
  uid: string,
): PapelVinculo | null => {
  if (!uid) {
    return null;
  }
  if (vinculo.mochilinhaId === uid) {
    return "mochilinha";
  }
  if (vinculo.pilotoId === uid) {
    return "piloto";
  }
  return null;
};

export const outroLado = (
  vinculo: Pick<VinculoMochilinha, "mochilinhaId" | "pilotoId">,
  uid: string,
): string | null => {
  const papel = papelNoVinculo(vinculo, uid);
  if (papel === "mochilinha") {
    return vinculo.pilotoId;
  }
  if (papel === "piloto") {
    return vinculo.mochilinhaId;
  }
  return null;
};

/** Pendente e ativo "ocupam" a mochilinha; recusado e encerrado são histórico. */
export const STATUS_VIVOS: readonly StatusVinculoMochilinha[] = ["pendente", "ativo"];

export const estaVivo = (vinculo: Pick<VinculoMochilinha, "status">): boolean =>
  (STATUS_VIVOS as readonly string[]).includes(vinculo.status);

export type EntradaPedido = {
  mochilinhaUid: string;
  tipoContaMochilinha: TipoConta;
  pilotoUid: string;
  /** `null` quando o perfil do alvo não existe. */
  tipoContaPiloto: TipoConta | null;
  /** Par bloqueado em qualquer sentido (SPEC 069). */
  bloqueado: boolean;
  relacao: unknown;
  /** Todos os vínculos da mochilinha (qualquer status). */
  vinculosDaMochilinha: readonly VinculoMochilinha[];
  agora: Date;
};

/**
 * Valida `POST /mochilinha/vinculos`. Alvo ausente ou bloqueado vira 404:
 * quem foi bloqueado não descobre o bloqueio.
 */
export const validarPedido = (
  entrada: EntradaPedido,
): {ok: true; relacao: RelacaoMochilinha} | Falha => {
  if (!ehRelacao(entrada.relacao)) {
    return falha(400, ERRO_RELACAO_INVALIDA);
  }
  if (!entrada.pilotoUid) {
    return falha(400, "pilotoId é obrigatório");
  }
  if (entrada.pilotoUid === entrada.mochilinhaUid) {
    return falha(400, ERRO_VINCULO_SI);
  }
  if (entrada.tipoContaMochilinha !== "mochilinha") {
    return falha(403, ERRO_SO_MOCHILINHA_PEDE);
  }
  if (entrada.tipoContaPiloto === null || entrada.bloqueado) {
    return falha(404, "Perfil não encontrado");
  }
  if (entrada.tipoContaPiloto !== "piloto") {
    return falha(400, ERRO_ALVO_NAO_PILOTO);
  }

  const doPar = entrada.vinculosDaMochilinha;
  if (doPar.some((v) => v.status === "ativo")) {
    return falha(409, ERRO_JA_TEM_ATIVO);
  }
  const comEste = doPar.filter((v) => v.pilotoId === entrada.pilotoUid);
  if (comEste.some((v) => v.status === "pendente")) {
    return falha(409, ERRO_JA_PEDIU);
  }
  const recusaRecente = comEste.some((v) => {
    if (v.status !== "recusado" || !v.recusadoEm) {
      return false;
    }
    const quando = Date.parse(v.recusadoEm);
    return Number.isFinite(quando) &&
      entrada.agora.getTime() - quando < ESPERA_APOS_RECUSA_MS;
  });
  if (recusaRecente) {
    return falha(409, ERRO_RECUSA_RECENTE);
  }
  const pendentes = doPar.filter((v) => v.status === "pendente").length;
  if (pendentes >= LIMITE_PENDENTES_MOCHILINHA) {
    return falha(409, ERRO_TETO_PENDENTES);
  }
  return {ok: true, relacao: entrada.relacao};
};

export type Transicao = {
  ok: true;
  patch: VinculoMochilinhaPatch;
  /** Status que o doc precisa ter na hora de gravar (corrida). */
  statusEsperado: StatusVinculoMochilinha[];
  subtipo: SubtipoNotificacaoVinculo;
  /** Quem recebe o push. */
  destinatario: string;
};

/** `PATCH /mochilinha/vinculos/:id` — só o piloto, só em `pendente`. */
export const decidirPedido = (
  vinculo: VinculoMochilinha,
  uid: string,
  acao: unknown,
  agoraIso: string,
): Transicao | Falha => {
  const papel = papelNoVinculo(vinculo, uid);
  if (!papel) {
    return falha(404, ERRO_VINCULO_AUSENTE);
  }
  if (acao !== "aceitar" && acao !== "recusar") {
    return falha(400, ERRO_ACAO_INVALIDA);
  }
  if (papel !== "piloto") {
    return falha(403, ERRO_SO_PILOTO_DECIDE);
  }
  if (vinculo.status !== "pendente") {
    return falha(409, ERRO_PEDIDO_DECIDIDO);
  }
  if (acao === "aceitar") {
    return {
      ok: true,
      patch: {status: "ativo", aceitoEm: agoraIso},
      statusEsperado: ["pendente"],
      subtipo: "aceito",
      destinatario: vinculo.mochilinhaId,
    };
  }
  return {
    ok: true,
    patch: {status: "recusado", recusadoEm: agoraIso},
    statusEsperado: ["pendente"],
    subtipo: "recusado",
    destinatario: vinculo.mochilinhaId,
  };
};

/** `DELETE /mochilinha/vinculos/:id` — qualquer lado, pendente ou ativo. */
export const encerrarVinculo = (
  vinculo: VinculoMochilinha,
  uid: string,
  agoraIso: string,
): Transicao | Falha => {
  const papel = papelNoVinculo(vinculo, uid);
  if (!papel) {
    return falha(404, ERRO_VINCULO_AUSENTE);
  }
  if (!estaVivo(vinculo)) {
    return falha(409, ERRO_VINCULO_ENCERRADO);
  }
  return {
    ok: true,
    patch: {
      status: "encerrado",
      encerradoPor: uid,
      encerradoEm: agoraIso,
      relacaoPendente: null,
    },
    statusEsperado: ["pendente", "ativo"],
    subtipo: "encerrado",
    destinatario: outroLado(vinculo, uid) as string,
  };
};

/** `POST /mochilinha/vinculos/:id/relacao` — qualquer lado, só em `ativo`. */
export const proporRelacao = (
  vinculo: VinculoMochilinha,
  uid: string,
  relacao: unknown,
): Transicao | Falha => {
  const papel = papelNoVinculo(vinculo, uid);
  if (!papel) {
    return falha(404, ERRO_VINCULO_AUSENTE);
  }
  if (!ehRelacao(relacao)) {
    return falha(400, ERRO_RELACAO_INVALIDA);
  }
  if (vinculo.status !== "ativo") {
    return falha(409, ERRO_VINCULO_INATIVO);
  }
  if (relacao === vinculo.relacao) {
    return falha(400, ERRO_RELACAO_IGUAL);
  }
  return {
    ok: true,
    patch: {relacaoPendente: {relacao, propostaPor: uid}},
    statusEsperado: ["ativo"],
    subtipo: "relacao_proposta",
    destinatario: outroLado(vinculo, uid) as string,
  };
};

/**
 * `PATCH /mochilinha/vinculos/:id/relacao` — só a parte oposta a `propostaPor`.
 * Até o aceite, `relacao` (o texto antigo) segue valendo.
 */
export const decidirRelacao = (
  vinculo: VinculoMochilinha,
  uid: string,
  acao: unknown,
): Transicao | Falha => {
  const papel = papelNoVinculo(vinculo, uid);
  if (!papel) {
    return falha(404, ERRO_VINCULO_AUSENTE);
  }
  if (acao !== "aceitar" && acao !== "recusar") {
    return falha(400, ERRO_ACAO_INVALIDA);
  }
  if (vinculo.status !== "ativo") {
    return falha(409, ERRO_VINCULO_INATIVO);
  }
  const proposta = vinculo.relacaoPendente;
  if (!proposta) {
    return falha(409, ERRO_SEM_PROPOSTA);
  }
  if (proposta.propostaPor === uid) {
    return falha(403, ERRO_PROPOSTA_PROPRIA);
  }
  if (acao === "aceitar") {
    return {
      ok: true,
      patch: {relacao: proposta.relacao, relacaoPendente: null},
      statusEsperado: ["ativo"],
      subtipo: "relacao_aceita",
      destinatario: proposta.propostaPor,
    };
  }
  return {
    ok: true,
    patch: {relacaoPendente: null},
    statusEsperado: ["ativo"],
    subtipo: "relacao_recusada",
    destinatario: proposta.propostaPor,
  };
};

/** Encerramento sem escolha da outra parte (troca de tipo, conta apagada). */
export const patchEncerramento = (
  por: string,
  agoraIso: string,
): VinculoMochilinhaPatch => ({
  status: "encerrado",
  encerradoPor: por,
  encerradoEm: agoraIso,
  relacaoPendente: null,
});

/**
 * Troca de tipo de conta (§2.3). Devolve o papel cujos vínculos vivos
 * precisam ser encerrados, ou `null` quando nada muda.
 */
export const papelEncerradoNaTroca = (
  atual: TipoConta,
  proximo: TipoConta,
): PapelVinculo | null => {
  if (atual === proximo) {
    return null;
  }
  return atual === "mochilinha" ? "mochilinha" : "piloto";
};
