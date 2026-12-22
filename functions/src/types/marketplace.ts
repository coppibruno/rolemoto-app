/**
 * SPEC 084 — Marketplace (classificados com chat próprio).
 * Datas em ISO (string), como no rolê relâmpago.
 */

export const ESTADOS_ANUNCIO = [
  "em_analise",
  "ativo",
  "reservado",
  "vendido",
  "pausado",
  "expirado",
  "recusado",
] as const;
export type EstadoAnuncio = (typeof ESTADOS_ANUNCIO)[number];

export const CONDICOES = ["novo", "usado_otimo", "usado_bom", "com_defeito"] as const;
export type Condicao = (typeof CONDICOES)[number];

export const DOCUMENTACOES = ["em_dia", "com_debitos", "sem_documento"] as const;
export type Documentacao = (typeof DOCUMENTACOES)[number];

export type MotivoFila =
  "novo" | "editado" | "ia_recusou" | "ia_falhou" | "denuncia" | "edicao_recusada";

export type FotoAnuncio = {url: string; path: string; largura: number; altura: number};

export type DadosMoto = {
  marcaId: string;
  marcaNome: string;
  modeloId?: string;
  modeloNome: string;
  ano: number;
  km: number;
  cilindrada?: number;
  cor?: string;
  documentacao: Documentacao;
  unicoDono?: boolean;
  revisoesConcessionaria?: boolean;
};

export type ModeracaoAnuncio = {
  origem: "ia" | "admin";
  veredito: "aprovado" | "recusado" | "falhou" | "pendente";
  motivo?: string;
  categoriaSugerida?: string;
  modelo?: string;
  avaliadoEm?: string;
  adminId?: string;
  pendenteAdmin: boolean;
  motivoFila?: MotivoFila;
  /** `criacao`: anúncio em análise; `edicao`: no ar, reavaliado em segundo plano (Q19). */
  contexto?: "criacao" | "edicao";
  /** A IA precisa (re)avaliar. O trigger zera ao terminar. */
  pendenteIa: boolean;
  /** Muda a cada pedido de análise; o trigger só roda uma vez por pedido. */
  solicitacaoId?: string;
  solicitadaEm?: string;
  /** Denúncias abertas que levaram o anúncio para a fila. */
  denuncias?: number;
};

export type Anuncio = {
  id: string;
  vendedorId: string;
  estado: EstadoAnuncio;
  categoria: string;
  subcategoria: string;
  titulo: string;
  descricao?: string;
  /** Centavos. */
  preco: number;
  negociavel: boolean;
  aceitaTroca: boolean;
  enviaBrasil: boolean;
  condicao?: Condicao;
  tamanho?: string;
  marcaItem?: string;
  moto?: DadosMoto;
  fotos: FotoAnuncio[];
  cidade: string;
  uf: string;
  lat: number;
  lng: number;
  geohash: string;
  palavras: string[];
  moderacao: ModeracaoAnuncio;
  motivoRecusa?: string;
  vendidoPara?: string;
  qtdSalvos: number;
  qtdConversas: number;
  criadoEm: string;
  atualizadoEm: string;
  publicadoEm?: string;
  expiraEm?: string;
  vendidoEm?: string;
  apagarEm?: string;
  avisoExpiracaoEm?: string;
  /** Reenvio depois de recusa não conta no limite diário (Q21). */
  reenvio?: boolean;
};

/** Campos editáveis pelo vendedor (já validados). */
export type DadosAnuncio = Pick<
  Anuncio,
  | "categoria"
  | "subcategoria"
  | "titulo"
  | "preco"
  | "negociavel"
  | "aceitaTroca"
  | "enviaBrasil"
  | "fotos"
  | "cidade"
  | "uf"
  | "lat"
  | "lng"
> & {
  descricao?: string;
  condicao?: Condicao;
  tamanho?: string;
  marcaItem?: string;
  moto?: DadosMoto;
};

export type ConversaMarketplace = {
  id: string;
  anuncioId: string;
  vendedorId: string;
  compradorId: string;
  participantes: string[];
  anuncioResumo: {
    titulo: string;
    preco: number;
    capaUrl: string;
    estado: EstadoAnuncio | "removido";
  };
  ultimaMensagemTexto: string;
  ultimaMensagemEm: string;
  ultimaMensagemAutorId: string;
  naoLidaPara: string[];
  apagadaPara: string[];
  bloqueada: boolean;
  criadoEm: string;
};

export type MensagemMarketplace = {
  id: string;
  autorId: string;
  texto?: string;
  foto?: {url: string; path: string};
  tipo: "texto" | "foto" | "sistema";
  criadoEm: string;
};

export type MarcaMoto = {
  id: string;
  fipeCodigo: string;
  nome: string;
  ordem: number;
  ativa: boolean;
};
export type ModeloMoto = {
  id: string;
  marcaId: string;
  fipeCodigo: string;
  nome: string;
  nomeNormalizado: string;
};

export type ConfigMarketplace = {
  ativo: boolean;
  /** `false` (padrão): sem IA, todo anúncio espera o admin aprovar. */
  moderacaoIa: boolean;
  modeloIa: string;
  limiteDiario: number;
  limiteAtivos: number;
  diasExpiracao: number;
};
