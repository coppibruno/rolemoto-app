import { fimDoEventoMs } from "@/lib/evento-encerrado";
import type { CupomEventoResumo, EventoFeedItem } from "@/types/evento";
import type { OfertaVigenteResumo } from "@/types/oferta-local";
import type { Localizacao } from "@/types/role";

/**
 * Faixa "Perto de você" do Início: os eventos dos próximos dias, do mais perto
 * para o mais longe. Sem localização, do mais cedo para o mais tarde.
 */

export const RAIO_PERTO_KM = 100;
export const DIAS_PERTO = 30;
export const LIMITE_PERTO = 8;

const TZ = "America/Sao_Paulo";
const DIA_MS = 24 * 60 * 60 * 1000;

export type ItemPerto = {
  id: string;
  titulo: string;
  href: string;
  inicioIso: string;
  onde: string;
  distanciaKm: number | null;
  fotoUrl: string;
  /** Evento restrito em que quem lê não entrou: sem hora e sem local. */
  horarioOculto?: boolean;
  /** Evento impulsionado (SPEC 089): vai acima do carrossel, fora do filtro e do limite. */
  destaque?: boolean;
  cupom?: CupomEventoResumo | null;
  ofertaLocal?: OfertaVigenteResumo | null;
};

const UFS = new Set([
  "AC", "AL", "AP", "AM", "BA", "CE", "DF", "ES", "GO", "MA", "MT", "MS", "MG", "PA",
  "PB", "PR", "PE", "PI", "RJ", "RN", "RS", "RO", "RR", "SC", "SP", "SE", "TO",
]);

const ESTADOS = new Set(
  [
    "Acre", "Alagoas", "Amapá", "Amazonas", "Bahia", "Ceará", "Distrito Federal",
    "Espírito Santo", "Goiás", "Maranhão", "Mato Grosso", "Mato Grosso do Sul",
    "Minas Gerais", "Pará", "Paraíba", "Paraná", "Pernambuco", "Piauí", "Rio de Janeiro",
    "Rio Grande do Norte", "Rio Grande do Sul", "Rondônia", "Roraima", "Santa Catarina",
    "São Paulo", "Sergipe", "Tocantins",
  ].map((e) => e.toLowerCase()),
);

const ehEstado = (parte: string): boolean =>
  UFS.has(parte.toUpperCase()) || ESTADOS.has(parte.toLowerCase());

const ehRuido = (parte: string): boolean =>
  /^brasil$/i.test(parte) || /^regi[aã]o /i.test(parte) || /^\d{5}-?\d{3}$/.test(parte);

/**
 * Cidade a partir do endereço salvo, que vem em formatos variados:
 * "Kdog Lanches, Centro, Rio do Sul - SC", "Porto Vitória, PR",
 * "Parque X, São Miguel, Garibaldi, Rio Grande do Sul, Região Sul, 95720-000, Brasil".
 */
export const cidadeDoEndereco = (endereco: string): string | null => {
  const partes = endereco
    .split(",")
    .map((p) => p.trim())
    .filter((p) => p && !ehRuido(p));

  for (let i = partes.length - 1; i >= 0; i--) {
    const comUf = partes[i].match(/^(.+?)\s*[-–]\s*([A-Za-z]{2})$/);
    if (comUf && UFS.has(comUf[2].toUpperCase())) return comUf[1].trim();
    if (ehEstado(partes[i])) return i > 0 ? partes[i - 1] : null;
  }
  return null;
};

export const ondeDe = (local: Localizacao): string =>
  cidadeDoEndereco(local.endereco) ?? (local.nome.trim() || local.endereco.split(",")[0].trim());

const porDataEDistancia = (a: ItemPerto, b: ItemPerto): number => {
  const porData = a.inicioIso.localeCompare(b.inicioIso);
  if (porData !== 0) return porData;
  if (a.distanciaKm !== null && b.distanciaKm !== null) return a.distanciaKm - b.distanciaKm;
  return 0;
};

export const paraItem = (e: EventoFeedItem, destaque: boolean): ItemPerto => ({
  id: e.id,
  titulo: e.titulo,
  href: `/eventos/${e.id}`,
  inicioIso: e.dataHoraAbertura,
  onde: ondeDe(e.local),
  distanciaKm: typeof e.distanciaKm === "number" ? e.distanciaKm : null,
  fotoUrl: e.fotoCapaUrl ?? "",
  horarioOculto: e.horarioOculto === true,
  ...(destaque ? { destaque: true, cupom: e.cupom ?? null, ofertaLocal: e.ofertaLocal ?? null } : {}),
});

export const montarItensPerto = ({
  eventos,
  agora = new Date(),
  dias = DIAS_PERTO,
  limite = LIMITE_PERTO,
}: {
  eventos: EventoFeedItem[];
  agora?: Date;
  dias?: number;
  limite?: number;
}): ItemPerto[] => {
  const inicio = agora.getTime();
  const fim = inicio + dias * DIA_MS;

  const doDestaque = eventos.find((e) => e.destaque === true);
  const destaque = doDestaque ? [paraItem(doDestaque, true)] : [];

  const resto = eventos
    .filter((e) => e !== doDestaque)
    .filter((e) => {
      // Evento que já abriu mas ainda não acabou continua valendo.
      const abre = Date.parse(e.dataHoraAbertura);
      const acaba = fimDoEventoMs(e);
      return !e.cancelada && acaba >= inicio && abre <= fim;
    })
    .map((e) => paraItem(e, false))
    .sort(porDataEDistancia)
    .slice(0, limite);

  return [...destaque, ...resto];
};

const ymd = (data: Date): string =>
  new Intl.DateTimeFormat("en-CA", {
    timeZone: TZ,
    year: "numeric",
    month: "2-digit",
    day: "2-digit",
  }).format(data);

const somarDia = (data: Date, dias: number): Date => new Date(data.getTime() + dias * DIA_MS);

export type RotuloData = { dia: string; legenda: string; destaque: boolean; hora: string };

/** "13" + "dez · dom", ou "Hoje"/"Amanhã" em destaque; hora "19h" ou "19h30". */
export const rotuloData = (iso: string, agora = new Date()): RotuloData => {
  const data = new Date(iso);
  const dia = new Intl.DateTimeFormat("pt-BR", { timeZone: TZ, day: "2-digit" }).format(data);
  const [h, m] = new Intl.DateTimeFormat("en-GB", {
    timeZone: TZ,
    hour: "2-digit",
    minute: "2-digit",
    hour12: false,
  })
    .format(data)
    .split(":");
  const hora = `${Number(h)}h${m === "00" ? "" : m}`;

  const alvo = ymd(data);
  if (alvo === ymd(agora)) return { dia, legenda: "Hoje", destaque: true, hora };
  if (alvo === ymd(somarDia(agora, 1))) return { dia, legenda: "Amanhã", destaque: true, hora };

  const mes = new Intl.DateTimeFormat("pt-BR", { timeZone: TZ, month: "short" })
    .format(data)
    .replace(".", "");
  const semana = new Intl.DateTimeFormat("pt-BR", { timeZone: TZ, weekday: "short" })
    .format(data)
    .replace(".", "");
  return { dia, legenda: `${mes} · ${semana}`, destaque: false, hora };
};
