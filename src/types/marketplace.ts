/**
 * SPEC 084 — Marketplace. Espelha `functions/src/types/marketplace.ts` e as categorias de
 * `functions/src/lib/marketplace/categorias.ts` (a lista vem também de GET /marketplace/categorias).
 */

export type EstadoAnuncio =
  | "em_analise"
  | "ativo"
  | "reservado"
  | "vendido"
  | "pausado"
  | "expirado"
  | "recusado";

export type Condicao = "novo" | "usado_otimo" | "usado_bom" | "com_defeito";
export type Documentacao = "em_dia" | "com_debitos" | "sem_documento";
export type MotivoFila = "novo" | "editado" | "ia_recusou" | "ia_falhou" | "denuncia" | "edicao_recusada";

export type FotoAnuncio = { url: string; path: string; largura: number; altura: number };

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
  pendenteAdmin: boolean;
  motivoFila?: MotivoFila;
  pendenteIa: boolean;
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
  motivoRecusa?: string;
  vendidoPara?: string;
  qtdSalvos: number;
  qtdConversas: number;
  criadoEm: string;
  atualizadoEm: string;
  publicadoEm?: string;
  expiraEm?: string;
  vendidoEm?: string;
  /** Só para admins. */
  moderacao?: ModeracaoAnuncio;
  distanciaKm?: number | null;
};

export type VendedorResumo = {
  uid: string;
  nome: string;
  apelido: string;
  fotoUrl: string;
  cidade: string;
  desde: string;
  motoclube: { nome: string; slug: string } | null;
  anunciosAtivos: number;
};

export type PessoaMarketplace = { uid: string; nome: string; fotoUrl: string };

export type DetalheAnuncio = {
  anuncio: Anuncio;
  vendedor: VendedorResumo | null;
  salvo: boolean;
  souVendedor: boolean;
  minhaConversaId: string | null;
  interessados: PessoaMarketplace[];
};

export type PaginaVitrine = {
  anuncios: Anuncio[];
  proximoCursor: string | null;
  total: number;
};

export type Subcategoria = { id: string; nome: string };
export type Categoria = {
  id: string;
  nome: string;
  icone: string;
  subcategorias: Subcategoria[];
  tamanhos: string[];
};

export type MarcaMoto = { id: string; nome: string; ordem: number };
export type ModeloMoto = { id: string; nome: string };

export type OrdemVitrine = "recentes" | "menor_preco" | "perto";
export type RaioVitrine = 25 | 50 | 100 | 300 | "brasil";

export type FiltrosVitrine = {
  q: string;
  categoria: string;
  subcategoria: string;
  precoMin: string;
  precoMax: string;
  condicao: Condicao | "";
  raioKm: RaioVitrine;
  aceitaTroca: boolean;
  marcaId: string;
  modeloId: string;
  anoMin: string;
  anoMax: string;
  kmMax: string;
  ordem: OrdemVitrine;
};

export type ConversaMarketplace = {
  id: string;
  anuncioId: string;
  souVendedor: boolean;
  anuncio: {
    titulo: string;
    preco: number;
    capaUrl: string;
    estado: EstadoAnuncio | "removido";
  };
  outro: PessoaMarketplace;
  ultimaMensagemTexto: string;
  ultimaMensagemEm: string;
  ultimaMensagemMinha: boolean;
  naoLida: boolean;
  bloqueada: boolean;
};

export type MensagemMarketplace = {
  id: string;
  autorId: string;
  texto?: string;
  foto?: { url: string; path: string };
  tipo: "texto" | "foto" | "sistema";
  criadoEm: string;
};

export type ItemFilaAdmin = { anuncio: Anuncio; vendedor: PessoaMarketplace };

/** Corpo de POST/PATCH /marketplace/anuncios. */
export type EnvioAnuncio = {
  categoria: string;
  subcategoria: string;
  titulo?: string;
  complementoTitulo?: string;
  descricao?: string;
  preco: number;
  negociavel: boolean;
  aceitaTroca: boolean;
  enviaBrasil: boolean;
  condicao?: Condicao;
  tamanho?: string;
  marcaItem?: string;
  moto?: Partial<DadosMoto>;
  fotos: FotoAnuncio[];
  cidade: string;
  uf: string;
  lat: number;
  lng: number;
  aceiteTermo?: boolean;
};

export const ROTULO_ESTADO: Record<EstadoAnuncio, string> = {
  em_analise: "Em análise",
  ativo: "Ativo",
  reservado: "Reservado",
  vendido: "Vendido",
  pausado: "Pausado",
  expirado: "Expirado",
  recusado: "Recusado",
};

export const ROTULO_CONDICAO: Record<Condicao, string> = {
  novo: "Novo",
  usado_otimo: "Usado, ótimo estado",
  usado_bom: "Usado, bom estado",
  com_defeito: "Com defeito",
};

export const ROTULO_DOCUMENTACAO: Record<Documentacao, string> = {
  em_dia: "Em dia",
  com_debitos: "Com débitos",
  sem_documento: "Sem documento",
};

export const ROTULO_MOTIVO_FILA: Record<MotivoFila, string> = {
  ia_recusou: "IA recusou",
  ia_falhou: "IA falhou",
  novo: "Anúncio novo",
  editado: "Anúncio editado",
  denuncia: "Denúncia",
  edicao_recusada: "Edição recusada",
};

export const PROIBIDOS = [
  "Arma ou munição",
  "Droga",
  "Peça sem procedência ou com chassi/motor raspado ou adulterado",
  "Moto ou peça de origem duvidosa",
  "Réplica ou falsificação de marca",
  "Documento avulso (CRLV, placa)",
  "Serviço, imóvel ou animal",
  "Item sem relação com moto",
];

export const AVISO_SEGURANCA =
  "Combine pessoalmente em local público. O Rolemoto não participa da negociação nem do pagamento.";

export const TEXTO_INTERESSE_PADRAO = "Olá, ainda está disponível?";
export const CHIPS_INTERESSE = ["Aceita troca?", "Qual o menor preço?", "Onde posso ver?"];

export const RAIOS_VITRINE: RaioVitrine[] = [25, 50, 100, 300, "brasil"];
export const MAX_FOTOS_ANUNCIO = 10;

export const FILTROS_VAZIOS: FiltrosVitrine = {
  q: "",
  categoria: "",
  subcategoria: "",
  precoMin: "",
  precoMax: "",
  condicao: "",
  raioKm: 100,
  aceitaTroca: false,
  marcaId: "",
  modeloId: "",
  anoMin: "",
  anoMax: "",
  kmMax: "",
  ordem: "recentes",
};
