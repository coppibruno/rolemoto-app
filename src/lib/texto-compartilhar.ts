import { formatarFaixaHero, formatarPeriodoEvento } from "@/app/(app)/feed/formatar-horario";
import { LABELS_CATEGORIA_LOCAL } from "@/app/(app)/feed/constants";
import { formatarHorarioLocal } from "@/lib/horario-local";
import { tituloLocal } from "@/lib/localizacao";
import type { CategoriaCatalogo, HorarioDiaLocal } from "@/types/local";

/**
 * SPEC 094 CP3 — texto padrão de compartilhar, um construtor só.
 *
 *   {emoji} {título}
 *   📅 {quando}
 *   📍 {onde}
 *
 *   Abre o convite:
 *   {link}
 */

export type TipoTexto = "role" | "evento" | "local" | "servico" | "motoclube" | "anuncio";

/** Um emoji por tipo (SPEC 094 Q4). O 🎪 do evento vale só para mensagens novas. */
export const EMOJI_TIPO: Record<TipoTexto, string> = {
  role: "🏍️",
  evento: "🎪",
  local: "📍",
  servico: "🛠️",
  motoclube: "🏍️",
  anuncio: "🛒",
};

export type DadosTextoRole = {
  titulo: string;
  dataHoraSaida: string;
  localSaidaEndereco: string;
  localSaidaNome?: string;
  /** Rolê fechado: o texto não leva hora nem ponto de encontro. */
  saidaOculta?: boolean;
};

export type DadosTextoEvento = {
  titulo: string;
  dataHoraAbertura: string;
  dataHoraEncerramento: string | null;
  localNome?: string;
  localEndereco: string;
  /** Evento restrito (exclusivo, de clube): só o dia, sem hora nem lugar. */
  oculto?: boolean;
};

export type DadosTextoLocal = {
  nome: string;
  endereco: string;
  categoria: CategoriaCatalogo;
  aberto24h: boolean;
  horarios: HorarioDiaLocal[];
};

export type DadosTextoMotoclube = { nome: string; cidade?: string };

export type DadosTextoAnuncio = { titulo: string; preco: string };

export type DadosPorTipo = {
  role: DadosTextoRole;
  evento: DadosTextoEvento;
  local: DadosTextoLocal;
  servico: DadosTextoLocal;
  motoclube: DadosTextoMotoclube;
  anuncio: DadosTextoAnuncio;
};

const montar = (emoji: string, titulo: string, linhas: string[], chamada: string, url: string) =>
  [`${emoji} ${titulo}`, ...linhas, "", chamada, url].join("\n");

const linhasLocal = (d: DadosTextoLocal): string[] => {
  const horario = formatarHorarioLocal(d);
  const util = horario === "Horário não informado" ? "" : horario;
  const linhas = [`🏷️ ${LABELS_CATEGORIA_LOCAL[d.categoria]}`];
  if (util) linhas.push(`🕐 ${util}`);
  linhas.push(`📫 ${d.endereco}`);
  return linhas;
};

export const textoCompartilhar = <T extends TipoTexto>(
  tipo: T,
  dados: DadosPorTipo[T],
  url: string,
): string => {
  const emoji = EMOJI_TIPO[tipo];
  const chamada = "Abre o convite:";
  switch (tipo) {
    case "role": {
      const d = dados as DadosTextoRole;
      const onde = tituloLocal({ nome: d.localSaidaNome ?? "", endereco: d.localSaidaEndereco });
      return montar(
        emoji,
        d.titulo,
        [`📅 ${formatarFaixaHero(d.dataHoraSaida, d.saidaOculta)}`, `📍 ${onde}`],
        chamada,
        url,
      );
    }
    case "evento": {
      const d = dados as DadosTextoEvento;
      if (d.oculto) {
        return montar(
          emoji,
          d.titulo,
          [`📅 ${formatarPeriodoEvento(d.dataHoraAbertura, null, "evento exclusivo")}`],
          chamada,
          url,
        );
      }
      const onde = tituloLocal({ nome: d.localNome ?? "", endereco: d.localEndereco });
      return montar(
        emoji,
        d.titulo,
        [`📅 ${formatarPeriodoEvento(d.dataHoraAbertura, d.dataHoraEncerramento)}`, `📍 ${onde}`],
        chamada,
        url,
      );
    }
    case "local":
    case "servico": {
      const d = dados as DadosTextoLocal;
      return montar(emoji, d.nome, linhasLocal(d), chamada, url);
    }
    case "motoclube": {
      const d = dados as DadosTextoMotoclube;
      return montar(emoji, d.nome, d.cidade?.trim() ? [`📍 ${d.cidade.trim()}`] : [], chamada, url);
    }
    case "anuncio": {
      const d = dados as DadosTextoAnuncio;
      return montar(emoji, d.titulo, [`💰 ${d.preco}`], chamada, url);
    }
  }
};

/** Telemetria (SPEC 094 CP7): resumo do rolê gravado. */
export const textoTelemetria = (d: { nome: string; km: string; tempo: string }, url: string): string =>
  montar("🏍️", d.nome, [`📏 ${d.km} · ⏱️ ${d.tempo}`], "Rolê gravado no Rolê Moto", url);

/** Desbravado (SPEC 094 CP7): resumo do "Onde já rodei". */
export const textoDesbravado = (resumo: string, url: string): string =>
  montar("🗺️", "Onde já rodei", [`📍 ${resumo}`], "Conheça o Rolê Moto", url);
