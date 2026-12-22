import type { OfertaVigenteResumo } from "@/types/oferta-local";

/** SPEC 082 — contrato do mapa (espelha `functions/src/lib/mapa.ts`). */

/** `rotabiker` = locais marcados como Rota Biker; o filtro "Locais" também os mostra. */
export const TIPOS_MAPA = ["role", "evento", "local", "rotabiker", "servico"] as const;
export type TipoMapa = (typeof TIPOS_MAPA)[number];

export const RAIOS_MAPA_KM = [25, 50, 100, 250, 500] as const;
export type RaioMapaKm = (typeof RAIOS_MAPA_KM)[number];
export const RAIO_PADRAO_MAPA_KM: RaioMapaKm = 50;

/** Janela de tempo de rolês e eventos: quantos dias à frente aparecem no mapa. */
export const JANELAS_MAPA_DIAS = [10, 20, 30, 60] as const;
export type JanelaMapaDias = (typeof JANELAS_MAPA_DIAS)[number];
export const JANELA_PADRAO_MAPA_DIAS: JanelaMapaDias = 60;

/** Ao abrir o Mapa só os Eventos aparecem; escolher outro tipo troca (um por vez). */
export const TIPO_PADRAO_MAPA: TipoMapa = "evento";

export type Coord = { lat: number; lng: number };

export type PinoMapa = {
  id: string;
  tipo: TipoMapa;
  lat: number;
  lng: number;
  titulo: string;
  categoria?: string;
  inicio?: string;
  aoVivo?: boolean;
  serieDia?: string;
  destino?: Coord;
  saidaOculta?: boolean;
  /** SPEC 083 — pino sintético de um rolê relâmpago (`id` = `relampago:<id>`). */
  relampago?: boolean;
};

export type RespostaMapa = {
  pinos: PinoMapa[];
  geradoEm: string;
  truncado?: boolean;
  relampagos?: RelampagoMapa[];
};

/** SPEC 083 — rolê relâmpago (espelha `functions/src/types/relampago.ts`). */
export type PessoaRelampago = { uid: string; nome: string; fotoUrl: string };

export type RelampagoMapa = {
  id: string;
  lat: number;
  lng: number;
  frase: string;
  descricao: string;
  fotoUrl: string | null;
  criadoEm: string;
  expiraEm: string;
  criador: PessoaRelampago;
  marcados: PessoaRelampago[];
  qtdIndo: number;
  qtdCheguei: number;
  minhaReacao: "indo" | "cheguei" | null;
  souCriador: boolean;
  souMarcado: boolean;
  renovacoes: number;
  reagentes?: Array<PessoaRelampago & { tipo: "indo" | "cheguei" }>;
};

export const PREFIXO_PINO_RELAMPAGO = "relampago:";
export const ehPinoRelampago = (pino: Pick<PinoMapa, "id" | "relampago">): boolean =>
  pino.relampago === true;

/** O relâmpago entra no mapa como pino comum, por cima dos demais. */
export const pinoDoRelampago = (r: RelampagoMapa): PinoMapa => ({
  id: `${PREFIXO_PINO_RELAMPAGO}${r.id}`,
  tipo: "role",
  lat: r.lat,
  lng: r.lng,
  titulo: r.frase || "Rolê relâmpago",
  aoVivo: true,
  relampago: true,
});

export const COR_RELAMPAGO = "#FFC400";

export type HorarioDiaLocal = {
  dia: string;
  fechado: boolean;
  abertura: string | null;
  fechamento: string | null;
};

export type CardRole = {
  tipo: "role";
  id: string;
  titulo: string;
  inicio: string;
  aoVivo: boolean;
  saidaOculta: boolean;
  saida: { lat: number; lng: number; nome: string; endereco: string };
  destino: { lat: number; lng: number; nome: string };
  paradas: { lat: number; lng: number; nome: string }[];
  trajeto: Coord[];
  rotaKm: number;
  organizador: string;
  motoclubeSigla: string | null;
  confirmados: number;
  participando: boolean;
  acesso: "aberto" | "fechado";
};

export type CardEvento = {
  tipo: "evento";
  id: string;
  titulo: string;
  categoria: string;
  inicio: string;
  aoVivo: boolean;
  serieDia: string | null;
  local: { lat: number; lng: number; nome: string; endereco: string };
  gratis: boolean;
  confirmados: number;
  participando: boolean;
  motoclubeSigla: string | null;
};

