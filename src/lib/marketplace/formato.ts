/** SPEC 084 — formatação e montagem de consultas do Marketplace (puro, testável). */
import type { FiltrosVitrine, RaioVitrine } from "@/types/marketplace";

const BRL = new Intl.NumberFormat("pt-BR", {
  style: "currency",
  currency: "BRL",
  maximumFractionDigits: 0,
});

/** Centavos → "R$ 1.500". Centavos quebrados aparecem só quando existem. */
export const formatarPreco = (centavos: number): string => {
  if (centavos % 100 === 0) return BRL.format(centavos / 100).replace(/ /g, " ");
  return new Intl.NumberFormat("pt-BR", { style: "currency", currency: "BRL" })
    .format(centavos / 100)
    .replace(/ /g, " ");
};

/** "1.500,50", "1500", "R$ 2.000" → centavos. `null` quando não é número positivo. */
export const precoParaCentavos = (texto: string): number | null => {
  const limpo = texto.replace(/[^\d,.]/g, "");
  if (!limpo) return null;
  let normal = limpo;
  if (limpo.includes(",")) {
    normal = limpo.replace(/\./g, "").replace(",", ".");
  } else if (/\.\d{3}(\.|$)/.test(limpo)) {
    normal = limpo.replace(/\./g, "");
  }
  const valor = Number(normal);
  if (!Number.isFinite(valor) || valor <= 0) return null;
  return Math.round(valor * 100);
};

/** Centavos → texto editável ("1500" ou "1500,50"). */
export const centavosParaTexto = (centavos: number): string =>
  centavos % 100 === 0
    ? String(centavos / 100)
    : (centavos / 100).toFixed(2).replace(".", ",");

export const formatarKm = (km: number): string =>
  `${new Intl.NumberFormat("pt-BR").format(km)} km`;

export const formatarDistancia = (km: number | null | undefined): string | null => {
  if (km === null || km === undefined || !Number.isFinite(km)) return null;
  if (km < 1) return "menos de 1 km";
  return `${Math.round(km)} km`;
};

export const rotuloRaio = (raio: RaioVitrine): string =>
  raio === "brasil" ? "Brasil" : `${raio} km`;

/** "no Rolemoto desde mar/2025". */
export const desdeQuando = (iso: string): string => {
  const data = new Date(iso);
  if (Number.isNaN(data.getTime())) return "";
  const mes = data.toLocaleDateString("pt-BR", { month: "short" }).replace(".", "");
  return `${mes}/${data.getFullYear()}`;
};

/** "há 5 min", "há 2 h", "ontem", "12/12". */
export const quandoCurto = (iso: string, agora = Date.now()): string => {
  const ms = agora - Date.parse(iso);
  if (!Number.isFinite(ms)) return "";
  const min = Math.floor(ms / 60_000);
  if (min < 1) return "agora";
  if (min < 60) return `há ${min} min`;
  const h = Math.floor(min / 60);
  if (h < 24) return `há ${h} h`;
  if (h < 48) return "ontem";
  const d = new Date(iso);
  return `${String(d.getDate()).padStart(2, "0")}/${String(d.getMonth() + 1).padStart(2, "0")}`;
};

export type Ponto = { lat: number; lng: number };

/** Query string de GET /marketplace/anuncios. */
export const queryVitrine = (
  f: FiltrosVitrine,
  ponto: Ponto | null,
  cursor: string | null,
): string => {
  const p = new URLSearchParams();
  const pares: [string, string][] = [
    ["q", f.q.trim()],
    ["categoria", f.categoria],
    ["subcategoria", f.subcategoria],
    ["condicao", f.condicao],
    ["marcaId", f.marcaId],
    ["modeloId", f.modeloId],
    ["anoMin", f.anoMin],
    ["anoMax", f.anoMax],
    ["kmMax", f.kmMax.replace(/\D/g, "")],
    ["ordem", f.ordem === "recentes" ? "" : f.ordem],
  ];
  for (const [k, v] of pares) if (v) p.set(k, v);
  const min = precoParaCentavos(f.precoMin);
  const max = precoParaCentavos(f.precoMax);
  if (min) p.set("precoMin", String(min));
  if (max) p.set("precoMax", String(max));
  if (f.aceitaTroca) p.set("aceitaTroca", "true");
  p.set("raioKm", String(f.raioKm));
  if (ponto) {
    p.set("lat", ponto.lat.toFixed(4));
    p.set("lng", ponto.lng.toFixed(4));
  }
  if (cursor) p.set("cursor", cursor);
  return p.toString();
};

/** Quantos filtros (além de busca, categoria e ordem) estão ligados — selo do botão. */
export const totalFiltrosAtivos = (f: FiltrosVitrine): number =>
  [
    f.subcategoria,
    f.precoMin,
    f.precoMax,
    f.condicao,
    f.aceitaTroca ? "1" : "",
    f.marcaId,
    f.modeloId,
    f.anoMin,
    f.anoMax,
    f.kmMax,
    f.raioKm !== 100 ? "1" : "",
  ].filter(Boolean).length;

const SIGLAS_UF: Record<string, string> = {
  acre: "AC", alagoas: "AL", amapa: "AP", amazonas: "AM", bahia: "BA", ceara: "CE",
  "distrito federal": "DF", "espirito santo": "ES", goias: "GO", maranhao: "MA",
  "mato grosso": "MT", "mato grosso do sul": "MS", "minas gerais": "MG", para: "PA",
  paraiba: "PB", parana: "PR", pernambuco: "PE", piaui: "PI", "rio de janeiro": "RJ",
  "rio grande do norte": "RN", "rio grande do sul": "RS", rondonia: "RO", roraima: "RR",
  "santa catarina": "SC", "sao paulo": "SP", sergipe: "SE", tocantins: "TO",
};

/** "BR-SC" ou "Santa Catarina" → "SC". */
export const siglaUf = (iso?: string, nomeEstado?: string): string => {
  if (iso && /^BR-[A-Z]{2}$/.test(iso)) return iso.slice(3);
  const chave = (nomeEstado ?? "")
    .normalize("NFD")
    .replace(/\p{M}/gu, "")
    .toLowerCase()
    .trim();
  return SIGLAS_UF[chave] ?? "";
};
