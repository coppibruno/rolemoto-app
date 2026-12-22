import type { Usuario } from "@/types/user";
import type { PermissaoOrganizador } from "@/types/organizador";

/** SPEC 080 — regras e textos do organizador no app. */

export const INSTAGRAM_ROLEMOTO = "rolemotobr";

/** SPEC 091 Q18 — WhatsApp do Rolê Moto, segundo canal de aprovação. */
export const WHATSAPP_ROLEMOTO = "5547996913897";

/** Prazo prometido na tela (SPEC 091 Q16). O compromisso é da equipe, sustentado pelo push aos admins. */
export const PRAZO_APROVACAO = "A equipe responde em até 1 hora";

/** Mensagem genérica, usada quando ainda não há pedido (ex.: ficou sem o dado). */
export const MENSAGEM_DIRECT_ORGANIZADOR =
  "Olá! Fiz meu pedido para publicar no Rolê Moto e gostaria da aprovação.";

/** Nome curto de cada permissão, para frases ("fotógrafo · Júlia Moto Fotos"). */
export const ROTULO_PEDIDO: Record<PermissaoOrganizador, string> = {
  fotografo: "fotógrafo",
  criarLocal: "local",
  criarServico: "serviço",
  criarEvento: "evento",
  criarMotoclube: "motoclube",
};

/**
 * "Olá! Fiz meu pedido para publicar no Rolê Moto (fotógrafo · Júlia Moto Fotos)
 * e gostaria da aprovação." Cita o que foi pedido e o nome.
 */
export const montarMensagemPedido = (
  empresa: string,
  permissoes: readonly PermissaoOrganizador[],
): string => {
  const quer = permissoes.map((p) => ROTULO_PEDIDO[p]).join(", ");
  const detalhe = [quer, empresa.trim()].filter(Boolean).join(" · ");
  return detalhe
    ? `Olá! Fiz meu pedido para publicar no Rolê Moto (${detalhe}) e gostaria da aprovação.`
    : MENSAGEM_DIRECT_ORGANIZADOR;
};

/** Abre a conversa com @rolemotobr (app do Instagram no celular, web no computador). */
export const URL_DIRECT_ROLEMOTO = `https://ig.me/m/${INSTAGRAM_ROLEMOTO}`;

/** O WhatsApp aceita texto pronto: não precisa copiar e colar. */
export const urlWhatsAppRolemoto = (mensagem: string): string =>
  `https://wa.me/${WHATSAPP_ROLEMOTO}?text=${encodeURIComponent(mensagem)}`;

/** Chip do pedido "Publicar no app" (SPEC 091 AP5). `rotuloNome` é o rótulo do campo de nome. */
export type ChipPedido = {
  permissao: PermissaoOrganizador;
  rotulo: string;
  icone: string;
  rotuloNome: string;
  placeholderNome: string;
};

export const CHIPS_PEDIDO: ChipPedido[] = [
  {
    permissao: "fotografo",
    rotulo: "Fotografar eventos",
    icone: "photo_camera",
    rotuloNome: "Nome artístico",
    placeholderNome: "Ex: Júlia Moto Fotos",
  },
  {
    permissao: "criarLocal",
    rotulo: "Divulgar um local (café, posto, restaurante, pousada, padaria)",
    icone: "storefront",
    rotuloNome: "Nome do negócio",
    placeholderNome: "Ex: Café da Serra",
  },
  {
    permissao: "criarServico",
    rotulo: "Divulgar um serviço (oficina, loja, hotel, concessionária)",
    icone: "build",
    rotuloNome: "Nome do negócio",
    placeholderNome: "Ex: Oficina do Zé",
  },
  {
    permissao: "criarEvento",
    rotulo: "Organizar eventos",
    icone: "event",
    rotuloNome: "Nome do evento ou marca",
    placeholderNome: "Ex: Moto Fest Blumenau",
  },
  {
    permissao: "criarMotoclube",
    rotulo: "Criar um motoclube",
    icone: "groups",
    rotuloNome: "Nome do clube",
    placeholderNome: "Ex: Riders Bnu",
  },
];

/**
 * Rótulo e placeholder do campo de nome conforme os chips marcados: só
 * fotógrafo pede "Nome artístico"; com mais de um chip, o texto geral.
 */
export const campoNomeDosChips = (
  marcados: readonly PermissaoOrganizador[],
): { rotulo: string; placeholder: string } => {
  const chips = CHIPS_PEDIDO.filter((c) => marcados.includes(c.permissao));
  if (chips.length === 1) {
    return { rotulo: chips[0].rotuloNome, placeholder: chips[0].placeholderNome };
  }
  return { rotulo: "Nome (artístico, do negócio, do evento ou do clube)", placeholder: "Ex: Café da Serra" };
};

export const ROTULO_PERMISSAO: Record<PermissaoOrganizador, string> = {
  criarLocal: "Criar local",
  criarServico: "Criar serviço",
  criarEvento: "Criar evento",
  criarMotoclube: "Criar motoclube",
  fotografo: "Fotógrafo",
};

/** Onde cada permissão liberada abre (SPEC 091 AP4). */
export const DESTINO_PERMISSAO: Record<PermissaoOrganizador, string> = {
  fotografo: "/fotos/publicar",
  criarLocal: "/explorar?aba=locais",
  criarServico: "/explorar?aba=servicos",
  criarEvento: "/criar-evento",
  criarMotoclube: "/motoclubes/novo",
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
export const copiarMensagemDirect = async (
  mensagem: string = MENSAGEM_DIRECT_ORGANIZADOR,
): Promise<boolean> => {
  try {
    await navigator.clipboard.writeText(mensagem);
    return true;
  } catch {
    return false;
  }
};

/** Permissões que ainda faltam e que a pessoa ainda não pediu (chips de "Quero publicar também…"). */
export const permissoesQueFaltam = (
  org: { permissoes: PermissaoOrganizador[]; pedePermissoes?: PermissaoOrganizador[] } | null | undefined,
): PermissaoOrganizador[] =>
  PERMISSOES_ORGANIZADOR.filter(
    (p) => !org?.permissoes.includes(p) && !org?.pedePermissoes?.includes(p),
  );
