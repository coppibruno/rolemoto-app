import type {
  AnexoAviso,
  EstadoChatClube,
  EventoSistemaClube,
  PapelMotoclube,
  TipoMensagemClube,
} from "../types/motoclube";
import {podeGerirMembros, type Falha} from "./motoclube";

/**
 * SPEC 086 — regras puras do chat do clube. Sem rede: a rota lê o banco,
 * chama estas funções e grava pelo repositório.
 */

export const LIMITE_TEXTO_CHAT = 1000;
export const LIMITE_AVISOS_DIA = 10;
export const DIAS_FAIXA_AVISO = 7;
export const PAGINA_CHAT = 30;
export const TETO_NOVAS = 99;
export const CORTE_PUSH_AVISO = 180;

export const ERRO_CHAT_FECHADO = "Só a diretoria envia mensagens neste chat";
export const ERRO_SO_AVISO_DIRETORIA = "Só o líder e os admins enviam aviso";
export const ERRO_AVISO_SEM_LIDER = "O clube está sem líder: ninguém pode enviar aviso";
export const ERRO_LIMITE_AVISOS =
  `O clube já enviou ${LIMITE_AVISOS_DIA} avisos hoje. Tente de novo amanhã`;
export const ERRO_CHAT_ARQUIVADO = "Este clube foi arquivado";
export const ERRO_NAO_MEMBRO_CHAT = "Só membros do clube acessam o chat";
export const ERRO_MENSAGEM_AUSENTE = "Mensagem não encontrada";
export const ERRO_SEM_PERMISSAO_APAGAR = "Você não pode apagar essa mensagem";
export const ERRO_ANEXO_INVALIDO = "Anexo inválido: use um rolê ou evento deste clube";

const falha = (status: Falha["status"], erro: string): Falha => ({ok: false, status, erro});

/** YYYY-MM-DD no fuso de São Paulo. */
export const diaSaoPaulo = (data: Date): string =>
  new Intl.DateTimeFormat("en-CA", {
    timeZone: "America/Sao_Paulo",
    year: "numeric",
    month: "2-digit",
    day: "2-digit",
  }).format(data);

/** Texto de 1 a 1000 caracteres, sem só espaços. */
export const validarTextoChat = (valor: unknown): string | Falha => {
  if (typeof valor !== "string") return falha(400, "texto é obrigatório");
  const t = valor.trim();
  if (!t) return falha(400, "texto é obrigatório");
  if (t.length > LIMITE_TEXTO_CHAT) return falha(400, `texto até ${LIMITE_TEXTO_CHAT} caracteres`);
  return t;
};

export type ContextoChat = {
  papel: PapelMotoclube;
  chatAberto: boolean;
  arquivado: boolean;
  semLider: boolean;
};

export const podeEscreverNoChat = (c: ContextoChat): boolean =>
  !c.arquivado && (podeGerirMembros(c.papel) || c.chatAberto);

/** Q11 e Q33. */
export const podeEnviarAviso = (
  c: Pick<ContextoChat, "papel" | "arquivado" | "semLider">,
): boolean =>
  !c.arquivado && (c.papel === "lider" || (c.papel === "admin" && !c.semLider));

/** Valida o envio de uma mensagem normal ou aviso. */
export const validarEnvio = (
  tipo: unknown,
  c: ContextoChat,
): {ok: true; tipo: "normal" | "aviso"} | Falha => {
  if (tipo !== "normal" && tipo !== "aviso") return falha(400, "tipo inválido");
  if (c.arquivado) return falha(409, ERRO_CHAT_ARQUIVADO);
  if (tipo === "aviso") {
    if (!podeGerirMembros(c.papel)) return falha(403, ERRO_SO_AVISO_DIRETORIA);
    if (c.semLider) return falha(403, ERRO_AVISO_SEM_LIDER);
    return {ok: true, tipo};
  }
  if (!podeEscreverNoChat(c)) return falha(403, ERRO_CHAT_FECHADO);
  return {ok: true, tipo};
};

export const podeApagarMensagem = (
  uid: string,
  papel: PapelMotoclube,
  autorId: string | null,
  tipo: TipoMensagemClube,
): boolean => {
  if (tipo === "sistema") return false;
  return autorId === uid || podeGerirMembros(papel);
};

/** O último aviso vira faixa por 7 dias. */
export const avisoDaFaixa = (
  estado: Pick<EstadoChatClube, "ultimoAvisoId" | "ultimoAvisoEm">,
  agora: Date,
): string | null => {
  if (!estado.ultimoAvisoId || !estado.ultimoAvisoEm) return null;
  const idade = agora.getTime() - Date.parse(estado.ultimoAvisoEm);
  return idade < DIAS_FAIXA_AVISO * 24 * 60 * 60 * 1000 ? estado.ultimoAvisoId : null;
};

/** Anexo do aviso: só rolê ou evento do próprio clube. */
type PedidoAnexo = {tipo: "role" | "evento"; id: string};

export const lerAnexoPedido = (valor: unknown): PedidoAnexo | null | Falha => {
  if (valor === null || valor === undefined) return null;
  if (typeof valor !== "object") return falha(400, ERRO_ANEXO_INVALIDO);
  const b = valor as Record<string, unknown>;
  if ((b.tipo !== "role" && b.tipo !== "evento") || typeof b.id !== "string") {
    return falha(400, ERRO_ANEXO_INVALIDO);
  }
  const id = b.id.trim();
  if (!id || id.includes("/")) return falha(400, ERRO_ANEXO_INVALIDO);
  return {tipo: b.tipo, id};
};

export const paraAnexo = (
  tipo: "role" | "evento",
  alvo: {id: string; titulo: string; capaUrl: string | null; data: string},
): AnexoAviso => ({tipo, id: alvo.id, titulo: alvo.titulo, capaUrl: alvo.capaUrl, data: alvo.data});

const corta = (t: string, n: number): string =>
  (t.length > n ? `${t.slice(0, n - 1).trimEnd()}…` : t);

/** Corpo do push do AVISO (≈180 caracteres; com anexo, `· Rolê: titulo`). */
export const corpoPushAviso = (texto: string, anexo: AnexoAviso | null): string => {
  const base = corta(texto.replace(/\s+/g, " "), CORTE_PUSH_AVISO);
  if (!anexo) return base;
  return `${base} · ${anexo.tipo === "role" ? "Rolê" : "Evento"}: ${anexo.titulo}`;
};

/** Prévia da lista de Mensagens: aviso leva o prefixo. */
export const previaDoChat = (
  texto: string,
  tipo: TipoMensagemClube | null,
): string => {
  if (!texto) return "";
  return tipo === "aviso" ? `⚠️ AVISO: ${texto}` : texto;
};

export const textoSistema = (evento: EventoSistemaClube, nome: string, extra = ""): string => {
  switch (evento) {
  case "entrou": return `${nome} entrou no clube`;
  case "saiu": return `${nome} saiu do clube`;
  case "chat_aberto": return "O chat foi aberto para todos os membros";
  case "chat_fechado": return "O chat agora é só da diretoria";
  case "role_criado": return `Novo rolê do clube: ${extra}`;
  case "evento_criado": return `Novo evento do clube: ${extra}`;
  }
};

/** Corpo do push da mensagem normal; a partir da 2ª não lida vira "N novas mensagens". */
export const corpoPushMensagem = (autor: string, texto: string, naoLidas: number): string =>
  naoLidas >= 2 ?
    `${naoLidas} novas mensagens` :
    `${autor}: ${corta(texto.replace(/\s+/g, " "), 120)}`;
