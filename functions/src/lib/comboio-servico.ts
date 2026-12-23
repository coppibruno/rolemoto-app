import {
  bloqueioRepository,
  configRepository,
  presencaComboioRepository,
  roleRepository,
  usuarioRepository,
  usuarioRoleRepository,
  vinculoMochilinhaRepository,
} from "../repositories";
import type {
  ItemComboio,
  PessoaComboio,
  PresencaComboio,
  RespostaComboio,
} from "../types/comboio";
import type {Role} from "../types/role";
import {apelidoExibicao} from "./apelido";
import {
  CONFIG_COMBOIO_PADRAO,
  INTERVALO_MINIMO_POSICAO_MS,
  decidirAlertas,
  distanciasVizinhoMaisProximo,
  estaAfastado,
  estadoPonto,
  fundirPares,
  lerConfigComboio,
  type ConfigComboio,
  type ParMochilinha,
  type PontoComboio,
  type PosicaoValida,
} from "./comboio";
import {carregarConfigRoleAoVivo} from "./config-role-ao-vivo";
import {erroDe, log} from "./log";
import {notificarComboioAfastado} from "./notificacoes";
import {ehLiderDoRole, ehParticipanteAceito} from "./participante-role";
import {statusRole} from "./status-role";

/**
 * SPEC 072 — regras do comboio que tocam o Firestore. Usadas por
 * `routes/comboio.ts` e pela ingestão nativa (`telemetria-sessao.ts`).
 */

const CACHE_MS = 60 * 1000;
let cacheConfig: {valor: ConfigComboio; ate: number} | null = null;

/** `config/comboio` com cache curto. Falha de leitura = padrão (flag desligada). */
export const carregarConfigComboio = async (): Promise<ConfigComboio> => {
  if (cacheConfig && cacheConfig.ate > Date.now()) {
    return cacheConfig.valor;
  }
  try {
    const valor = lerConfigComboio(await configRepository.ler("comboio"));
    cacheConfig = {valor, ate: Date.now() + CACHE_MS};
    return valor;
  } catch (error) {
    log.warn("Comboio", "Falha ao ler config/comboio — usando padrão", {...erroDe(error)});
    return CONFIG_COMBOIO_PADRAO;
  }
};

/** Testes. */
export const limparCacheConfigComboio = (): void => {
  cacheConfig = null;
};

export type ResultadoPosicao =
  | "ok"
  | "flag_desligada"
  | "nao_encontrado"
  | "nao_participante"
  | "fora_do_ao_vivo"
  | "nao_compartilhando"
  | "muito_rapido";

const msDe = (iso: string | null): number | null => {
  if (!iso) return null;
  const ms = Date.parse(iso);
  return Number.isNaN(ms) ? null : ms;
};

const pontoDe = (p: PresencaComboio): PontoComboio | null => {
  const atualizadoEmMs = msDe(p.atualizadoEm);
  if (p.lat === null || p.lng === null || atualizadoEmMs === null) return null;
  return {
    uid: p.usuarioId,
    lat: p.lat,
    lng: p.lng,
    atualizadoEmMs,
    afastadoDesdeMs: msDe(p.afastadoDesde),
    alertaEnviadoEmMs: msDe(p.alertaEnviadoEm),
    pausado: p.pausadoEm != null,
  };
};

const isoOuNull = (ms: number | null): string | null =>
  ms === null ? null : new Date(ms).toISOString();

const paresAtivos = async (uids: string[]): Promise<ParMochilinha[]> => {
  if (uids.length < 2) return [];
  const vinculos = await vinculoMochilinhaRepository.ativosDe(uids);
  return vinculos
    .filter((v) => v.status === "ativo")
    .map((v) => ({pilotoId: v.pilotoId, mochilinhaId: v.mochilinhaId}));
};

/** Apaga todas as presenças do rolê (encerrar, tarefa de fim + 15 min, apagar rolê). */
export const apagarPresencasDoRole = (roleId: string): Promise<number> =>
  presencaComboioRepository.apagarPorRole(roleId);

/**
 * SPEC 088 §5.4: o piloto pausou/retomou a gravação. Só marca quem já
 * compartilha; a primeira posição depois de retomar também limpa. Nunca lança.
 */
