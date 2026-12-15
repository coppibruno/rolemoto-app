import {estaNoClube, type ClubesDoLeitor} from "./motoclube";
import {diaDaSaida} from "./sigilo-saida";
import type {Evento, ParticipacaoEvento} from "../types/evento";
import type {Localizacao} from "../types/role";
import type {Motoclube} from "../types/motoclube";

/**
 * Regras de "quem pode participar" do evento (aberto, fechado, só membros,
 * membros + pedidos) e o sigilo de horário/local para quem ainda não entrou.
 * Funções puras: a rota lê o banco e passa o contexto.
 */

export const TEXTO_LOCAL_SO_MEMBROS = "Local liberado para membros";
export const TEXTO_LOCAL_APROVACAO = "Local revelado após a aprovação";

export const erroSoMembros = (sigla: string): string => `Exclusivo para membros do ${sigla}`;
export const ERRO_MODO_PEDE_CLUBE = "Esse modo precisa de um motoclube organizador";
export const ERRO_FECHADO_SEM_CLUBE =
  "Evento fechado é sem clube; para clube use \"Só membros\" ou \"Membros + pedidos\"";
export const ERRO_CLUBE_SEM_LIDER =
  "Esse clube está sem líder: ninguém aprovaria os pedidos de quem é de fora";

/** Confere o modo contra o clube já resolvido (ver `resolverClubeDoEvento`). */
export const validarModoComClube = (
  participacao: ParticipacaoEvento,
  clube: Pick<Motoclube, "liderId" | "semLider"> | null,
): string | null => {
  if (participacao === "fechado" && clube) return ERRO_FECHADO_SEM_CLUBE;
  if ((participacao === "so_membros" || participacao === "membros_e_pedidos") && !clube) {
    return ERRO_MODO_PEDE_CLUBE;
  }
  if (participacao === "membros_e_pedidos" && clube && (!clube.liderId || clube.semLider)) {
    return ERRO_CLUBE_SEM_LIDER;
  }
  return null;
};

/** Quem aprova os pedidos: o criador (fechado) ou o líder atual (membros + pedidos). */
export const aprovadorDoEvento = (
  evento: Pick<Evento, "participacao" | "criadorId">,
  liderDoClube: string | null,
): string | null => {
  if (evento.participacao === "fechado") return evento.criadorId || null;
  if (evento.participacao === "membros_e_pedidos") return liderDoClube;
  return null;
};

export type ContextoLeitor = {
  uid: string | null;
  /** Clubes de quem lê (Motoclube e Grupos). */
  clubeDoLeitor: ClubesDoLeitor;
  inscrito: boolean;
  admin: boolean;
  /** Líder atual do clube organizador. */
  liderDoClube: string | null;
};

export const ehMembroDoClube = (
  evento: Pick<Evento, "motoclubeId">,
  clubeDoLeitor: ClubesDoLeitor,
): boolean => estaNoClube(clubeDoLeitor, evento.motoclubeId);

/**
 * O que o leitor pode fazer ao tocar em participar:
 * - entrar: inscreve na hora;
 * - pedir: cria um pedido para o aprovador;
 * - bloqueado: só membros e quem lê é de fora.
 */
export const acaoDeEntrada = (
  evento: Pick<Evento, "participacao" | "motoclubeId" | "criadorId">,
  uid: string,
  clubeDoLeitor: ClubesDoLeitor,
): "entrar" | "pedir" | "bloqueado" => {
  const membro = ehMembroDoClube(evento, clubeDoLeitor);
  switch (evento.participacao) {
  case "aberto":
    return "entrar";
  case "so_membros":
    return membro ? "entrar" : "bloqueado";
  case "membros_e_pedidos":
    return membro ? "entrar" : "pedir";
  case "fechado":
    return evento.criadorId === uid ? "entrar" : "pedir";
  }
};

/** `true` quando o leitor ainda não pode ver horário e local. */
export const eventoReservado = (
  evento: Pick<Evento, "participacao" | "motoclubeId" | "criadorId">,
  leitor: ContextoLeitor,
): boolean => {
  if (evento.participacao === "aberto") return false;
  if (leitor.admin || leitor.inscrito) return false;
  if (leitor.uid && (leitor.uid === evento.criadorId || leitor.uid === leitor.liderDoClube)) {
    return false;
  }
  if (evento.participacao !== "fechado" && ehMembroDoClube(evento, leitor.clubeDoLeitor)) {
    return false;
  }
  return true;
};

const localOculto = (participacao: ParticipacaoEvento): Localizacao => ({
  lat: 0,
  lng: 0,
  nome: "",
  endereco: participacao === "so_membros" ? TEXTO_LOCAL_SO_MEMBROS : TEXTO_LOCAL_APROVACAO,
});

type ComHorarioELocal = {
  participacao: ParticipacaoEvento;
  dataHoraAbertura: string;
  dataHoraEncerramento: string | null;
  local: Localizacao;
};

/**
 * Fica o dia; somem o horário, o ponto e os recados (que costumam repetir o
 * endereço). O front lê `horarioOculto`.
 */
export const ocultarEvento = <T extends ComHorarioELocal>(
  dto: T,
): T & {horarioOculto: true} => ({
    ...dto,
    ...("informacoes" in dto ? {informacoes: ""} : {}),
    dataHoraAbertura: diaDaSaida(dto.dataHoraAbertura),
    dataHoraEncerramento: null,
    local: localOculto(dto.participacao),
    localId: null,
    horarioOculto: true,
  });
