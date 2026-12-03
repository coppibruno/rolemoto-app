import {
  TIPOS_SOS,
  type ConfigSos,
  type PosicaoSos,
  type TipoSos,
} from "../types/sos";

/**
 * SPEC 073 — regras puras do SOS no rolê. Sem Firestore.
 *
 * - tipos e rótulos;
 * - leitura do doc `config/sos` (padrão 120 s / 5 / 280);
 * - validação do corpo do disparo (tipo, mensagem aparada e limitada, posição);
 * - intervalo entre disparos e teto por rolê/usuário;
 * - destinatários: aceitos + criador, menos o autor e os bloqueados.
 */

export const CONFIG_SOS_PADRAO: ConfigSos = {
  ativo: false,
  intervaloMinSeg: 120,
  maxPorRoleUsuario: 5,
  mensagemMax: 280,
};

export const ROTULO_TIPO_SOS: Record<TipoSos, string> = {
  pane_moto: "Pane na moto",
  acidente: "Acidente",
  mal_estar: "Mal-estar",
  perdido: "Me perdi",
  outro: "Preciso de ajuda",
};

export const ERRO_TIPO_SOS_INVALIDO = "tipo de SOS inválido";
export const ERRO_POSICAO_INVALIDA = "localização inválida";

export const ehTipoSos = (valor: unknown): valor is TipoSos =>
  typeof valor === "string" && (TIPOS_SOS as readonly string[]).includes(valor);

const inteiroPositivo = (valor: unknown, padrao: number): number =>
  typeof valor === "number" && Number.isFinite(valor) && valor > 0 ?
    Math.floor(valor) :
    padrao;

/** Doc ausente ou campo fora do contrato cai no padrão. */
export const lerConfigSos = (dados: unknown): ConfigSos => {
  const bruto = dados && typeof dados === "object" ?
    dados as Record<string, unknown> :
    {};
  const padrao = CONFIG_SOS_PADRAO;
  return {
    ativo: bruto.ativo === true,
    intervaloMinSeg: inteiroPositivo(bruto.intervaloMinSeg, padrao.intervaloMinSeg),
    maxPorRoleUsuario: inteiroPositivo(bruto.maxPorRoleUsuario, padrao.maxPorRoleUsuario),
    mensagemMax: inteiroPositivo(bruto.mensagemMax, padrao.mensagemMax),
  };
};

/** Aparada, espaços repetidos colapsados e cortada em `max` caracteres. */
export const normalizarMensagemSos = (valor: unknown, max: number): string => {
  if (typeof valor !== "string") return "";
  const limpa = valor.replace(/\s+/g, " ").trim();
  return Array.from(limpa).slice(0, Math.max(0, max)).join("").trim();
};

const numero = (valor: unknown): number | null =>
  typeof valor === "number" && Number.isFinite(valor) ? valor : null;

/**
 * `undefined` = o corpo não mandou posição (o servidor tenta a presença da 072).
 * `null` = posição presente mas inválida.
 */
export const parsePosicaoSos = (
  corpo: Record<string, unknown>,
): PosicaoSos | null | undefined => {
  const temLat = corpo.lat !== undefined && corpo.lat !== null;
  const temLng = corpo.lng !== undefined && corpo.lng !== null;
  if (!temLat && !temLng) return undefined;
  const lat = numero(corpo.lat);
  const lng = numero(corpo.lng);
  if (lat === null || lng === null) return null;
  if (lat < -90 || lat > 90 || lng < -180 || lng > 180) return null;
  const precisao = numero(corpo.precisaoM);
  return {
    lat,
    lng,
    precisaoM: precisao !== null && precisao >= 0 ? Math.round(precisao) : null,
  };
};

export type DisparoSosValido = {
  ok: true;
  tipo: TipoSos;
  mensagem: string;
  /** `undefined` = sem posição no corpo. */
  posicao: PosicaoSos | undefined;
};

