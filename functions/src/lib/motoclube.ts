import {haversineKm} from "./geo";
import {normalizarBusca} from "./busca-piloto";
import type {
  ConviteMotoclube,
  MembroMotoclube,
  Motoclube,
  MotoclubeCard,
  MotoclubeUsuario,
  PapelMotoclube,
  StatusConviteMotoclube,
} from "../types/motoclube";

/**
 * SPEC 078 (MC1) — regras puras do motoclube. Sem rede: a rota lê o banco,
 * chama estas funções e grava pelo repositório.
 */

export const LIMITE_NOME = 60;
export const LIMITE_SIGLA = 10;
export const LIMITE_CARGO = 30;
export const LIMITE_DESCRICAO = 500;
export const LIMITE_INSTAGRAM = 30;
export const VALIDADE_CONVITE_MS = 30 * 24 * 60 * 60 * 1000;
export const AMOSTRA_MEMBROS = 8;
export const PAGINA_MEMBROS = 30;
export const PAGINA_CLUBES = 30;
export const PAGINA_FOTOS = 24;

export const UFS = [
  "AC", "AL", "AP", "AM", "BA", "CE", "DF", "ES", "GO", "MA", "MT", "MS",
  "MG", "PA", "PB", "PR", "PE", "PI", "RJ", "RN", "RS", "RO", "RR", "SC",
  "SP", "SE", "TO",
] as const;

export const ERRO_CLUBE_AUSENTE = "Clube não encontrado";
export const ERRO_SO_LIDER = "Só o líder do clube pode fazer isso";
export const ERRO_SO_DIRETORIA = "Só o líder ou os admins do clube podem fazer isso";
export const ERRO_LIDER_SAIR = "Transfira a liderança antes de sair";
export const ERRO_CONVITE_AUSENTE = "Convite não encontrado";
export const ERRO_CONVITE_PENDENTE = "Essa pessoa já tem um convite pendente do clube";
export const ERRO_CONVITE_EXPIRADO = "Esse convite expirou";
export const ERRO_CONVITE_DECIDIDO = "Esse convite já foi respondido";
export const ERRO_CONVIDAR_SI = "Você já é o líder do clube";
export const ERRO_JA_TEM_CLUBE = "Você já é membro de um motoclube";
export const ERRO_NAO_MEMBRO = "Só membros do clube podem fazer isso";

export const erroJaMembro = (nome: string): string => `Já é membro de ${nome}`;

export type Falha = {ok: false; status: 400 | 403 | 404 | 409; erro: string};

const falha = (status: Falha["status"], erro: string): Falha => ({ok: false, status, erro});

/* ----------------------------------------------------------------------------
 * Slug
 * ------------------------------------------------------------------------- */

/** "Abutres Moto Clube" → "abutres-moto-clube". Sem acento, só [a-z0-9-]. */
export const gerarSlug = (base: string): string => {
  const semAcento = base.normalize("NFD").replace(/[̀-ͯ]/g, "");
  return semAcento
    .toLowerCase()
    .replace(/[^a-z0-9]+/g, "-")
    .replace(/^-+|-+$/g, "")
    .slice(0, 40)
    .replace(/-+$/g, "");
};

/** Base do slug: a sigla quando dá um slug útil (≥ 2 letras), senão o nome. */
export const baseSlug = (sigla: string, nome: string): string => {
  const daSigla = gerarSlug(sigla);
  if (daSigla.length >= 2) {
    return daSigla.endsWith("mc") ? daSigla : `${daSigla}-mc`;
  }
  const doNome = gerarSlug(nome) || "motoclube";
  // `/motoclubes/novo` é o formulário: um clube com esse slug ficaria inalcançável.
  return doNome === "novo" ? "novo-mc" : doNome;
};

