import type { CategoriaServico } from "@/types/local";

/** SPEC 075 — categorias de serviço, na ordem do filtro e do cadastro. */
export const CATEGORIAS_SERVICO: CategoriaServico[] = [
  "oficina_mecanica",
  "loja_pecas",
  "pneus",
  "lava_rapido",
  "guincho_socorro",
  "vestuario_capacete",
  "eletrica_injecao",
  "estetica",
  "hotel",
  "concessionaria",
];

export const LABELS_CATEGORIA_SERVICO: Record<CategoriaServico, string> = {
  oficina_mecanica: "Oficina mecânica",
  loja_pecas: "Peças",
  pneus: "Pneus",
  lava_rapido: "Lava-rápido",
  guincho_socorro: "Guincho e socorro",
  vestuario_capacete: "Vestuário e capacete",
  eletrica_injecao: "Elétrica e injeção",
  estetica: "Estética",
  hotel: "Hotel",
  concessionaria: "Concessionária",
};

export const ICONES_CATEGORIA_SERVICO: Record<CategoriaServico, string> = {
  oficina_mecanica: "build",
  loja_pecas: "settings",
  pneus: "tire_repair",
  lava_rapido: "local_car_wash",
  guincho_socorro: "car_crash",
  vestuario_capacete: "sports_motorsports",
  eletrica_injecao: "electric_bolt",
  estetica: "auto_awesome",
  hotel: "hotel",
  concessionaria: "storefront",
};

export const OPCOES_CATEGORIA_SERVICO = CATEGORIAS_SERVICO.map((valor) => ({
  valor,
  label: LABELS_CATEGORIA_SERVICO[valor],
  icone: ICONES_CATEGORIA_SERVICO[valor],
}));

export const isCategoriaServico = (valor: unknown): valor is CategoriaServico =>
  typeof valor === "string" && (CATEGORIAS_SERVICO as string[]).includes(valor);
