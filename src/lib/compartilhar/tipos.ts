import type { ArteStory } from "./arte-story";

/** SPEC 094 — tudo que compartilha (rolê, evento, local, serviço, motoclube, anúncio, feed, telemetria, desbravado). */
export type TipoCompartilhar =
  | "role"
  | "evento"
  | "local"
  | "servico"
  | "motoclube"
  | "anuncio"
  | "atividade"
  | "telemetria"
  | "desbravado";

/** Rótulo do tipo, usado no aria-label ("Compartilhar rolê") e no título da folha. */
export const ROTULO_TIPO: Record<TipoCompartilhar, string> = {
  role: "rolê",
  evento: "evento",
  local: "local",
  servico: "serviço",
  motoclube: "motoclube",
  anuncio: "anúncio",
  atividade: "publicação",
  telemetria: "rolê gravado",
  desbravado: "mapa",
};

/**
 * `story`: a imagem é a arte do conteúdo (ação "Imagem para story").
 * `conteudo`: a imagem já é o conteúdo (telemetria e desbravado, SPEC 094 CP7): a folha mostra a
 * prévia, Enviar manda a imagem e "Salvar no celular" substitui "Imagem para story".
 */
export type ModoImagem = "story" | "conteudo";

export type ParamsCompartilhar = {
  tipo: TipoCompartilhar;
  id: string;
  titulo: string;
  /** Texto padrão (SPEC 094 CP3), já com o link. */
  texto: string;
  url: string;
  /** Arte de story com capa. Sem capa (ou sem arte) a ação "Imagem para story" não aparece. */
  arte?: ArteStory | null;
  /** Gerador próprio da imagem (telemetria, desbravado). Tem precedência sobre `arte`. */
  gerarImagem?: (() => Promise<Blob>) | null;
  nomeArquivo?: string;
  modoImagem?: ModoImagem;
  /** Evento a contar em "compartilhou" (SPEC 091 AP13). */
  eventoId?: string;
  /** Muda quando a imagem precisa ser gerada de novo (ex.: dados carregaram). */
  chaveImagem?: string;
};

/** Há imagem para a ação "Imagem para story" / prévia? */
export const temImagem = (p: ParamsCompartilhar | null | undefined): boolean => {
  if (!p) return false;
  if (p.gerarImagem) return true;
  return Boolean(p.arte && p.arte.capaUrl && p.arte.capaUrl.trim());
};
