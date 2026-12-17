import type { BandeiraNova } from "@/types/bandeira";

/** Estados do Brasil com bandeira real em `public/bandeiras/br/{uf}.svg`. */
const UFS_BRASIL = new Set([
  "ac", "al", "ap", "am", "ba", "ce", "df", "es", "go", "ma", "mt", "ms", "mg", "pa",
  "pb", "pr", "pe", "pi", "rj", "rn", "rs", "ro", "rr", "sc", "sp", "se", "to",
]);

/** Estados de outros países com bandeira real (SPEC 090 §6.3): "pais/codigo" → arquivo. */
const ESTADOS_COM_IMAGEM = new Set<string>();

/** Código do país de uma bandeira: "BR-SC" → "BR"; "BR" → "BR". */
export const paisDoCodigo = (codigo: string): string => codigo.split("-")[0].toUpperCase();

/**
 * Imagem da bandeira. País: SVG do flag-icons. UF do Brasil: bandeira real.
 * Outro estado: `null` (o componente desenha o selo com a bandeira do país).
 */
export const urlBandeira = (codigo: string): string | null => {
  const [pais, sub] = codigo.split("-");
  const p = pais.toLowerCase();
  if (!sub) return `/bandeiras/paises/${p}.svg`;
  const s = sub.toLowerCase();
  if (p === "br") return UFS_BRASIL.has(s) ? `/bandeiras/br/${s}.svg` : null;
  return ESTADOS_COM_IMAGEM.has(`${p}/${s}`) ? `/bandeiras/${p}/${s}.svg` : null;
};

/** Texto curto do selo: sigla da subdivisão (SC, B, MO) ou 3 primeiras letras do nome. */
export const siglaDoSelo = (codigo: string, nome: string): string => {
  const sub = codigo.split("-")[1];
  if (sub && sub.length <= 3) return sub.toUpperCase();
  return nome.slice(0, 3).toUpperCase();
};

const FORMATO_DESDE = new Intl.DateTimeFormat("pt-BR", { month: "short", year: "numeric" });

/** "2026-03-10T…" → "desde mar/2026". */
export const formatarDesde = (iso: string): string => {
  const data = new Date(iso);
  if (Number.isNaN(data.getTime())) return "";
  const partes = FORMATO_DESDE.formatToParts(data);
  const mes = (partes.find((p) => p.type === "month")?.value ?? "").replace(".", "");
  const ano = partes.find((p) => p.type === "year")?.value ?? "";
  return `desde ${mes}/${ano}`;
};

const lista = (nomes: string[]): string =>
  nomes.length <= 1 ?
    (nomes[0] ?? "") :
    `${nomes.slice(0, -1).join(", ")} e ${nomes[nomes.length - 1]}`;

/** Frase do aviso da tela Gravar rolê (Q8). O país novo vem por último. */
export const fraseBandeirasNovas = (novas: BandeiraNova[]): string => {
  if (novas.length === 0) return "";
  const ordenadas = [
    ...novas.filter((b) => b.tipo === "estado"),
    ...novas.filter((b) => b.tipo === "pais"),
  ];
  if (ordenadas.length === 1) return `🎉 Nova bandeira: ${ordenadas[0].nome}!`;
  return `🎉 ${ordenadas.length} bandeiras novas: ${lista(ordenadas.map((b) => b.nome))}`;
};
