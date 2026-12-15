import {motoclubeRepository, pedidoEventoRepository, usuarioRepository} from "../repositories";
import type {Evento} from "../types/evento";
import {
  acaoDeEntrada,
  eventoReservado,
  ocultarEvento,
  type ContextoLeitor,
} from "./participacao-evento";
import {clubesDoUsuario} from "./motoclube";

/** Situação de quem lê diante do evento (o botão de participar segue ela). */
export type SituacaoEvento =
  | "inscrito"
  | "pendente"
  | "recusado"
  | "entrar"
  | "pedir"
  | "bloqueado";

/**
 * Aplica o sigilo de horário/local numa lista de eventos para quem lê.
 * `inscritos`: ids dos eventos em que o leitor já está inscrito.
 */
export type LeitorBase = Omit<ContextoLeitor, "inscrito" | "liderDoClube">;

export const leitorDe = async (uid: string | null): Promise<LeitorBase> => {
  if (!uid) return {uid: null, clubeDoLeitor: null, admin: false};
  const perfil = await usuarioRepository.buscarPorId(uid);
  return {
    uid,
    clubeDoLeitor: clubesDoUsuario(perfil),
    admin: perfil?.admin === true,
  };
};

/** Líder atual e sigla de cada clube organizador presente na lista. */
export const lideresDosClubes = async (
  eventos: Pick<Evento, "motoclubeId">[],
): Promise<Map<string, {lider: string | null; sigla: string}>> => {
  const ids = [
    ...new Set(eventos.map((e) => e.motoclubeId).filter((id): id is string => Boolean(id))),
  ];
  if (ids.length === 0) return new Map();
  const clubes = await motoclubeRepository.buscarPorIds(ids);
  return new Map(clubes.map((c) => [
    c.id,
    {lider: c.status === "ativo" ? c.liderId : null, sigla: c.sigla},
  ]));
};

type EventoLeitura = Pick<
  Evento,
  | "id"
  | "participacao"
  | "motoclubeId"
  | "criadorId"
  | "dataHoraAbertura"
  | "dataHoraEncerramento"
  | "local"
>;

type LeituraEvento<T> = T & {
  horarioOculto?: true;
  situacao: SituacaoEvento;
  motoclubeSigla: string | null;
};

/**
 * Sigilo + situação de cada evento para quem lê. Evento aberto passa intacto
 * (só ganha a situação).
 */
export const aplicarSigiloEventos = async <T extends EventoLeitura>(
  eventos: T[],
  leitor: LeitorBase,
  inscritos: Set<string>,
): Promise<LeituraEvento<T>[]> => {
  const restritos = eventos.some((e) => e.participacao !== "aberto");
  const [lideres, pedidos] = await Promise.all([
    lideresDosClubes(eventos),
    restritos && leitor.uid ?
      pedidoEventoRepository.listarDoUsuario(leitor.uid) :
      Promise.resolve([]),
  ]);
  const pedidoPor = new Map(pedidos.map((p) => [p.eventoId, p.status]));
  return eventos.map((evento) => {
    const inscrito = inscritos.has(evento.id);
    const contexto: ContextoLeitor = {
      ...leitor,
      inscrito,
      liderDoClube: evento.motoclubeId ? lideres.get(evento.motoclubeId)?.lider ?? null : null,
    };
    const pedido = pedidoPor.get(evento.id);
    const situacao: SituacaoEvento = inscrito ?
      "inscrito" :
      pedido ??
        (leitor.uid ? acaoDeEntrada(evento, leitor.uid, leitor.clubeDoLeitor) : "entrar");
    const dto = eventoReservado(evento, contexto) ? ocultarEvento(evento) : evento;
    const motoclubeSigla = evento.motoclubeId ?
      lideres.get(evento.motoclubeId)?.sigla ?? null :
      null;
    return {...dto, situacao, motoclubeSigla};
  });
};
