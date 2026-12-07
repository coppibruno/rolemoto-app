import type { Localizacao } from "@/types/role";

const TZ = "America/Sao_Paulo";

const parte = (iso: string, opcoes: Intl.DateTimeFormatOptions): string =>
  new Intl.DateTimeFormat("pt-BR", { timeZone: TZ, ...opcoes })
    .format(new Date(iso))
    .replace(".", "");

const ymd = (data: Date): string =>
  new Intl.DateTimeFormat("en-CA", { timeZone: TZ }).format(data);

/** Bilhete da saída: "TER", "08", "DEZ" e, quando cabe, "Hoje"/"Amanhã". */
export const bilheteDaData = (iso: string) => {
  const dia = ymd(new Date(iso));
  const hoje = ymd(new Date());
  const amanha = ymd(new Date(Date.now() + 24 * 60 * 60 * 1000));
  return {
    semana: parte(iso, { weekday: "short" }).toUpperCase(),
    dia: parte(iso, { day: "2-digit" }),
    mes: parte(iso, { month: "short" }).toUpperCase(),
    relativo: dia === hoje ? "Hoje" : dia === amanha ? "Amanhã" : null,
    semanaLonga: parte(iso, { weekday: "long" }),
  };
};

export const horaDaSaida = (iso: string): string =>
  parte(iso, { hour: "2-digit", minute: "2-digit", hour12: false });

type Coord = Pick<Localizacao, "lat" | "lng">;

export type NoDesenho = { x: number; y: number; tipo: "saida" | "parada" | "destino"; marca: string };

/**
 * Projeta a rota numa caixa `largura × altura` (equirretangular, corrigida pela
 * latitude média). Um ponto só fica no centro.
 */
export const desenharRota = (
  pontos: Coord[],
  comSaida: boolean,
  largura: number,
  altura: number,
  margem: number,
): NoDesenho[] => {
  if (pontos.length === 0) return [];
  const latMedia = pontos.reduce((s, p) => s + p.lat, 0) / pontos.length;
  const k = Math.cos((latMedia * Math.PI) / 180);
  const xs = pontos.map((p) => p.lng * k);
  const ys = pontos.map((p) => -p.lat);
  const minX = Math.min(...xs);
  const minY = Math.min(...ys);
  const spanX = Math.max(...xs) - minX;
  const spanY = Math.max(...ys) - minY;
  const util = { w: largura - margem * 2, h: altura - margem * 2 };
  const escala = Math.min(
    spanX > 0 ? util.w / spanX : Infinity,
    spanY > 0 ? util.h / spanY : Infinity,
  );
  const s = Number.isFinite(escala) ? escala : 0;
  const offX = (largura - spanX * s) / 2;
  const offY = (altura - spanY * s) / 2;
  const ultimo = pontos.length - 1;
  return pontos.map((_, i) => {
    const tipo = i === ultimo ? "destino" : i === 0 && comSaida ? "saida" : "parada";
    const marca =
      tipo === "destino" ? "D" : tipo === "saida" ? "S" : String(comSaida ? i : i + 1);
    return { x: offX + (xs[i] - minX) * s, y: offY + (ys[i] - minY) * s, tipo, marca };
  });
};
