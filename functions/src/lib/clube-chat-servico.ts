import {previaDoChat, TETO_NOVAS} from "./clube-chat";
import {clubeChatRepository, motoclubeRepository} from "../repositories";
import type {ChatClubeResumo, EstadoChatClube, MembroMotoclube} from "../types/motoclube";

/** SPEC 086 §4.6 — a conversa do clube está não lida para este membro. */
export const chatNaoLido = (
  estado: Pick<EstadoChatClube, "ultimaMensagemEm" | "ultimaMensagemAutorId">,
  membro: Pick<MembroMotoclube, "ultimaLeituraChatEm">,
  uid: string,
): boolean => {
  if (!estado.ultimaMensagemEm || estado.ultimaMensagemAutorId === uid) return false;
  return !membro.ultimaLeituraChatEm ||
    Date.parse(estado.ultimaMensagemEm) > Date.parse(membro.ultimaLeituraChatEm);
};

/**
 * Chats de clube de quem lê, na ordem de Mensagens: Motoclube, Grupos pela
 * última mensagem e, por fim, os arquivados.
 */
export const chatsDoUsuario = async (
  uid: string,
  opcoes: {contar: boolean},
): Promise<ChatClubeResumo[]> => {
  const [ativos, arquivados] = await Promise.all([
    motoclubeRepository.membrosAtivosDoUsuario(uid),
    motoclubeRepository.membrosArquivadosDoUsuario(uid),
  ]);
  const membros = [...ativos, ...arquivados];
  if (membros.length === 0) return [];
  const ids = membros.map((m) => m.motoclubeId);
  const [clubes, estados] = await Promise.all([
    motoclubeRepository.buscarPorIds(ids),
    clubeChatRepository.estados(ids),
  ]);
  const porId = new Map(clubes.map((c) => [c.id, c]));
  const itens: ChatClubeResumo[] = [];
  for (const m of membros) {
    const clube = porId.get(m.motoclubeId);
    const estado = estados.get(m.motoclubeId);
    if (!clube || !estado) continue;
    const arquivado = clube.status === "arquivado";
    if (arquivado && m.motivoEncerramento !== "arquivado") continue;
    const naoLido = chatNaoLido(estado, m, uid);
    itens.push({
      clubeId: clube.id,
      slug: clube.slug,
      nome: clube.nome,
      sigla: clube.sigla,
      brasaoUrl: clube.brasaoUrl,
      tipo: clube.tipo,
      ultimaMensagemTexto: previaDoChat(estado.ultimaMensagemTexto, estado.ultimaMensagemTipo),
      ultimaMensagemEm: estado.ultimaMensagemEm,
      naoLidas: naoLido ?
        (opcoes.contar ?
          await clubeChatRepository.contarDesde(clube.id, m.ultimaLeituraChatEm, TETO_NOVAS) :
          1) :
        0,
      silenciado: m.chatSilenciado,
      arquivado,
    });
  }
  const rank = (c: ChatClubeResumo): number => c.arquivado ? 2 : c.tipo === "motoclube" ? 0 : 1;
  return itens.sort((a, b) =>
    rank(a) - rank(b) ||
    (b.ultimaMensagemEm ?? "").localeCompare(a.ultimaMensagemEm ?? ""));
};
