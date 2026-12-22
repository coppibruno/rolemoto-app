import type {Liberacao} from "../types/liberacao";
import type {
  Organizador,
  PedidoOrganizador,
  OrganizadorPublico,
  PermissaoOrganizador,
  StatusOrganizador,
} from "../types/organizador";
import {PERMISSOES_ORGANIZADOR, STATUS_ORGANIZADOR} from "../types/organizador";

/** Regras puras do organizador (SPEC 080). */

export const ERRO_EMPRESA = "Informe o nome da empresa ou marca (2 a 60 caracteres)";
export const ERRO_INSTAGRAM = "Instagram inválido";
export const ERRO_JA_ORGANIZADOR = "Você já é organizador";
export const ERRO_SEM_PERMISSAO = "Seu perfil não tem permissão para isso";

const MAX_EMPRESA = 60;
const MAX_MOTIVO = 280;

type Validado<T> = {ok: true; valor: T} | {ok: false; erro: string};

export const ehPermissao = (valor: unknown): valor is PermissaoOrganizador =>
  typeof valor === "string" && (PERMISSOES_ORGANIZADOR as readonly string[]).includes(valor);

export const ehStatusOrganizador = (valor: unknown): valor is StatusOrganizador =>
  typeof valor === "string" && (STATUS_ORGANIZADOR as readonly string[]).includes(valor);

/** Sem repetição e na ordem canônica. */
export const normalizarPermissoes = (valor: unknown): PermissaoOrganizador[] => {
  if (!Array.isArray(valor)) return [];
  const pedidas = new Set(valor.filter(ehPermissao));
  return PERMISSOES_ORGANIZADOR.filter((p) => pedidas.has(p));
};

/**
 * Aceita `@marca`, `marca`, `instagram.com/marca` ou a URL completa.
 * Vazio vira `null`.
 */
