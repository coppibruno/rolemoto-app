import type { CupomAbertoItem } from "@/types/oferta-local";

/** SPEC 091 AP15 — textos e formatos de "Meus cupons". */
export const COPY_CUPONS = {
  titulo: "Meus cupons",
  abaDisponiveis: "Disponíveis",
  abaAbertos: "Já abri",
  abaUsados: "Usados",
  buscar: "Buscar pelo nome do negócio",
  tentar: "Não foi possível carregar. Tentar de novo",
  encerrada: "Oferta encerrada",
  usado: "Usado",
  vazioUsados: "Nenhum cupom usado ainda",
  vazioUsadosCorpo: "No caixa, abra o cupom. O atendente toca em \"Já usei\" e ele aparece aqui.",
  vazioDisponiveis: "Nenhuma oferta no ar agora",
  vazioDisponiveisCorpo: "Quando um local ou serviço parceiro abrir uma oferta, ela aparece aqui.",
  vazioAbertos: "Você ainda não abriu nenhum cupom",
  vazioAbertosCorpo: "Abra o cupom de uma oferta e mostre o código no caixa. O histórico fica aqui.",
} as const;

export const PERIODOS_CUPONS = [
  { id: "tudo", rotulo: "Tudo" },
  { id: "30d", rotulo: "30 dias" },
  { id: "6m", rotulo: "6 meses" },
] as const;

export const formatarDistanciaCupom = (km: number): string =>
  km < 1 ? "menos de 1 km" : `${km.toLocaleString("pt-BR", { maximumFractionDigits: 1 })} km`;

export const formatarDataCupom = (iso: string): string =>
  new Intl.DateTimeFormat("pt-BR", {
    timeZone: "America/Sao_Paulo",
    day: "2-digit",
    month: "short",
    year: "numeric",
  }).format(new Date(iso));

export const hrefNegocio = (item: Pick<CupomAbertoItem, "localId" | "localTipo">): string =>
  item.localTipo === "servico"
    ? `/servicos/${encodeURIComponent(item.localId)}`
    : `/locais/${encodeURIComponent(item.localId)}`;
