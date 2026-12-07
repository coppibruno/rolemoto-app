const TZ = "America/Sao_Paulo";

const capitalizar = (texto: string): string =>
  texto.charAt(0).toUpperCase() + texto.slice(1);

/** "Quarta-feira, 18/11". */
export const formatarDataExtenso = (iso: string): string => {
  const data = new Date(iso);
  const weekday = new Intl.DateTimeFormat("pt-BR", {
    timeZone: TZ,
    weekday: "long",
  }).format(data);
  const diaMes = new Intl.DateTimeFormat("pt-BR", {
    timeZone: TZ,
    day: "2-digit",
    month: "2-digit",
  }).format(data);
  return `${capitalizar(weekday)}, ${diaMes}`;
};

export const formatarHoraEvento = (iso: string): string =>
  new Intl.DateTimeFormat("pt-BR", {
    timeZone: TZ,
    hour: "2-digit",
    minute: "2-digit",
    hour12: false,
  }).format(new Date(iso));

const parte = (iso: string, opcoes: Intl.DateTimeFormatOptions): string =>
  new Intl.DateTimeFormat("pt-BR", { timeZone: TZ, ...opcoes })
    .format(new Date(iso))
    .replace(".", "");

const ymd = (data: Date): string =>
  new Intl.DateTimeFormat("en-CA", { timeZone: TZ }).format(data);

/** Bilhete da data: "SÁB", "12", "DEZ" e, quando cabe, "Hoje"/"Amanhã". */
export const bilheteEvento = (iso: string) => {
  const dia = ymd(new Date(iso));
  const hoje = ymd(new Date());
  const amanha = ymd(new Date(Date.now() + 24 * 60 * 60 * 1000));
  return {
    ymd: dia,
    semana: parte(iso, { weekday: "short" }).toUpperCase(),
    dia: parte(iso, { day: "2-digit" }),
    mes: parte(iso, { month: "short" }).toUpperCase(),
    mesNumero: parte(iso, { month: "2-digit" }),
    relativo: dia === hoje ? "Hoje" : dia === amanha ? "Amanhã" : null,
    extenso: formatarDataExtenso(iso),
  };
};
