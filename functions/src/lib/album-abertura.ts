/** SPEC 091 AP14 — contagem de aberturas do álbum (`/a/[id]`). Regras puras. */

const ROBOS = [
  "bot",
  "crawler",
  "spider",
  "slurp",
  "facebookexternalhit",
  "whatsapp",
  "telegram",
  "preview",
  "headless",
  "lighthouse",
  "curl/",
  "wget/",
  "python-requests",
  "go-http-client",
  "okhttp-bot",
];

/** Robôs que se identificam como tal não somam. Sem User-Agent também não. */
export const ehRoboConhecido = (userAgent: string | null | undefined): boolean => {
  const ua = (userAgent ?? "").trim().toLowerCase();
  if (!ua) return true;
  return ROBOS.some((marca) => ua.includes(marca));
};

export const DIAS_SEMANA_ABERTURAS = 7;

/** Soma `abertura` dos dias de várias listas de `DiaContador`. */
export const somarAberturas = (
  dias: {contagens: Record<string, number>}[][],
): number =>
  dias.reduce(
    (total, lista) => total + lista.reduce((t, d) => t + (d.contagens.abertura ?? 0), 0),
    0,
  );