export const definirPausaComboio = async (
  roleId: string,
  uid: string,
  pausado: boolean,
  agoraMs = Date.now(),
): Promise<void> => {
  try {
    await presencaComboioRepository.definirPausa(
      roleId,
      uid,
      pausado ? new Date(agoraMs).toISOString() : null,
    );
  } catch (error) {
    log.warn("Comboio", "Falha ao marcar pausa", {roleId, uid, ...erroDe(error)});
  }
};

/** Sair do rolê, ser recusado/removido ou desligar o compartilhamento. Nunca lança. */
export const pararCompartilhamento = async (roleId: string, uid: string): Promise<void> => {
  try {
    await presencaComboioRepository.apagar(roleId, uid);
  } catch (error) {
    log.warn("Comboio", "Falha ao apagar presença", {roleId, uid, ...erroDe(error)});
  }
};

/** O criador recebe o alerta; um vínculo dele com `notificar = false` silencia. */
const liderQuerNotificacao = async (role: Role): Promise<boolean> => {
  const vinculo = await usuarioRoleRepository.buscarPorUsuarioERole(role.criadorId, role.id);
  return vinculo?.notificar !== false;
};

/**
 * Avaliação de afastamento (CB6). Roda no máximo 1 vez por `intervaloAvaliacaoSeg`
 * por rolê: a requisição que ganha a transação em `rolesavaliacao` avalia.
 * Devolve quantos pushes saíram (`null` se não era a vez). Nunca lança.
 */
export const avaliarComboio = async (
  role: Role,
  config: ConfigComboio,
  agoraMs: number,
): Promise<number | null> => {
  try {
    const vez = await presencaComboioRepository.reservarAvaliacao(
      role.id,
      agoraMs,
      config.intervaloAvaliacaoSeg * 1000,
    );
    if (!vez) return null;

    const presencas = await presencaComboioRepository.listarPorRole(role.id);
    const pontos = presencas.map(pontoDe).filter((p): p is PontoComboio => p !== null);
    const fundidos = fundirPares(pontos, await paresAtivos(pontos.map((p) => p.uid)));
    const decisoes = decidirAlertas(fundidos, role.criadorId, agoraMs, config);
    if (decisoes.length === 0) return 0;

    const alertas = decisoes.filter((d) => d.alertar !== null);
    const notificar = alertas.length > 0 && await liderQuerNotificacao(role);
    let enviados = 0;
    for (const decisao of decisoes) {
      await presencaComboioRepository.atualizarEpisodio(role.id, decisao.uid, {
        afastadoDesde: isoOuNull(decisao.afastadoDesdeMs),
        alertaEnviadoEm: isoOuNull(decisao.alertaEnviadoEmMs),
      });
      if (decisao.alertar && notificar) {
        const usuario = await usuarioRepository.buscarPorId(decisao.uid);
        await notificarComboioAfastado(
          role.criadorId,
          role.id,
          apelidoExibicao(usuario),
          decisao.alertar,
          decisao.uid,
        );
        enviados += 1;
      }
    }
    log.info("Comboio", "Avaliação concluída", {
      roleId: role.id,
      pontos: fundidos.length,
      mudancas: decisoes.length,
      alertas: alertas.length,
      enviados,
    });
    return enviados;
  } catch (error) {
    log.error("Comboio", "Falha na avaliação", {roleId: role.id, ...erroDe(error)});
    return null;
  }
};

/**
 * Grava a posição de quem compartilha (CB4). Mesma regra para o POST da tela
 * e para o envio nativo pela sessão de telemetria.
 */
export const registrarPosicao = async (
  roleId: string,
  uid: string,
  posicao: PosicaoValida,
  agoraMs = Date.now(),
): Promise<ResultadoPosicao> => {
  const config = await carregarConfigComboio();
  if (!config.ativo) return "flag_desligada";

  // SPEC 095 PF7: não dependem uma da outra; a ordem das checagens segue a mesma.
  const [role, configRole, atual] = await Promise.all([
    roleRepository.buscarPorId(roleId),
    carregarConfigRoleAoVivo(),
    presencaComboioRepository.buscar(roleId, uid),
  ]);
  if (!role) return "nao_encontrado";
  if (!role.localizacaoAoVivo) return "flag_desligada";
  if (!(await ehParticipanteAceito(role, uid))) {
    await pararCompartilhamento(roleId, uid);
    return "nao_participante";
  }
  if (statusRole(role, agoraMs, configRole) !== "ao_vivo") {
    await pararCompartilhamento(roleId, uid);
    return "fora_do_ao_vivo";
  }

  if (!atual) return "nao_compartilhando";
  const ultima = msDe(atual.atualizadoEm);
  if (ultima !== null && agoraMs - ultima < INTERVALO_MINIMO_POSICAO_MS) {
    return "muito_rapido";
  }

  await presencaComboioRepository.gravarPosicao(roleId, uid, {
    ...posicao,
    atualizadoEm: new Date(agoraMs).toISOString(),
  });
  await avaliarComboio(role, config, agoraMs);
  return "ok";
};

