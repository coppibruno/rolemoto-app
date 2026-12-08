import { HORA_OCULTA, LOCAL_OCULTO } from "@/lib/sigilo-saida";

const TZ = "America/Sao_Paulo";

const ymdSaoPaulo = (data: Date): string =>
  new Intl.DateTimeFormat("en-CA", {
    timeZone: TZ,
    year: "numeric",
    month: "2-digit",
    day: "2-digit",
  }).format(data);

const somarDiasYmd = (ymd: string, dias: number): string => {
  const [ano, mes, dia] = ymd.split("-").map(Number);
  const dt = new Date(Date.UTC(ano, mes - 1, dia + dias));
  return dt.toISOString().slice(0, 10);
};

export const formatarHora = (iso: string): string =>
  new Intl.DateTimeFormat("pt-BR", {
    timeZone: TZ,
    hour: "2-digit",
    minute: "2-digit",
    hour12: false,
  }).format(new Date(iso));

const capitalizar = (texto: string): string =>
  texto.charAt(0).toUpperCase() + texto.slice(1);

const formatarDiaMes = (data: Date): string =>
  new Intl.DateTimeFormat("pt-BR", {
    timeZone: TZ,
    day: "2-digit",
    month: "2-digit",
  }).format(data);

const nomeDiaSemana = (data: Date): string =>
  capitalizar(
    new Intl.DateTimeFormat("pt-BR", {
      timeZone: TZ,
      weekday: "long",
    }).format(data),
  );

export { HORA_OCULTA, LOCAL_OCULTO };

/** Hora da saída, ou o aviso de sigilo no rolê fechado. */
export const horaOuSigilo = (iso: string, oculta?: boolean): string =>
  oculta ? HORA_OCULTA : formatarHora(iso);

/** Faixa do hero do convite: "Quarta-feira, 18/11 • Encontro às 06:30h". */
export const formatarFaixaHero = (iso: string, oculta?: boolean): string => {
  const data = new Date(iso);
  const encontro = oculta ? `Encontro: ${HORA_OCULTA}` : `Encontro às ${formatarHora(iso)}h`;
  return `${nomeDiaSemana(data)}, ${formatarDiaMes(data)} • ${encontro}`;
};

/** "Quarta-feira, 18/11 · 14:30". Hoje e amanhã também levam o dia/mês. */
export const formatarHorarioSaida = (iso: string, oculta?: boolean): string => {
  const data = new Date(iso);
  const hora = horaOuSigilo(iso, oculta);
  const diaMes = formatarDiaMes(data);
  const ymd = ymdSaoPaulo(data);
  const hoje = ymdSaoPaulo(new Date());
  if (ymd === hoje) return `Hoje, ${diaMes} · ${hora}`;
  if (ymd === somarDiasYmd(hoje, 1)) return `Amanhã, ${diaMes} · ${hora}`;
  return `${nomeDiaSemana(data)}, ${diaMes} · ${hora}`;
};

/** Badge do card de evento: "Quarta-feira, 18/11 às 19:30". `oculta`: texto no lugar da hora. */
export const formatarHorarioEvento = (iso: string, oculta?: string): string => {
  const data = new Date(iso);
  const diaMes0 = formatarDiaMes(data);
  if (oculta) {
    const ymd0 = ymdSaoPaulo(data);
    const hoje0 = ymdSaoPaulo(new Date());
    const dia0 =
      ymd0 === hoje0 ? "Hoje" : ymd0 === somarDiasYmd(hoje0, 1) ? "Amanhã" : nomeDiaSemana(data);
    return `${dia0}, ${diaMes0} · ${oculta}`;
  }
  const hora = formatarHora(iso);
  const diaMes = formatarDiaMes(data);
  const ymd = ymdSaoPaulo(data);
  const hoje = ymdSaoPaulo(new Date());
  if (ymd === hoje) return `Hoje, ${diaMes} às ${hora}`;
  if (ymd === somarDiasYmd(hoje, 1)) return `Amanhã, ${diaMes} às ${hora}`;
  return `${nomeDiaSemana(data)}, ${diaMes} às ${hora}`;
};

export const formatarPeriodoEvento = (
  aberturaIso: string,
  encerramentoIso: string | null,
  oculta?: string,
): string => {
  if (oculta) return formatarHorarioEvento(aberturaIso, oculta);
  const inicio = formatarHorarioEvento(aberturaIso);
  if (!encerramentoIso) return inicio;
  const ymdAbertura = ymdSaoPaulo(new Date(aberturaIso));
  const ymdFim = ymdSaoPaulo(new Date(encerramentoIso));
  if (ymdAbertura === ymdFim) {
    return `${inicio} · até ${formatarHora(encerramentoIso)}`;
  }
  return `${inicio} até ${formatarHorarioEvento(encerramentoIso)}`;
};

export const formatarDataCurta = (ymd: string): string => {
  const [ano, mes, dia] = ymd.split("-").map(Number);
  return `${String(dia).padStart(2, "0")}/${String(mes).padStart(2, "0")}/${ano}`;
};
