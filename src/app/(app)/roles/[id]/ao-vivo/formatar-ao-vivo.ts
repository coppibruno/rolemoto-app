const TZ = "America/Sao_Paulo";

export const formatarRelogio = (ms: number): string =>
  new Intl.DateTimeFormat("pt-BR", {
    timeZone: TZ,
    hour: "2-digit",
    minute: "2-digit",
    second: "2-digit",
    hour12: false,
  }).format(new Date(ms));

export const formatarDiaHora = (iso: string): string => {
  const data = new Date(iso);
  if (Number.isNaN(data.getTime())) return "";
  return new Intl.DateTimeFormat("pt-BR", {
    timeZone: TZ,
    weekday: "short",
    day: "2-digit",
    month: "short",
    hour: "2-digit",
    minute: "2-digit",
    hour12: false,
  }).format(data);
};

/** "2 d 3 h", "3 h 05 min", "12 min". Sempre positivo. */
export const formatarDuracao = (ms: number): string => {
  const totalMin = Math.max(0, Math.ceil(ms / 60000));
  const dias = Math.floor(totalMin / 1440);
  const horas = Math.floor((totalMin % 1440) / 60);
  const minutos = totalMin % 60;
  if (dias > 0) return `${dias} d ${horas} h`;
  if (horas > 0) return `${horas} h ${String(minutos).padStart(2, "0")} min`;
  return `${minutos} min`;
};