/** Primeiro slug livre: `base`, `base-2`, `base-3`... */
export const slugLivre = (base: string, ocupados: Iterable<string>): string => {
  const usados = new Set(ocupados);
  if (!usados.has(base)) {
    return base;
  }
  for (let n = 2; n < 1000; n += 1) {
    const candidato = `${base}-${n}`;
    if (!usados.has(candidato)) {
      return candidato;
    }
  }
  return `${base}-${Date.now()}`;
};

export const slugValido = (slug: unknown): slug is string =>
  typeof slug === "string" && /^[a-z0-9]+(-[a-z0-9]+)*$/.test(slug) && slug.length <= 40;

/* ----------------------------------------------------------------------------
 * Validações de campo
 * ------------------------------------------------------------------------- */

const texto = (valor: unknown): string =>
  typeof valor === "string" ? valor.trim().replace(/\s+/g, " ") : "";

export const validarNome = (valor: unknown): string | Falha => {
  const nome = texto(valor);
  if (nome.length < 3) return falha(400, "nome precisa de pelo menos 3 caracteres");
  if (nome.length > LIMITE_NOME) return falha(400, `nome até ${LIMITE_NOME} caracteres`);
  return nome;
};

/** Sigla: 2 a 10 caracteres, letras/números/ponto/hífen, maiúsculas. */
export const validarSigla = (valor: unknown): string | Falha => {
  const sigla = texto(valor).toUpperCase();
  if (sigla.length < 2) return falha(400, "sigla precisa de pelo menos 2 caracteres");
  if (sigla.length > LIMITE_SIGLA) return falha(400, `sigla até ${LIMITE_SIGLA} caracteres`);
  if (!/^[A-Z0-9À-Ü.\- ]+$/.test(sigla)) return falha(400, "sigla com caracteres inválidos");
  return sigla;
};

/** Cargo é opcional: vazio vira `null`. */
export const validarCargo = (valor: unknown): string | null | Falha => {
  if (valor === null || valor === undefined) return null;
  if (typeof valor !== "string") return falha(400, "cargo inválido");
  const cargo = texto(valor);
  if (!cargo) return null;
  if (cargo.length > LIMITE_CARGO) return falha(400, `cargo até ${LIMITE_CARGO} caracteres`);
  return cargo;
};

export const validarDescricao = (valor: unknown): string | Falha => {
  if (valor === null || valor === undefined) return "";
  if (typeof valor !== "string") return falha(400, "descrição inválida");
  const descricao = valor.trim();
  if (descricao.length > LIMITE_DESCRICAO) {
    return falha(400, `descrição até ${LIMITE_DESCRICAO} caracteres`);
  }
  return descricao;
};

/**
 * Instagram: guarda só o @, sem a arroba. Aceita "@abutres",
 * "abutres" e "https://instagram.com/abutres/".
 */
