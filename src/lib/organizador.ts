import type { Usuario } from "@/types/user";
import type { PermissaoOrganizador } from "@/types/organizador";

/** SPEC 080 — regras e textos do organizador no app. */

export const INSTAGRAM_ROLEMOTO = "rolemotobr";

/** Texto fixo do Direct. O Instagram não aceita texto pronto: o app copia e o usuário cola. */
export const MENSAGEM_DIRECT_ORGANIZADOR =
  "Olá! Criei uma conta como organizador no rolê moto e gostaria de aprovação para colocar meus eventos ou divulgar minha marca.";

/** Abre a conversa com @rolemotobr (app do Instagram no celular, web no computador). */
export const URL_DIRECT_ROLEMOTO = `https://ig.me/m/${INSTAGRAM_ROLEMOTO}`;

export const ROTULO_PERMISSAO: Record<PermissaoOrganizador, string> = {
  criarLocal: "Criar local",
  criarServico: "Criar serviço",
  criarEvento: "Criar evento",
  criarMotoclube: "Criar motoclube",
  fotografo: "Fotógrafo",
};

export const PERMISSOES_ORGANIZADOR: PermissaoOrganizador[] = [
  "criarLocal",
  "criarServico",
  "criarEvento",
  "criarMotoclube",
  "fotografo",
];

type ComPapel = Pick<Usuario, "admin" | "organizador"> | null | undefined;

/** Admin pode tudo; organizador só o que foi liberado, e enquanto aprovado. */
export const temPermissao = (usuario: ComPapel, permissao: PermissaoOrganizador): boolean => {
  if (!usuario) return false;
  if (usuario.admin === true) return true;
  const org = usuario.organizador;
  return Boolean(org && org.status === "aprovado" && org.permissoes.includes(permissao));
};

/** SPEC 087 — organizador aprovado com a permissão de fotógrafo. */
export const ehFotografo = (usuario: ComPapel): boolean =>
  temPermissao({ admin: false, organizador: usuario?.organizador }, "fotografo");

export const ehOrganizadorAprovado = (usuario: ComPapel): boolean =>
  usuario?.organizador?.status === "aprovado";

/** Copia o texto (quando dá) e devolve se copiou. Quem chama abre o link. */
export const copiarMensagemDirect = async (): Promise<boolean> => {
  try {
    await navigator.clipboard.writeText(MENSAGEM_DIRECT_ORGANIZADOR);
    return true;
  } catch {
    return false;
  }
};
