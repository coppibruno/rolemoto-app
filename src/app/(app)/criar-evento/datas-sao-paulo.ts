const TZ = "America/Sao_Paulo";

export const ymdSaoPaulo = (iso: string): string =>
  new Intl.DateTimeFormat("en-CA", {
    timeZone: TZ,
    year: "numeric",
    month: "2-digit",
    day: "2-digit",
  }).format(new Date(iso));

export const horaSaoPaulo = (iso: string): string => {
  const parts = new Intl.DateTimeFormat("en-GB", {
    timeZone: TZ,
    hour: "2-digit",
    minute: "2-digit",
    hourCycle: "h23",
  }).formatToParts(new Date(iso));
  const ler = (tipo: string) => parts.find((parte) => parte.type === tipo)?.value ?? "00";
  const hora = ler("hour") === "24" ? "00" : ler("hour");
  return `${hora}:${ler("minute")}`;
};