export const normalizarInstagram = (valor: unknown): string | null | Falha => {
  if (valor === null || valor === undefined) return null;
  if (typeof valor !== "string") return falha(400, "instagram inválido");
  let bruto = valor.trim();
  if (!bruto) return null;
  const url = bruto.match(/instagram\.com\/([^/?#]+)/i);
  if (url) bruto = url[1];
  bruto = bruto.replace(/^@+/, "");
  if (!/^[A-Za-z0-9._]{1,30}$/.test(bruto)) return falha(400, "instagram inválido");
  return bruto.toLowerCase();
};

export const validarUf = (valor: unknown): string | Falha => {
  const uf = texto(valor).toUpperCase();
  return (UFS as readonly string[]).includes(uf) ? uf : falha(400, "uf inválida");
};

export const validarAnoFundacao = (valor: unknown, agora: Date): number | null | Falha => {
  if (valor === null || valor === undefined || valor === "") return null;
  const ano = Number(valor);
  if (!Number.isInteger(ano) || ano < 1900 || ano > agora.getFullYear()) {
    return falha(400, "ano de fundação inválido");
  }
  return ano;
};

export const validarUrlImagem = (
  valor: unknown,
  campo: string,
  obrigatorio: boolean,
): string | null | Falha => {
  if (valor === null || valor === undefined || valor === "") {
    return obrigatorio ? falha(400, `${campo} é obrigatório`) : null;
  }
  if (typeof valor !== "string" || !/^https?:\/\//.test(valor.trim())) {
    return falha(400, `${campo} inválido`);
  }
  return valor.trim();
};

const coordenada = (valor: unknown, limite: number): number | null => {
  if (valor === null || valor === undefined || valor === "") return null;
  const n = Number(valor);
  return Number.isFinite(n) && Math.abs(n) <= limite ? n : null;
};

export const ehFalha = (valor: unknown): valor is Falha =>
  typeof valor === "object" && valor !== null && (valor as Falha).ok === false;

export type CadastroValidado = {
  nome: string;
  sigla: string;
  brasaoUrl: string;
  capaUrl: string | null;
  cidade: string;
  uf: string;
  sedeLat: number | null;
  sedeLng: number | null;
  anoFundacao: number | null;
  descricao: string;
  instagram: string | null;
  liderId: string;
};

/** `POST /admin/motoclubes`. */
export const validarCadastro = (
  body: Record<string, unknown>,
  agora: Date,
  opcoes: {brasaoOpcional?: boolean} = {},
): {ok: true; dados: CadastroValidado} | Falha => {
  const nome = validarNome(body.nome);
  if (ehFalha(nome)) return nome;
  const sigla = validarSigla(body.sigla);
  if (ehFalha(sigla)) return sigla;
  const brasaoUrl = validarUrlImagem(body.brasaoUrl, "brasão", !opcoes.brasaoOpcional);
  if (ehFalha(brasaoUrl)) return brasaoUrl;
  const capaUrl = validarUrlImagem(body.capaUrl, "capa", false);
  if (ehFalha(capaUrl)) return capaUrl;
  const cidade = texto(body.cidade);
  if (cidade.length < 2) return falha(400, "cidade é obrigatória");
  const uf = validarUf(body.uf);
  if (ehFalha(uf)) return uf;
  const anoFundacao = validarAnoFundacao(body.anoFundacao, agora);
  if (ehFalha(anoFundacao)) return anoFundacao;
  const descricao = validarDescricao(body.descricao);
  if (ehFalha(descricao)) return descricao;
  const instagram = normalizarInstagram(body.instagram);
  if (ehFalha(instagram)) return instagram;
  const liderId = texto(body.liderId);
  if (!liderId || liderId.includes("/")) return falha(400, "líder é obrigatório");
  return {
    ok: true,
    dados: {
      nome,
      sigla,
      brasaoUrl: (brasaoUrl as string | null) ?? "",
      capaUrl,
      cidade,
      uf,
      sedeLat: coordenada(body.sedeLat, 90),
      sedeLng: coordenada(body.sedeLng, 180),
      anoFundacao,
      descricao,
      instagram,
      liderId,
    },
  };
};

/** Campos que o líder pode mudar. Ausente no body = não muda. */
const CAMPOS_LIDER = ["brasaoUrl", "capaUrl", "descricao", "instagram"] as const;
const CAMPOS_ADMIN = [
  ...CAMPOS_LIDER,
  "nome",
  "sigla",
  "cidade",
  "uf",
  "sedeLat",
  "sedeLng",
  "anoFundacao",
  "slug",
] as const;

/** Monta o patch de edição validado. `admin` libera nome, sigla, sede e slug. */
export const validarEdicao = (
  body: Record<string, unknown>,
  admin: boolean,
  agora: Date,
): {ok: true; patch: Record<string, unknown>} | Falha => {
  const permitidos: readonly string[] = admin ? CAMPOS_ADMIN : CAMPOS_LIDER;
  const patch: Record<string, unknown> = {};
  for (const campo of Object.keys(body)) {
    if (!permitidos.includes(campo)) continue;
    const valor = body[campo];
    let r: unknown;
    switch (campo) {
    case "brasaoUrl": r = validarUrlImagem(valor, "brasão", true); break;
    case "capaUrl": r = validarUrlImagem(valor, "capa", false); break;
    case "descricao": r = validarDescricao(valor); break;
    case "instagram": r = normalizarInstagram(valor); break;
    case "nome": r = validarNome(valor); break;
    case "sigla": r = validarSigla(valor); break;
    case "cidade": {
      const c = texto(valor);
      r = c.length >= 2 ? c : falha(400, "cidade é obrigatória");
      break;
    }
    case "uf": r = validarUf(valor); break;
    case "sedeLat": r = coordenada(valor, 90); break;
    case "sedeLng": r = coordenada(valor, 180); break;
    case "anoFundacao": r = validarAnoFundacao(valor, agora); break;
    case "slug": r = slugValido(valor) ? valor : falha(400, "slug inválido"); break;
    default: continue;
    }
    if (ehFalha(r)) return r;
    patch[campo] = r;
  }
  return {ok: true, patch};
};

/* ----------------------------------------------------------------------------
 * Convite
 * ------------------------------------------------------------------------- */

/** `expirado` é calculado na leitura: pendente com `expiraEm` no passado. */
export const statusEfetivo = (
  convite: Pick<ConviteMotoclube, "status" | "expiraEm">,
  agora: Date,
): StatusConviteMotoclube => {
  if (convite.status !== "pendente") return convite.status;
  const expira = Date.parse(convite.expiraEm);
  return Number.isFinite(expira) && expira <= agora.getTime() ? "expirado" : "pendente";
};

export const expiraEmDe = (agora: Date): string =>
  new Date(agora.getTime() + VALIDADE_CONVITE_MS).toISOString();

export type EntradaConvite = {
  clube: Pick<Motoclube, "status" | "liderId">;
  liderUid: string;
  convidadoUid: string;
  /** `null` quando o perfil não existe. */
  convidadoExiste: boolean;
  /** SPEC 086 — papel de quem convida; ausente = só o líder convida. */
  papelConvidante?: PapelMotoclube | null;
  /** Nome do clube do convidado que impede o convite (Motoclube, ou este mesmo clube). */
  clubeDoConvidado: string | null;
  bloqueado: boolean;
  convitesDoClubeParaEle: readonly Pick<ConviteMotoclube, "status" | "expiraEm">[];
  agora: Date;
};

/** `POST /motoclubes/:slug/convites` (§4.1). */
export const validarConvite = (entrada: EntradaConvite): {ok: true} | Falha => {
  if (entrada.clube.status !== "ativo") return falha(404, ERRO_CLUBE_AUSENTE);
  if (entrada.papelConvidante !== undefined) {
    if (!podeGerirMembros(entrada.papelConvidante)) return falha(403, ERRO_SO_DIRETORIA);
  } else if (entrada.clube.liderId !== entrada.liderUid) {
    return falha(403, ERRO_SO_LIDER);
  }
  if (!entrada.convidadoUid) return falha(400, "usuarioId é obrigatório");
  if (entrada.convidadoUid === entrada.liderUid) return falha(400, ERRO_CONVIDAR_SI);
  if (!entrada.convidadoExiste || entrada.bloqueado) {
    return falha(404, "Perfil não encontrado");
  }
  if (entrada.clubeDoConvidado) return falha(409, erroJaMembro(entrada.clubeDoConvidado));
  const pendente = entrada.convitesDoClubeParaEle.some(
    (c) => statusEfetivo(c, entrada.agora) === "pendente",
  );
  if (pendente) return falha(409, ERRO_CONVITE_PENDENTE);
  return {ok: true};
};

export type AcaoConvite = "aceitar" | "recusar" | "cancelar";

/**
 * Transição do convite. Aceitar e recusar: só o convidado. Cancelar: o líder.
 * Só sai de `pendente` não expirado.
 */
export const transicaoConvite = (
  convite: Pick<ConviteMotoclube, "status" | "expiraEm" | "convidadoId">,
  uid: string,
  acao: unknown,
  agora: Date,
  liderUid: string | null,
): {ok: true; status: StatusConviteMotoclube} | Falha => {
  if (acao !== "aceitar" && acao !== "recusar" && acao !== "cancelar") {
    return falha(400, "acao inválida");
  }
  if (acao === "cancelar") {
    if (uid !== liderUid) return falha(403, ERRO_SO_LIDER);
  } else if (uid !== convite.convidadoId) {
    return falha(404, ERRO_CONVITE_AUSENTE);
  }
  const efetivo = statusEfetivo(convite, agora);
  if (efetivo === "expirado") return falha(409, ERRO_CONVITE_EXPIRADO);
  if (efetivo !== "pendente") return falha(409, ERRO_CONVITE_DECIDIDO);
  const destino: Record<AcaoConvite, StatusConviteMotoclube> = {
    aceitar: "aceito",
    recusar: "recusado",
    cancelar: "cancelado",
  };
  return {ok: true, status: destino[acao]};
};

/* ----------------------------------------------------------------------------
 * Membros e liderança
 * ------------------------------------------------------------------------- */

/** Ordem da lista: líder, quem tem cargo, depois `entrouEm` asc. */
export const ordenarMembros = <T extends Pick<MembroMotoclube, "papel" | "cargo" | "entrouEm">>(
  membros: readonly T[],
): T[] =>
    [...membros].sort((a, b) => {
      if (a.papel !== b.papel) {
        const peso = {lider: 0, admin: 1, membro: 2} as const;
        return peso[a.papel] - peso[b.papel];
      }
      const ca = a.cargo ? 0 : 1;
      const cb = b.cargo ? 0 : 1;
      if (ca !== cb) return ca - cb;
      return a.entrouEm.localeCompare(b.entrouEm);
    });

export type DecisaoSaida =
  | {ok: true; tipo: "sair" | "remover" | "arquivar"}
  | Falha;

/**
 * `DELETE /motoclubes/:slug/membros/:uid` (§4.2).
 * - o próprio membro comum: sai;
 * - o líder sozinho: arquiva o clube;
 * - o líder com outros membros: 409;
 * - o líder removendo outro: remove.
 */
export const decidirSaida = (
  ator: {uid: string; papel: PapelMotoclube | null},
  alvo: {uid: string; papel: PapelMotoclube} | null,
  totalMembros: number,
): DecisaoSaida => {
  if (!alvo) return falha(404, "Membro não encontrado");
  if (ator.uid === alvo.uid) {
    if (alvo.papel === "lider") {
      return totalMembros <= 1 ? {ok: true, tipo: "arquivar"} : falha(409, ERRO_LIDER_SAIR);
    }
    return {ok: true, tipo: "sair"};
  }
  if (!podeRemover(ator.papel, alvo.papel)) return falha(403, ERRO_SO_LIDER);
  return {ok: true, tipo: "remover"};
};

/** Transferir: só o líder, para outro membro ativo. */
export const validarTransferencia = (
  ator: {uid: string; papel: PapelMotoclube | null},
  alvo: {uid: string; papel: PapelMotoclube} | null,
): {ok: true} | Falha => {
  if (ator.papel !== "lider") return falha(403, ERRO_SO_LIDER);
  if (!alvo) return falha(404, "Membro não encontrado");
  if (alvo.uid === ator.uid) return falha(400, "Você já é o líder");
  return {ok: true};
};

/** Resumo gravado em `users.motoclube`. */
export const resumoUsuario = (
  clube: Pick<Motoclube, "id" | "slug" | "nome" | "sigla" | "brasaoUrl">,
  papel: PapelMotoclube,
  cargo: string | null,
): MotoclubeUsuario => ({
  id: clube.id,
  slug: clube.slug,
  nome: clube.nome,
  sigla: clube.sigla,
  brasaoUrl: clube.brasaoUrl,
  papel,
  cargo,
});

/** Texto do selo: cargo, ou "Líder", "Admin" ou "Membro". */
export const rotuloPapel = (papel: PapelMotoclube, cargo: string | null): string =>
  cargo || (papel === "lider" ? "Líder" : papel === "admin" ? "Admin" : "Membro");

/* ----------------------------------------------------------------------------
 * SPEC 086 — tipo (Motoclube × Grupo), diretoria e solicitação
 * ------------------------------------------------------------------------- */

export const LIMITE_GRUPOS_LIDER = 3;
export const LIMITE_MENSAGEM_SOLICITACAO = 200;
export const VALIDADE_SOLICITACAO_MS = 30 * 24 * 60 * 60 * 1000;
export const CARENCIA_RECUSA_MS = 7 * 24 * 60 * 60 * 1000;

export const ERRO_SO_GRUPO = "Só dá para solicitar entrada em Grupos";
export const ERRO_JA_MEMBRO_CLUBE = "Você já é membro deste clube";
export const ERRO_LIMITE_GRUPOS = `Você pode liderar até ${LIMITE_GRUPOS_LIDER} grupos`;
export const ERRO_SOLICITACAO_PENDENTE = "Você já tem uma solicitação pendente";
export const ERRO_SOLICITACAO_AUSENTE = "Solicitação não encontrada";
export const ERRO_SOLICITACAO_DECIDIDA = "Essa solicitação já foi respondida";

export const tipoDe = (valor: unknown): "motoclube" | "grupo" =>
  valor === "grupo" ? "grupo" : "motoclube";

/** Líder e admin gerem membros, convites e solicitações. */
export const podeGerirMembros = (papel: PapelMotoclube | null | undefined): boolean =>
  papel === "lider" || papel === "admin";

export const tipoValido = (valor: unknown): valor is "motoclube" | "grupo" =>
  valor === "motoclube" || valor === "grupo";

/** Remover: o líder remove qualquer um; o admin só membros comuns. */
export const podeRemover = (
  ator: PapelMotoclube | null | undefined,
  alvo: PapelMotoclube,
): boolean => ator === "lider" || (ator === "admin" && alvo === "membro");

export const validarMensagemSolicitacao = (valor: unknown): string | null | Falha => {
  if (valor === null || valor === undefined) return null;
  if (typeof valor !== "string") return falha(400, "mensagem inválida");
  const m = valor.trim();
  if (!m) return null;
  if (m.length > LIMITE_MENSAGEM_SOLICITACAO) {
    return falha(400, `mensagem até ${LIMITE_MENSAGEM_SOLICITACAO} caracteres`);
  }
  return m;
};

/** Pendente com `expiraEm` no passado vale `expirada` na leitura. */
export const statusSolicitacaoEfetivo = (
  s: {status: string; expiraEm: string},
  agora: Date,
): string => {
  if (s.status !== "pendente") return s.status;
  const e = Date.parse(s.expiraEm);
  return Number.isFinite(e) && e <= agora.getTime() ? "expirada" : "pendente";
};

/** ISO da data a partir da qual quem foi recusado pode pedir de novo, ou `null`. */
export const liberaSolicitacaoEm = (
  anterior: {status: string; respondidaEm: string | null} | null,
  agora: Date,
): string | null => {
  if (!anterior || anterior.status !== "recusada" || !anterior.respondidaEm) return null;
  const libera = Date.parse(anterior.respondidaEm) + CARENCIA_RECUSA_MS;
  return libera > agora.getTime() ? new Date(libera).toISOString() : null;
};

/* ----------------------------------------------------------------------------
 * Busca e distância
 * ------------------------------------------------------------------------- */

export const camposBuscaClube = (nome: string, sigla: string) => ({
  nomeBusca: normalizarBusca(nome),
  siglaBusca: normalizarBusca(sigla),
});

/** Bate por prefixo do nome, de qualquer palavra do nome ou da sigla. */
export const clubeBateBusca = (
  clube: Pick<Motoclube, "nomeBusca" | "siglaBusca">,
  termo: string,
): boolean => {
  const t = normalizarBusca(termo);
  if (!t) return true;
  if (clube.siglaBusca.startsWith(t) || clube.nomeBusca.startsWith(t)) return true;
  return clube.nomeBusca.split(" ").some((p) => p.startsWith(t));
};

export const distanciaClubeKm = (
  clube: Pick<Motoclube, "sedeLat" | "sedeLng">,
  ponto: {lat: number; lng: number} | null,
): number | null => {
  if (!ponto || clube.sedeLat === null || clube.sedeLng === null) return null;
  return Math.round(haversineKm(ponto.lat, ponto.lng, clube.sedeLat, clube.sedeLng));
};

/** Mais perto primeiro; sem coordenada vai ao fim; empate por membros. */
export const ordenarPorDistancia = <T extends {distanciaKm: number | null; totalMembros: number}>(
  clubes: readonly T[],
): T[] =>
    [...clubes].sort((a, b) => {
      if (a.distanciaKm !== null && b.distanciaKm !== null && a.distanciaKm !== b.distanciaKm) {
        return a.distanciaKm - b.distanciaKm;
      }
      if (a.distanciaKm === null && b.distanciaKm !== null) return 1;
      if (a.distanciaKm !== null && b.distanciaKm === null) return -1;
      return b.totalMembros - a.totalMembros;
    });

export const paraCard = (
  clube: Motoclube,
  ponto: {lat: number; lng: number} | null,
): MotoclubeCard => ({
  id: clube.id,
  slug: clube.slug,
  nome: clube.nome,
  sigla: clube.sigla,
  brasaoUrl: clube.brasaoUrl,
  cidade: clube.cidade,
  uf: clube.uf,
  totalMembros: clube.totalMembros,
  distanciaKm: distanciaClubeKm(clube, ponto),
  semLider: clube.semLider,
  status: clube.status,
  tipo: clube.tipo,
});

/* ----------------------------------------------------------------------------
 * Estatísticas (MC19)
 * ------------------------------------------------------------------------- */

export type RoleParaEstatistica = {
  id: string;
  dataHoraSaida: string;
  encerrado: boolean;
  distanciaKm: number;
  /** Uids com participação aceita (inclui o criador). */
  participantesAceitos: readonly string[];
};

/**
 * Rolê realizado: saída no passado (ou encerrado) e pelo menos 1 membro
 * (ou ex-membro na época) com participação aceita. `membros` é o conjunto de
 * quem já foi membro do clube — quem saiu depois não tira a contagem.
 */
export const calcularEstatisticas = (
  roles: readonly RoleParaEstatistica[],
  membros: ReadonlySet<string>,
  agora: Date,
): {totalRolesRealizados: number; kmJuntos: number} => {
  let total = 0;
  let km = 0;
  for (const role of roles) {
    const saida = Date.parse(role.dataHoraSaida);
    const passou = role.encerrado || (Number.isFinite(saida) && saida <= agora.getTime());
    if (!passou) continue;
    if (!role.participantesAceitos.some((uid) => membros.has(uid))) continue;
    total += 1;
    km += Number.isFinite(role.distanciaKm) && role.distanciaKm > 0 ? role.distanciaKm : 0;
  }
  return {totalRolesRealizados: total, kmJuntos: Math.round(km)};
};

/* ----------------------------------------------------------------------------
 * Rolê do clube (MC18)
 * ------------------------------------------------------------------------- */

/**
 * Valida `motoclubeId`/`soMembros` no criar/editar rolê. Só o líder ativo
 * marca o próprio clube. Devolve os campos a gravar.
 */
export const validarCamposRoleClube = (
  body: Record<string, unknown>,
  clubeDoAutor: {id: string; papel: PapelMotoclube} | null,
  atual: {motoclubeId: string | null; soMembros: boolean} | null,
): {ok: true; campos: {motoclubeId: string | null; soMembros: boolean} | null} | Falha => {
  const temClube = Object.prototype.hasOwnProperty.call(body, "motoclubeId");
  const temSo = Object.prototype.hasOwnProperty.call(body, "soMembros");
  if (!temClube && !temSo) return {ok: true, campos: null};
  const motoclubeId = temClube ?
    (typeof body.motoclubeId === "string" && body.motoclubeId.trim() ?
      body.motoclubeId.trim() : null) :
    atual?.motoclubeId ?? null;
  const soMembros = temSo ? body.soMembros === true : atual?.soMembros ?? false;
  const mudouClube = motoclubeId !== (atual?.motoclubeId ?? null);
  const mudouSo = soMembros !== (atual?.soMembros ?? false);
  if (!mudouClube && !mudouSo) return {ok: true, campos: null};
  if (!clubeDoAutor || clubeDoAutor.papel !== "lider") return falha(403, ERRO_SO_LIDER);
  if (motoclubeId && motoclubeId !== clubeDoAutor.id) return falha(403, ERRO_SO_LIDER);
  return {ok: true, campos: {motoclubeId, soMembros: motoclubeId ? soMembros : false}};
};

/** Quem não é membro não vê rolê `soMembros`. */
export const roleVisivelPara = (
  role: {motoclubeId?: string | null; soMembros?: boolean; criadorId?: string},
  clubeDoLeitorId: ClubesDoLeitor,
): boolean => {
  if (!role.motoclubeId || role.soMembros !== true) return true;
  return estaNoClube(clubeDoLeitorId, role.motoclubeId);
};

/** SPEC 086 — clube(s) do leitor: o Motoclube e os Grupos (ou um id só). */
export type ClubesDoLeitor = string | readonly string[] | null;

export const estaNoClube = (
  clubes: ClubesDoLeitor,
  clubeId: string | null | undefined,
): boolean => {
  if (!clubeId || !clubes) return false;
  return typeof clubes === "string" ? clubes === clubeId : clubes.includes(clubeId);
};

/** Ids dos clubes do usuário (Motoclube + Grupos), para visibilidade "só membros". */
export const clubesDoUsuario = (
  u: {motoclube?: {id: string} | null; grupos?: readonly {id: string}[]} | null | undefined,
): string[] => [
  ...(u?.motoclube ? [u.motoclube.id] : []),
  ...(u?.grupos ?? []).map((g) => g.id),
];

/** Lê `users.grupos` do doc (tolerante a lixo). */
export const lerGrupos = (valor: unknown): MotoclubeUsuario[] =>
  Array.isArray(valor) ?
    valor.map(lerResumoUsuario).filter((g): g is MotoclubeUsuario => g !== null) :
    [];

/** `users.grupos` com o resumo do clube trocado (ou removido, se `resumo` for `null`). */
export const gruposCom = (
  atual: unknown,
  clubeId: string,
  resumo: MotoclubeUsuario | null,
): MotoclubeUsuario[] => [
  ...lerGrupos(atual).filter((g) => g.id !== clubeId),
  ...(resumo ? [resumo] : []),
];

/** Lê `users.motoclube` do doc (tolerante a lixo). */
export const lerResumoUsuario = (valor: unknown): MotoclubeUsuario | null => {
  if (!valor || typeof valor !== "object") return null;
  const b = valor as Record<string, unknown>;
  if (typeof b.id !== "string" || typeof b.slug !== "string" || !b.id) return null;
  return {
    id: b.id,
    slug: b.slug,
    nome: String(b.nome ?? ""),
    sigla: String(b.sigla ?? ""),
    brasaoUrl: String(b.brasaoUrl ?? ""),
    papel: b.papel === "lider" ? "lider" : b.papel === "admin" ? "admin" : "membro",
    cargo: typeof b.cargo === "string" && b.cargo ? b.cargo : null,
  };
};

/** Brasão pequeno das listas a partir do resumo do usuário. */
export const brasaoDe = (
  resumo: MotoclubeUsuario | null | undefined,
): {slug: string; sigla: string; brasaoUrl: string} | null =>
  resumo ? {slug: resumo.slug, sigla: resumo.sigla, brasaoUrl: resumo.brasaoUrl} : null;