export const validarDisparoSos = (
  bruto: unknown,
  config: Pick<ConfigSos, "mensagemMax">,
): DisparoSosValido | {ok: false; erro: string} => {
  const corpo = bruto && typeof bruto === "object" ?
    bruto as Record<string, unknown> :
    {};
  if (!ehTipoSos(corpo.tipo)) {
    return {ok: false, erro: ERRO_TIPO_SOS_INVALIDO};
  }
  const posicao = parsePosicaoSos(corpo);
  if (posicao === null) {
    return {ok: false, erro: ERRO_POSICAO_INVALIDA};
  }
  return {
    ok: true,
    tipo: corpo.tipo,
    mensagem: normalizarMensagemSos(corpo.mensagem, config.mensagemMax),
    posicao,
  };
};

/** Segundos que faltam para o próximo disparo. 0 = pode disparar. */
export const segundosParaProximoSos = (
  ultimoEnvioIso: string | null | undefined,
  agoraMs: number,
  intervaloMinSeg: number,
): number => {
  if (!ultimoEnvioIso) return 0;
  const ultimo = Date.parse(ultimoEnvioIso);
  if (Number.isNaN(ultimo)) return 0;
  const faltaMs = ultimo + intervaloMinSeg * 1000 - agoraMs;
  return faltaMs > 0 ? Math.ceil(faltaMs / 1000) : 0;
};

/** Último envio mais recente entre os SOS do usuário no rolê. */
export const ultimoEnvioSos = (
  itens: ReadonlyArray<{ultimoEnvioEm: string}>,
): string | null => {
  let maior: string | null = null;
  let maiorMs = -Infinity;
  for (const item of itens) {
    const ms = Date.parse(item.ultimoEnvioEm);
    if (!Number.isNaN(ms) && ms > maiorMs) {
      maiorMs = ms;
      maior = item.ultimoEnvioEm;
    }
  }
  return maior;
};

/** Soma dos disparos (criação + reenvios) do usuário no rolê. */
export const totalEnviosSos = (itens: ReadonlyArray<{envios: number}>): number =>
  itens.reduce((soma, item) => soma + Math.max(1, item.envios || 0), 0);

export const atingiuTetoSos = (
  itens: ReadonlyArray<{envios: number}>,
  maxPorRoleUsuario: number,
): boolean => totalEnviosSos(itens) >= maxPorRoleUsuario;

/** Aceitos + criador, sem o autor, sem bloqueados (qualquer sentido), sem repetição. */
export const destinatariosSos = (params: {
  criadorId: string;
  aceitos: readonly string[];
  autorId: string;
  bloqueados: ReadonlySet<string>;
}): string[] => {
  const saida = new Set<string>();
  for (const uid of [params.criadorId, ...params.aceitos]) {
    if (!uid || uid === params.autorId || params.bloqueados.has(uid)) continue;
    saida.add(uid);
  }
  return [...saida];
};

/** Quem marca resolvido: o autor ou o criador do rolê. */
export const podeResolverSos = (
  sos: {usuarioId: string},
  role: {criadorId: string},
  uid: string,
): boolean => Boolean(uid) && (sos.usuarioId === uid || role.criadorId === uid);

const TRECHO_MAX = 120;

/** Push `sos`: "SOS de {nome}: {tipo}" + trecho da mensagem. */
export const textoPushSos = (
  nome: string,
  tipo: TipoSos,
  mensagem: string,
  temPosicao: boolean,
): {title: string; body: string} => {
  const trecho = Array.from(mensagem.trim());
  const corpo = trecho.length > TRECHO_MAX ?
    `${trecho.slice(0, TRECHO_MAX - 1).join("").trimEnd()}…` :
    trecho.join("");
  const partes = [corpo];
  if (!temPosicao) partes.push("Localização indisponível.");
  const body = partes.filter(Boolean).join(" ") || "Toque para ver onde e ajudar.";
  return {title: `SOS de ${nome}: ${ROTULO_TIPO_SOS[tipo]}`, body};
};

export const textoPushSosResposta = (nome: string): {title: string; body: string} => ({
  title: `${nome} está indo até você`,
  body: "Toque para acompanhar quem está indo.",
});

export const urlSos = (roleId: string, sosId: string): string =>
  `/roles/${encodeURIComponent(roleId)}/ao-vivo/sos/${encodeURIComponent(sosId)}`;