export const normalizarInstagram = (valor: unknown): Validado<string | null> => {
  if (valor === undefined || valor === null) return {ok: true, valor: null};
  if (typeof valor !== "string") return {ok: false, erro: ERRO_INSTAGRAM};
  let limpo = valor.trim();
  if (!limpo) return {ok: true, valor: null};
  limpo = limpo
    .replace(/^https?:\/\//i, "")
    .replace(/^(www\.)?instagram\.com\//i, "")
    .replace(/^@/, "")
    .split(/[/?#]/)[0]
    .toLowerCase();
  if (!/^[a-z0-9._]{1,30}$/.test(limpo)) return {ok: false, erro: ERRO_INSTAGRAM};
  return {ok: true, valor: limpo};
};

export const validarEmpresa = (valor: unknown): Validado<string> => {
  const empresa = typeof valor === "string" ? valor.trim().replace(/\s+/g, " ") : "";
  if (empresa.length < 2 || empresa.length > MAX_EMPRESA) {
    return {ok: false, erro: ERRO_EMPRESA};
  }
  return {ok: true, valor: empresa};
};

/**
 * Corpo do pedido (cadastro ou perfil): empresa obrigatória, Instagram opcional.
 * `fotografo: true` (cliente antigo) vale como o chip `fotografo`.
 */
export const validarPedidoOrganizador = (
  body: unknown,
): Validado<PedidoOrganizador> => {
  const bruto = body && typeof body === "object" ? body as Record<string, unknown> : {};
  const empresa = validarEmpresa(bruto.empresa);
  if (!empresa.ok) return empresa;
  const instagram = normalizarInstagram(bruto.instagram);
  if (!instagram.ok) return instagram;
  return {
    ok: true,
    valor: {
      empresa: empresa.valor,
      instagram: instagram.valor,
      instagramPublico: bruto.instagramPublico !== false,
      permissoes: normalizarPermissoes([
        ...(Array.isArray(bruto.permissoes) ? bruto.permissoes : []),
        ...(bruto.fotografo === true ? ["fotografo"] : []),
      ]),
    },
  };
};

export type DecisaoAdmin = {
  status: StatusOrganizador;
  permissoes: PermissaoOrganizador[];
  empresa: string;
  instagram: string | null;
  motivo: string | null;
  /** Liga/desliga `verificadoLocalizacaoAoVivo`; ausente = não mexe. */
  aoVivo: boolean | null;
};

/** `PUT /admin/organizadores/:uid`. */
export const validarDecisaoAdmin = (body: unknown): Validado<DecisaoAdmin> => {
  const bruto = body && typeof body === "object" ? body as Record<string, unknown> : {};
  if (!ehStatusOrganizador(bruto.status)) return {ok: false, erro: "status inválido"};
  const empresa = validarEmpresa(bruto.empresa);
  if (!empresa.ok) return empresa;
  const instagram = normalizarInstagram(bruto.instagram);
  if (!instagram.ok) return instagram;
  if (bruto.aoVivo !== undefined && bruto.aoVivo !== null && typeof bruto.aoVivo !== "boolean") {
    return {ok: false, erro: "aoVivo inválido"};
  }
  const motivoBruto = typeof bruto.motivo === "string" ? bruto.motivo.trim() : "";
  if (motivoBruto.length > MAX_MOTIVO) {
    return {ok: false, erro: `motivo até ${MAX_MOTIVO} caracteres`};
  }
  const status = bruto.status;
  return {
    ok: true,
    valor: {
      status,
      // Só quem está aprovado cria algo; pendente/recusado não guarda permissão.
      permissoes: status === "aprovado" ? normalizarPermissoes(bruto.permissoes) : [],
      empresa: empresa.valor,
      instagram: instagram.valor,
      motivo: status === "recusado" && motivoBruto ? motivoBruto : null,
      aoVivo: typeof bruto.aoVivo === "boolean" ? bruto.aoVivo : null,
    },
  };
};

/** `organizador.plano` (SPEC 091 Q27): datas como ISO string. */
export const lerPlano = (valor: unknown): Liberacao | null => {
  if (!valor || typeof valor !== "object") return null;
  const bruto = valor as Record<string, unknown>;
  return {
    ativo: bruto.ativo === true,
    liberadoPor: typeof bruto.liberadoPor === "string" ? bruto.liberadoPor : "",
    liberadoEm: typeof bruto.liberadoEm === "string" ? bruto.liberadoEm : "",
    ...(typeof bruto.ate === "string" && bruto.ate ? {ate: bruto.ate} : {}),
  };
};

/** Lê `users.organizador` de um documento qualquer; formato estranho vira `null`. */
export const lerOrganizador = (
  valor: unknown,
  data: (v: unknown) => string | null,
): Organizador | null => {
  if (!valor || typeof valor !== "object") return null;
  const bruto = valor as Record<string, unknown>;
  if (!ehStatusOrganizador(bruto.status)) return null;
  const pedePermissoes = normalizarPermissoes([
    ...(Array.isArray(bruto.pedePermissoes) ? bruto.pedePermissoes : []),
    ...(bruto.pedeFotografo === true ? ["fotografo"] : []),
  ]);
  return {
    status: bruto.status,
    empresa: typeof bruto.empresa === "string" ? bruto.empresa : "",
    instagram: typeof bruto.instagram === "string" && bruto.instagram ? bruto.instagram : null,
    permissoes: normalizarPermissoes(bruto.permissoes),
    motivo: typeof bruto.motivo === "string" && bruto.motivo ? bruto.motivo : null,
    pedidoEm: data(bruto.pedidoEm),
    decididoEm: data(bruto.decididoEm),
    decididoPor: typeof bruto.decididoPor === "string" ? bruto.decididoPor : null,
    origemLider: bruto.origemLider === true,
    ...(pedePermissoes.length > 0 ? {pedePermissoes} : {}),
    // Quem preencheu antes de existir a caixa continua sem mostrar (Q25).
    instagramPublico: bruto.instagramPublico === true,
    ...(lerPlano(bruto.plano) ? {plano: lerPlano(bruto.plano)} : {}),
  };
};

type ComPapel = {
  admin?: boolean;
  organizador?: Organizador | null;
};

/** Admin pode tudo; organizador só o que foi liberado e enquanto aprovado. */
export const temPermissao = (
  usuario: ComPapel | null | undefined,
  permissao: PermissaoOrganizador,
): boolean => {
  if (!usuario) return false;
  if (usuario.admin === true) return true;
  const org = usuario.organizador;
  return Boolean(org && org.status === "aprovado" && org.permissoes.includes(permissao));
};

/** Organizador aprovado com a permissão `fotografo` (SPEC 087). */
export const ehFotografo = (usuario: ComPapel | null | undefined): boolean =>
  Boolean(
    usuario?.organizador &&
    usuario.organizador.status === "aprovado" &&
    usuario.organizador.permissoes.includes("fotografo"),
  );

export const organizadorPublico = (
  org: Organizador | null | undefined,
): OrganizadorPublico | null =>
  org && org.status === "aprovado" ?
    {
      empresa: org.empresa,
      instagram: org.instagramPublico === true ? org.instagram : null,
      fotografo: org.permissoes.includes("fotografo"),
      organizaEventos: org.permissoes.includes("criarEvento"),
      soFotografo: org.permissoes.length === 1 && org.permissoes[0] === "fotografo",
    } :
    null;

/**
 * Quem vira líder de motoclube ganha `criarEvento` (SPEC 080 Q18).
 * Devolve `null` quando nada muda.
 */
export const organizadorAoVirarLider = (
  atual: Organizador | null,
  nomeClube: string,
  agoraIso: string,
): Organizador | null => {
  if (atual && atual.status === "aprovado" && atual.permissoes.includes("criarEvento")) {
    return null;
  }
  const base: Organizador = atual && atual.status === "aprovado" ? atual : {
    status: "aprovado",
    empresa: atual?.empresa || nomeClube,
    instagram: atual?.instagram ?? null,
    permissoes: [],
    motivo: null,
    pedidoEm: atual?.pedidoEm ?? null,
    decididoEm: agoraIso,
    decididoPor: "lideranca",
    origemLider: true,
    instagramPublico: atual?.instagramPublico === true,
  };
  return {
    ...base,
    permissoes: normalizarPermissoes([...base.permissoes, "criarEvento"]),
    origemLider: true,
  };
};

/**
 * Quem deixa de ser líder perde o `criarEvento` que veio da liderança.
 * `undefined` = nada muda; `null` = apagar o papel (não sobrou permissão).
 */
export const organizadorAoDeixarLider = (
  atual: Organizador | null,
): Organizador | null | undefined => {
  if (!atual || !atual.origemLider) return undefined;
  const permissoes = atual.permissoes.filter((p) => p !== "criarEvento");
  if (permissoes.length === 0) return null;
  return {...atual, permissoes, origemLider: false};
};