const pessoa = (
  uid: string,
  usuarios: Map<string, {nome: string; apelido: string; fotoUrl: string}>,
): PessoaComboio => {
  const u = usuarios.get(uid);
  return {uid, nome: apelidoExibicao(u ?? null), fotoUrl: u?.fotoUrl ?? ""};
};

/**
 * Lista do `GET /roles/:id/comboio` (CB5). Só com o rolê ao vivo. Quem não
 * compartilha vê a lista vazia, exceto o líder. Bloqueados (069) não aparecem.
 */
export const montarComboio = async (
  role: Role,
  uid: string,
  config: ConfigComboio,
  agoraMs = Date.now(),
): Promise<RespostaComboio> => {
  const configRole = await carregarConfigRoleAoVivo();
  const status = statusRole(role, agoraMs, configRole);
  const souLider = ehLiderDoRole(role, uid);
  const base: RespostaComboio = {
    status,
    itens: [],
    aguardandoSinal: [],
    eu: {compartilhando: false, souLider},
    config: {intervaloEnvioSeg: config.intervaloEnvioSeg, semSinalSeg: config.semSinalSeg},
    agora: new Date(agoraMs).toISOString(),
  };
  if (status !== "ao_vivo") return base;

  const [presencas, bloqueados] = await Promise.all([
    presencaComboioRepository.listarPorRole(role.id),
    bloqueioRepository.setDoPar(uid),
  ]);
  const compartilhando = presencas.some((p) => p.usuarioId === uid);
  base.eu.compartilhando = compartilhando;
  if (!compartilhando && !souLider) return base;

  const pontos = presencas
    .map(pontoDe)
    .filter((p): p is PontoComboio => p !== null && !bloqueados.has(p.uid));
  const porUid = new Map(presencas.map((p) => [p.usuarioId, p]));
  // Sem a 1ª posição não vai ao mapa, mas o grupo já vê que a pessoa entrou.
  const semPosicao = presencas
    .filter((p) =>
      pontoDe(p) === null && p.usuarioId !== uid && !bloqueados.has(p.usuarioId))
    .map((p) => p.usuarioId);
  const uids = [...new Set([...pontos.map((p) => p.uid), ...semPosicao])];
  const [pares, pessoas] = await Promise.all([
    paresAtivos(pontos.map((p) => p.uid)),
    usuarioRepository.buscarPorIds(uids),
  ]);
  const usuarios = new Map(pessoas.map((u) => [u.uid, u]));
  const fundidos = fundirPares(pontos, pares);
  const distancias = souLider ?
    distanciasVizinhoMaisProximo(fundidos, agoraMs, config) :
    new Map<string, number | null>();

  base.itens = fundidos.map((ponto) => {
    const presenca = porUid.get(ponto.uid);
    const item: ItemComboio = {
      ...pessoa(ponto.uid, usuarios),
      lat: ponto.lat,
      lng: ponto.lng,
      velocidadeKmh: presenca?.velocidadeKmh ?? null,
      estado: ponto.pausado ? "pausado" : estadoPonto(ponto.atualizadoEmMs, agoraMs, config),
      atualizadoEm: new Date(ponto.atualizadoEmMs).toISOString(),
    };
    if (ponto.acompanhanteUid) {
      item.acompanhante = pessoa(ponto.acompanhanteUid, usuarios);
    }
    if (souLider) {
      const distancia = distancias.get(ponto.uid) ?? null;
      item.distanciaVizinhoM = distancia === null ? null : Math.round(distancia);
      item.afastado = estaAfastado(ponto, distancia, agoraMs, config);
    }
    return item;
  });
  base.aguardandoSinal = semPosicao.map((id) => pessoa(id, usuarios));
  return base;
};
