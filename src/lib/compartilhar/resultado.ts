import type { ResultadoCompartilhar } from "@/lib/compartilhar";

/** SPEC 094 CP1 (3): um aviso único (toast) para sucesso e erro, com os mesmos textos em todo lugar. */
export const AVISO = {
  linkCopiado: "Link copiado",
  linkCopiadoStory: "Link copiado — no story, use o adesivo “Link” e cole",
  erroCopiar: "Não foi possível copiar o link",
  salvo: "Imagem salva na galeria",
  salvoComLink: "Imagem salva e link copiado",
  desatualizado: "Atualize o app na loja para compartilhar",
  erro: "Não foi possível compartilhar",
  erroImagem: "Não foi possível preparar a imagem",
} as const;

export const mensagemDoResultado = (
  resultado: ResultadoCompartilhar,
  opcoes: { linkCopiado?: boolean } = {},
): string | null => {
  switch (resultado) {
    case "erro":
      return AVISO.erro;
    case "desatualizado":
      return AVISO.desatualizado;
    case "salvo":
      return opcoes.linkCopiado ? AVISO.salvoComLink : AVISO.salvo;
    case "copiado":
      return AVISO.linkCopiado;
    case "compartilhado":
      return opcoes.linkCopiado ? AVISO.linkCopiadoStory : null;
    default:
      return null;
  }
};

/**
 * SPEC 094 CP1 (5): o envio conta uma vez, quando conclui (compartilhado ou salvo).
 * Copiar link, cancelar e erro não contam.
 */
export const contaCompartilhamento = (resultado: ResultadoCompartilhar): boolean =>
  resultado === "compartilhado" || resultado === "salvo";

/** O menu se fecha quando o envio concluiu; cancelar e erro mantêm aberto para tentar de novo. */
export const fechaDepoisDe = (resultado: ResultadoCompartilhar): boolean =>
  resultado === "compartilhado" || resultado === "salvo" || resultado === "copiado";
