import type { ConquistaConcedida, NovidadeMedalha } from "@/types/conquista";

export const MAX_CONQUISTAS_VISIVEIS = 4;

export const LABEL_NOVIDADE_MEDALHA: Record<NovidadeMedalha, string> = {
  primeira: "Primeira vez",
  recorde: "Recorde",
  passagem: "Passagem",
};

export const medalhaEmDestaque = (novidade: NovidadeMedalha): boolean =>
  novidade !== "passagem";

export const hrefRanking = (conquistaId: string): string =>
  `/ranking/${encodeURIComponent(conquistaId)}`;

/** `72 km/h` ou `72,5 km/h`: uma casa, vírgula, sem `,0`. */
export const formatarVelocidadeConquista = (kmh: number): string => {
  const umaCasa = Math.round(kmh * 10) / 10;
  const texto = Number.isInteger(umaCasa)
    ? String(umaCasa)
    : umaCasa.toFixed(1).replace(".", ",");
  return `${texto} km/h`;
};

/** Tempo do trecho (SPEC 077): `4:32` abaixo de 1 h, `1:04:32` a partir de 1 h. */
export const formatarTempoTrecho = (segundos: number): string => {
  const total = Math.max(0, Math.round(segundos));
  const h = Math.floor(total / 3600);
  const m = Math.floor((total % 3600) / 60);
  const s = total % 60;
  const ss = String(s).padStart(2, "0");
  return h > 0 ? `${h}:${String(m).padStart(2, "0")}:${ss}` : `${m}:${ss}`;
};

/**
 * Média do trecho com uma casa: `102,8 km/h média`. Sem a casa, tempos
 * diferentes com médias próximas pareciam empate (102,8 e 103,1 → 103).
 */
export const formatarMediaTrecho = (kmh: number): string =>
  `${kmh.toLocaleString("pt-BR", { minimumFractionDigits: 1, maximumFractionDigits: 1 })} km/h média`;

export const fraseConquista = (conquista: ConquistaConcedida): string => {
  if (conquista.tipo === "trecho" && typeof conquista.tempoSegundos === "number") {
    const tempo = formatarTempoTrecho(conquista.tempoSegundos);
    return conquista.novidade === "primeira"
      ? `Primeira vez no trecho ${conquista.nome}: ${tempo}`
      : `Novo recorde no trecho ${conquista.nome}: ${tempo}`;
  }
  return conquista.novidade === "primeira"
    ? `Você conquistou ${conquista.nome}`
    : `Recorde em ${conquista.nome}: ${formatarVelocidadeConquista(conquista.velocidadeMaxKmh)}`;
};