export type CardLocal = {
  tipo: "local" | "servico" | "rotabiker";
  /** Número do monumento (só Rota Biker). */
  rotaBikerNumero?: number | null;
  id: string;
  titulo: string;
  categoria: string;
  endereco: string;
  lat: number;
  lng: number;
  notaMedia: number;
  totalAvaliacoes: number;
  aberto24h: boolean;
  horarios: HorarioDiaLocal[];
  /** SPEC 091 AP15: oferta de parceria no ar agora (só no card de prévia). */
  ofertaVigente?: OfertaVigenteResumo | null;
};

export type CardMapa = CardRole | CardEvento | CardLocal;

/** Trajeto desenhado no mapa (rolê selecionado ou com zoom próximo). */
export type TrajetoMapa = {
  pontos: Coord[];
  paradas: Coord[];
  destino: Coord;
  /** `false` ao restaurar a tela: a câmera já está onde a pessoa deixou. */
  enquadrar?: boolean;
};

export const COR_TIPO: Record<TipoMapa, string> = {
  role: "#FF6B1A",
  evento: "#8B5CF6",
  local: "#3B82F6",
  rotabiker: "#F59E0B",
  servico: "#22C55E",
};

/** Texto legível sobre `COR_TIPO` (contraste mínimo de 4,5:1). */
export const COR_TEXTO_TIPO: Record<TipoMapa, string> = {
  role: "#1a0d00",
  evento: "#140a2e",
  local: "#04132e",
  rotabiker: "#1a0d00",
  servico: "#04210f",
};

export const ROTULO_TIPO: Record<TipoMapa, string> = {
  role: "Rolês",
  evento: "Eventos",
  local: "Locais",
  rotabiker: "Rota Biker",
  servico: "Serviços",
};

export const ICONE_TIPO: Record<TipoMapa, string> = {
  role: "two_wheeler",
  evento: "event",
  local: "location_on",
  rotabiker: "flag",
  servico: "build",
};

/** Centro do Sul do Brasil, quando não há GPS (Q13). */
export const CENTRO_SUL: Coord = { lat: -27.6, lng: -51.0 };
export const ZOOM_SUL = 6;
/** Com zoom ≥ isso, desenha os trajetos já em cache (Q8/Q16). */
export const ZOOM_TRAJETOS = 12;

/**
 * No SDK nativo os ícones são lidos de dentro do APK/IPA. O pino do Rota Biker nasceu depois da
 * versão 17 do Android, então ele vem por URL (o plugin aceita `https:`): aparece sem exigir
 * versão nova do app e passa a ser lido do APK quando uma versão futura o incluir.
 */
export const urlIconeNativo = (tipo: TipoMapa, aoVivo?: boolean, relampago?: boolean): string =>
  relampago ?
    `${typeof window === "undefined" ? "https://www.rolemoto.com.br" : window.location.origin}/mapa/pino-relampago.png` :
  tipo === "rotabiker" ?
    "https://www.rolemoto.com.br/mapa/pino-rotabiker.png" :
    urlIconePino(tipo, aoVivo);

export const urlIconePino = (tipo: TipoMapa, aoVivo?: boolean): string =>
  `mapa/pino-${tipo}${aoVivo ? "-aovivo" : ""}.png`;

/** Zoom do Google que enquadra um círculo de `raioKm` numa tela de ~360 px. */
export const zoomParaRaio = (raioKm: number): number => {
  if (raioKm <= 25) return 9;
  if (raioKm <= 50) return 8;
  if (raioKm <= 100) return 7.5;
  if (raioKm <= 250) return 6;
  return 5;
};

const KM_POR_GRAU = 111.32;

/** Distância aproximada (km) entre dois pontos, boa para decidir "longe do centro". */
export const distanciaKm = (a: Coord, b: Coord): number => {
  const dLat = (a.lat - b.lat) * KM_POR_GRAU;
  const dLng = (a.lng - b.lng) * KM_POR_GRAU * Math.cos(((a.lat + b.lat) / 2) * (Math.PI / 180));
  return Math.hypot(dLat, dLng);
};

/** Pinos praticamente no mesmo ponto (≈ 30 m) abrem a lista (Q20). */
export const mesmoPonto = (pinos: readonly Coord[]): boolean =>
  pinos.length > 1 && pinos.every((p) => distanciaKm(p, pinos[0]) < 0.03);

/** Tipo que mais aparece num grupo (a cor do grupo, Q6). */
export const tipoPredominante = (tipos: readonly TipoMapa[]): TipoMapa => {
  const contagem = new Map<TipoMapa, number>();
  for (const t of tipos) contagem.set(t, (contagem.get(t) ?? 0) + 1);
  let melhor: TipoMapa = tipos[0] ?? "role";
  let max = 0;
  for (const t of TIPOS_MAPA) {
    const n = contagem.get(t) ?? 0;
    if (n > max) {
      max = n;
      melhor = t;
    }
  }
  return melhor;
};
