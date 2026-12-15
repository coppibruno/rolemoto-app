/**
 * SPEC 084 §2 — árvore fixa de categorias (espelhada em `src/types/marketplace.ts`).
 * Só um deploy muda a lista.
 */

export type Subcategoria = {id: string; nome: string};
export type Categoria = {
  id: string;
  nome: string;
  icone: string;
  subcategorias: Subcategoria[];
  /** Tamanhos aceitos; vazio = a categoria não tem tamanho. */
  tamanhos: string[];
};

const sub = (nomes: string[]): Subcategoria[] =>
  nomes.map((nome) => ({
    id: nome
      .normalize("NFD")
      .replace(/\p{M}/gu, "")
      .toLowerCase()
      .replace(/[^a-z0-9]+/g, "_")
      .replace(/^_|_$/g, ""),
    nome,
  }));

const LETRAS = ["PP", "P", "M", "G", "GG", "XL", "XXL", "XXXL"];
const NUMEROS_CAPACETE = ["54", "55", "56", "57", "58", "59", "60", "61", "62", "63", "64"];
const NUMEROS_ROUPA = Array.from({length: 13}, (_, i) => String(34 + i));

export const CATEGORIAS: Categoria[] = [
  {
    id: "motos",
    nome: "Motos",
    icone: "two_wheeler",
    subcategorias: sub([
      "Street/Naked", "Trail/Big Trail", "Custom", "Esportiva", "Touring", "Scooter",
      "Motoneta/Cub", "Off-road/Cross", "Elétrica", "Quadriciclo",
    ]),
    tamanhos: [],
  },
  {
    id: "capacetes",
    nome: "Capacetes",
    icone: "sports_motorsports",
    subcategorias: sub(["Fechado", "Articulado", "Aberto/Jet", "Off-road", "Viseiras e peças"]),
    tamanhos: [...NUMEROS_CAPACETE, ...LETRAS.slice(0, 7)],
  },
  {
    id: "vestuario",
    nome: "Vestuário",
    icone: "checkroom",
    subcategorias: sub([
      "Jaqueta", "Calça", "Macacão", "Luva", "Bota", "Capa de chuva", "Segunda pele", "Colete",
    ]),
    tamanhos: [...LETRAS, ...NUMEROS_ROUPA],
  },
  {
    id: "protecao",
    nome: "Proteção",
    icone: "shield",
    subcategorias: sub(["Joelheira", "Cotoveleira", "Protetor de coluna", "Airbag"]),
    tamanhos: [...LETRAS, "Único"],
  },
  {
    id: "bagagem",
    nome: "Bagagem",
    icone: "luggage",
    subcategorias: sub([
      "Bauleto/Top case", "Baú lateral", "Alforje", "Mala de tanque", "Bolsa de garupa",
    ]),
    tamanhos: [],
  },
  {
    id: "eletronicos",
    nome: "Eletrônicos",
    icone: "headset_mic",
    subcategorias: sub([
      "Intercomunicador", "GPS", "Suporte de celular", "Câmera", "Carregador USB",
    ]),
    tamanhos: [],
  },
  {
    id: "pecas",
    nome: "Peças e acessórios",
    icone: "build",
    subcategorias: sub([
      "Escapamento", "Pneus", "Rodas", "Protetor de motor/carenagem", "Retrovisor", "Iluminação",
      "Manopla", "Banco", "Para-brisa", "Slider", "Outros",
    ]),
    tamanhos: [],
  },
  {
    id: "manutencao",
    nome: "Manutenção",
    icone: "oil_barrel",
    subcategorias: sub(["Óleo", "Kit relação", "Pastilha", "Bateria", "Ferramentas"]),
    tamanhos: [],
  },
  {
    id: "outros",
    nome: "Outros",
    icone: "category",
    subcategorias: sub(["Adesivos", "Colecionáveis", "Trava/Antifurto"]),
    tamanhos: [],
  },
];

export const categoriaPorId = (id: string): Categoria | undefined =>
  CATEGORIAS.find((c) => c.id === id);

export const temTamanho = (categoriaId: string): boolean =>
  (categoriaPorId(categoriaId)?.tamanhos.length ?? 0) > 0;

/** Marcas no topo do seletor de Motos (ordem fixa). O resto vem em ordem alfabética. */
export const MARCAS_TOPO = [
  "Honda", "Yamaha", "Royal Enfield", "Kawasaki", "BMW", "Triumph", "Suzuki", "Ducati",
  "Harley-Davidson", "KTM", "Bajaj", "Shineray", "Haojue", "Mottu", "Avelloz", "Voge", "CFMoto",
];

/** Termo de anúncio e prompt da IA. */
export const PROIBIDOS = [
  "arma ou munição",
  "droga",
  "peça sem procedência ou com chassi/motor raspado ou adulterado",
  "moto ou peça de origem duvidosa",
  "réplica ou falsificação de marca",
  "documento avulso (CRLV, placa)",
  "serviço",
  "imóvel",
  "animal",
  "item sem relação com moto",
];
