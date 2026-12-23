import { BackgroundGeolocation } from "@capgo/background-geolocation";
import { Capacitor } from "@capacitor/core";
import { Preferences } from "@capacitor/preferences";
import type {
  RoleTelemetriaCreate,
  SessaoTelemetriaLocal,
} from "@/types/role-telemetria";
import { auth, functionsApiUrl } from "@/lib/firebase";
import { comLimite } from "@/lib/com-limite";
import { tituloPadraoTelemetria } from "./formatar-telemetria";
import {
  aplicarPonto,
  arredondarParaPost,
  estadoCalculoInicial,
  tempoParedeSegundos,
  velocidadeMediaKmh,
  type EstadoCalculo,
} from "./calcular-metricas";
import { incorporarBuffer, mesclarComRemoto } from "./aplicar-buffer";
import type { PontoGps } from "./calcular-metricas";
import { montarAmostrasConquista } from "./amostras-conquista";
import { MAX_AMOSTRAS_TRECHO, montarAmostrasTrecho } from "./amostras-trecho";
import { atualizarCacheConquistas, lerCacheConquistas } from "./cache-conquistas";
import { telemetriaBuffer } from "./telemetria-buffer";
import { gerarTracado } from "./tracado";
import { publicarEstadoGravacao } from "./estado-gravacao";
import {
  CHAVE_DONO_GRAVACAO,
  CHAVE_RESUMO_BASE,
  CHAVE_SESSAO_BASE,
  chaveDaConta,
} from "./chaves-gravacao";
import {
  LEMBRETE_PAUSA_MS,
  LIMITE_GRAVACAO_MS,
  concatenarTracados,
  fecharPausas,
  gravacaoExpirou,
  lerEstadoPausa,
  pausar as pausarEstado,
  pausasParaPost,
  retomar as retomarEstado,
  segmentoDoInstante,
  separarSegmentos,
  tempoAtivoSegundos,
  tempoPausadoSegundos,
  trechoCortadoPorPausa,
  type EstadoPausa,
  type PausaLocal,
} from "./pausa";
import {
  TelemetriaGpsErro,
  type ResultadoStopTelemetria,
  type ResumoTelemetriaPendente,
  type TelemetriaGpsAdapter,
} from "./telemetria-gps.adapter";

const HEADER_SESSAO = "X-Rolemoto-Sessao-Token";
const TIMEOUT_SESSAO_MS = 5_000;

type SessaoRemota = {
  id: string;
  token: string;
  iniciadoEm: string;
};

type SessaoPersistida = SessaoTelemetriaLocal &
  EstadoPausa & {
    ativa: boolean;
    paradoDesde: number | null;
    velocidadeAtualKmh: number;
    velocidadesRecentesKmh?: number[];
    remota?: SessaoRemota | null;
    /** SPEC 088: agregados das sessões remotas dos segmentos já fechados. */
    agregadosAnteriores?: AgregadosRemotos | null;
    /** SPEC 088 Q16: retomou sem rede; a sessão remota abre quando ela voltar. */
    remotaPendente?: boolean;
  };

type AgregadosRemotos = {
  distanciaKm: number;
  velocidadeMaxKmh: number;
  velocidadeAtualKmh: number;
  somaVelocidadesKmh: number;
  quantidadeVelocidades: number;
  tempoMovimentoSegundos: number;
  primeiro: SessaoTelemetriaLocal["primeiro"];
  ultimo: SessaoTelemetriaLocal["ultimo"];
};

/** Intervalo entre tentativas de baixar o catálogo durante a gravação. */
const RETENTAR_CATALOGO_MS = 60_000;
/** No "Parar", espera o catálogo no máximo isto antes de montar as amostras. */
const TIMEOUT_CATALOGO_STOP_MS = 5_000;

let memoria: SessaoPersistida | null = null;
/** Conta dona da `memoria`: outra conta nunca reaproveita a sessão em cache. */
let memoriaUid: string | null = null;
/**
 * O catálogo baixado no play pode falhar com sinal ruim (serra) e o trecho
 * criado depois do último download some do passeio. Até dar certo, cada ponto
 * de GPS que o WebView recebe tenta de novo, no máximo a cada minuto.
 */
let catalogoRenovadoNaSessao = false;
let ultimaTentativaCatalogoMs = 0;
let tentandoCatalogo = false;

const renovarCatalogo = async (): Promise<boolean> => {
  tentandoCatalogo = true;
  ultimaTentativaCatalogoMs = Date.now();
  try {
    const ok = await atualizarCacheConquistas();
    if (ok) catalogoRenovadoNaSessao = true;
    return ok;
  } finally {
    tentandoCatalogo = false;
  }
};

const iniciarRenovacaoCatalogo = () => {
  catalogoRenovadoNaSessao = false;
  ultimaTentativaCatalogoMs = 0;
  void renovarCatalogo();
};

const retentarCatalogoSePreciso = () => {
  if (catalogoRenovadoNaSessao || tentandoCatalogo) return;
  if (Date.now() - ultimaTentativaCatalogoMs < RETENTAR_CATALOGO_MS) return;
  void renovarCatalogo();
};
let callbackAnexado = false;
/** Pontos que o WebView recebeu. No iOS o buffer nativo pode chegar vazio. */
const pontosDoCallback: PontoGps[] = [];

const juntarComCallback = (buffer: PontoGps[]): PontoGps[] =>
  pontosDoCallback.length === 0 ? buffer : [...buffer, ...pontosDoCallback];

const limparPontosCallback = () => {
  pontosDoCallback.length = 0;
};

const backgroundOk = (valor: string | undefined): boolean =>
  valor === "granted" || valor === "always";

const novoSessaoId = (): string =>
  globalThis.crypto?.randomUUID?.() ??
  `local-${Date.now()}-${Math.random().toString(16).slice(2)}`;

const paraSessao = (s: SessaoPersistida): SessaoTelemetriaLocal => ({
  sessaoId: s.sessaoId,
  iniciadoEm: s.iniciadoEm,
  distanciaKm: s.distanciaKm,
  velocidadeMaxKmh: s.velocidadeMaxKmh,
  somaVelocidadesKmh: s.somaVelocidadesKmh ?? 0,
  quantidadeVelocidades: s.quantidadeVelocidades ?? 0,
  primeiro: s.primeiro ?? null,
  ultimo: s.ultimo,
  tempoMovimentoSegundos: s.tempoMovimentoSegundos,
  roleId: s.roleId ?? null,
  pausadoEm: s.pausadoEm ?? null,
  tempoPausadoMs: s.tempoPausadoMs ?? 0,
});

const publicarEstado = (s: SessaoPersistida | null) =>
  publicarEstadoGravacao(
    s?.ativa
      ? { ativa: true, pausadoEm: s.pausadoEm ?? null, roleId: s.roleId ?? null }
      : null,
  );

/**
 * SPEC 091 AP1: a gravação guardada é de quem a iniciou. Com a conta ainda não
 * restaurada (parada pela notificação com o app morto) vale o dono gravado.
 */
const uidDaGravacao = async (): Promise<string | null> => {
  const uid = auth.currentUser?.uid;
  if (uid) return uid;
  try {
    const { value } = await Preferences.get({ key: CHAVE_DONO_GRAVACAO });
    return value || null;
  } catch {
    return null;
  }
};

/**
 * Gravação da versão antiga (chave sem uid): fica para a primeira conta que
 * abrir depois da atualização, uma vez, e a chave antiga some.
 */
const adotarChaveAntiga = async (base: string, uid: string | null) => {
  if (!uid) return;
  const { value } = await Preferences.get({ key: base });
  if (!value) return;
  const destino = chaveDaConta(base, uid);
  const { value: existente } = await Preferences.get({ key: destino });
  if (!existente) await Preferences.set({ key: destino, value });
  await Preferences.remove({ key: base });
};

const lerSessao = async (): Promise<SessaoPersistida | null> => {
  const uid = await uidDaGravacao();
  if (memoria && memoriaUid === uid) return memoria;
  memoria = null;
  await adotarChaveAntiga(CHAVE_SESSAO_BASE, uid);
  const { value } = await Preferences.get({
    key: chaveDaConta(CHAVE_SESSAO_BASE, uid),
  });
  if (!value) return null;
  const bruto = JSON.parse(value) as SessaoPersistida;
  // Sessão gravada antes da SPEC 088 não tem os campos de pausa.
  memoria = { ...bruto, ...lerEstadoPausa(bruto) };
  memoriaUid = uid;
  return memoria;
};

const gravarSessao = async (sessao: SessaoPersistida | null) => {
  const uid = await uidDaGravacao();
  memoria = sessao;
  memoriaUid = uid;
  const chave = chaveDaConta(CHAVE_SESSAO_BASE, uid);
  if (!sessao) {
    await Preferences.remove({ key: chave });
    return;
  }
  if (uid) await Preferences.set({ key: CHAVE_DONO_GRAVACAO, value: uid });
  await Preferences.set({ key: chave, value: JSON.stringify(sessao) });
};

const lerResumo = async (): Promise<ResumoTelemetriaPendente | null> => {
  const uid = await uidDaGravacao();
  await adotarChaveAntiga(CHAVE_RESUMO_BASE, uid);
  const { value } = await Preferences.get({
    key: chaveDaConta(CHAVE_RESUMO_BASE, uid),
  });
  if (!value) return null;
  const bruto = JSON.parse(value) as ResumoTelemetriaPendente & {
    roleId?: string;
  };
  if (!bruto.dados?.pontoInicio || !bruto.dados?.pontoFim) {
    return null;
  }
  return {
    dados: bruto.dados,
    ...(bruto.paradoPelaNotificacao === true ? { paradoPelaNotificacao: true } : {}),
    ...(bruto.encerradoPorLimite === true ? { encerradoPorLimite: true } : {}),
  };
};

const gravarResumo = async (resumo: ResumoTelemetriaPendente | null) => {
  const chave = chaveDaConta(CHAVE_RESUMO_BASE, await uidDaGravacao());
  if (!resumo) {
    await Preferences.remove({ key: chave });
    return;
  }
  await Preferences.set({ key: chave, value: JSON.stringify(resumo) });
};

/** Revisão/edição do mesmo passeio mantém o marcador da SPEC 074. */
const salvarResumoMantendoMarcador = async (
  resumo: ResumoTelemetriaPendente,
) => {
  if (resumo.paradoPelaNotificacao === undefined && resumo.encerradoPorLimite === undefined) {
    const atual = await lerResumo().catch(() => null);
    if (
      (atual?.paradoPelaNotificacao || atual?.encerradoPorLimite) &&
      atual.dados.iniciadoEm === resumo.dados.iniciadoEm
    ) {
      await gravarResumo({
        ...resumo,
        ...(atual.paradoPelaNotificacao ? { paradoPelaNotificacao: true } : {}),
        ...(atual.encerradoPorLimite ? { encerradoPorLimite: true } : {}),
      });
      return;
    }
  }
  await gravarResumo(resumo);
};

const estadoDe = (sessao: SessaoPersistida): EstadoCalculo => ({
  distanciaKm: sessao.distanciaKm,
  velocidadeMaxKmh: sessao.velocidadeMaxKmh,
  velocidadeAtualKmh: sessao.velocidadeAtualKmh ?? 0,
  somaVelocidadesKmh: sessao.somaVelocidadesKmh ?? 0,
  quantidadeVelocidades: sessao.quantidadeVelocidades ?? 0,
  tempoMovimentoSegundos: sessao.tempoMovimentoSegundos,
  primeiro: sessao.primeiro ?? null,
  ultimo: sessao.ultimo,
  paradoDesde: sessao.paradoDesde,
  velocidadesRecentesKmh: sessao.velocidadesRecentesKmh ?? [],
});

const aplicarEstado = (
  sessao: SessaoPersistida,
  estado: EstadoCalculo,
): SessaoPersistida => ({
  ...sessao,
  distanciaKm: estado.distanciaKm,
  velocidadeMaxKmh: estado.velocidadeMaxKmh,
  velocidadeAtualKmh: estado.velocidadeAtualKmh,
  somaVelocidadesKmh: estado.somaVelocidadesKmh,
  quantidadeVelocidades: estado.quantidadeVelocidades,
  tempoMovimentoSegundos: estado.tempoMovimentoSegundos,
  primeiro: estado.primeiro,
  ultimo: estado.ultimo,
  paradoDesde: estado.paradoDesde,
  velocidadesRecentesKmh: estado.velocidadesRecentesKmh ?? [],
});

const incorporarBufferNaSessao = async (
  sessao: SessaoPersistida,
  pontosLidos?: PontoGps[],
): Promise<SessaoPersistida> => {
  const pontos = pontosLidos ?? (await telemetriaBuffer.listar());
  const comBuffer = aplicarEstado(
    sessao,
    incorporarBuffer(estadoDe(sessao), pontos, sessao.pausas),
  );
  // SPEC 088: pausado, o próximo ponto (depois de retomar) não liga no último.
  return sessao.pausadoEm !== null
    ? { ...comBuffer, ultimo: null, paradoDesde: null, velocidadesRecentesKmh: [] }
    : comBuffer;
};

/** SPEC 088 Q3: o ponto de outro segmento não soma contra o último. */
const estadoParaPonto = (sessao: SessaoPersistida, t: number): EstadoCalculo => {
  const estado = estadoDe(sessao);
  if (
    estado.ultimo &&
    sessao.pausas.length > 0 &&
    segmentoDoInstante(estado.ultimo.t, sessao.pausas) !== segmentoDoInstante(t, sessao.pausas)
  ) {
    return { ...estado, ultimo: null, paradoDesde: null, velocidadesRecentesKmh: [] };
  }
  return estado;
};

const aplicarLocalizacao = async (
  lat: number,
  lng: number,
  t: number,
  speed: number | null,
  accuracy: number,
) => {
  const sessao = await lerSessao();
  // Ponto atrasado do watcher depois de pausar não entra (Q1).
  if (!sessao?.ativa || sessao.pausadoEm !== null) return;
  const ponto: PontoGps = { lat, lng, t, speed, accuracy };
  pontosDoCallback.push(ponto);
  retentarCatalogoSePreciso();
  retentarSessaoRemotaSePreciso(sessao);
  const proximo = aplicarPonto(estadoParaPonto(sessao, t), ponto);
  await gravarSessao(aplicarEstado(sessao, proximo));
};

const urlPontoNativo = (sessaoId: string): string =>
  `${functionsApiUrl}/telemetria/sessao/${sessaoId}/ponto`;

const abrirSessaoRemotaInterno = async (
  roleId: string | null,
): Promise<SessaoRemota | null> => {
  const tokenAuth = await auth.currentUser?.getIdToken();
  if (!tokenAuth) return null;
  // SPEC 072: com `roleId`, o servidor repassa os pontos nativos (os mesmos
  // POSTs de tela apagada) ao comboio, se o piloto ligou o compartilhamento.
  const res = await fetch(`${functionsApiUrl}/telemetria/sessao`, {
    method: "POST",
    headers: {
      Authorization: `Bearer ${tokenAuth}`,
      "Content-Type": "application/json",
    },
    body: JSON.stringify(roleId ? { roleId } : {}),
  });
  if (!res.ok) return null;
  const data = (await res.json()) as {
    id?: string;
    token?: string;
    iniciadoEm?: string;
  };
  if (!data.id || !data.token || !data.iniciadoEm) return null;
  return { id: data.id, token: data.token, iniciadoEm: data.iniciadoEm };
};

const abrirSessaoRemota = async (
  roleId: string | null,
): Promise<SessaoRemota | null> => {
  try {
    return await comLimite(abrirSessaoRemotaInterno(roleId), TIMEOUT_SESSAO_MS);
  } catch {
    return null;
  }
};

/**
 * SPEC 095 PF2: o token também sai pela rede quando vence, então o limite vale
 * para a consulta inteira. Sem resposta, o passeio fecha com os dados do celular.
 */
const buscarAgregadosRemotos = (
  remota: SessaoRemota,
): Promise<AgregadosRemotos | null> =>
  comLimite(buscarAgregadosRemotosInterno(remota), TIMEOUT_SESSAO_MS).catch(() => null);

const buscarAgregadosRemotosInterno = async (
  remota: SessaoRemota,
): Promise<AgregadosRemotos | null> => {
  const tokenAuth = await auth.currentUser?.getIdToken();
  if (!tokenAuth) return null;
  try {
    const res = await fetch(
      `${functionsApiUrl}/telemetria/sessao/${remota.id}`,
      {
        headers: { Authorization: `Bearer ${tokenAuth}` },
      },
    );
    if (!res.ok) return null;
    const data = (await res.json()) as AgregadosRemotos;
    return {
      distanciaKm: Number(data.distanciaKm ?? 0),
      velocidadeMaxKmh: Number(data.velocidadeMaxKmh ?? 0),
      velocidadeAtualKmh: Number(data.velocidadeAtualKmh ?? 0),
      somaVelocidadesKmh: Number(data.somaVelocidadesKmh ?? 0),
      quantidadeVelocidades: Number(data.quantidadeVelocidades ?? 0),
      tempoMovimentoSegundos: Number(data.tempoMovimentoSegundos ?? 0),
      primeiro: data.primeiro ?? null,
      ultimo: data.ultimo ?? null,
    };
  } catch {
    return null;
  }
};

const encerrarSessaoRemota = async (remota: SessaoRemota): Promise<void> => {
  try {
    const tokenAuth = await auth.currentUser?.getIdToken();
    if (!tokenAuth) return;
    await fetch(`${functionsApiUrl}/telemetria/sessao/${remota.id}`, {
      method: "DELETE",
      headers: { Authorization: `Bearer ${tokenAuth}` },
    });
  } catch {
    /* best-effort */
  }
};

/** SPEC 095 Q6: um envio a cada 12 s, no ritmo do comboio, poupa bateria. */
const INTERVALO_ENVIO_MS = 12_000;
/** Só o Capgo grava: aqui o intervalo é também o ritmo dos pontos do trajeto. */
const INTERVALO_SEM_BUFFER_MS = 2_000;

/**
 * No Android o mesmo valor dita o leitor de GPS do Capgo. Com o arquivo nativo
 * (um ponto a cada 2 s) a distância e a máxima não dependem dele; app antigo,
 * sem esse arquivo confiável, continua em 2 s.
 */
const intervaloEnvioMs = async (): Promise<number> =>
  (await telemetriaBuffer.suportaPausa()) ? INTERVALO_ENVIO_MS : INTERVALO_SEM_BUFFER_MS;

const anexarCallback = async (remota?: SessaoRemota | null) => {
  const minIntervalMs = await intervaloEnvioMs();
  await BackgroundGeolocation.start(
    {
      // Android: o nativo troca esta notificação pela da SPEC 074 (texto vivo + Parar).
      backgroundMessage: "Toque para abrir a gravação",
      backgroundTitle: "Gravando rolê",
      requestPermissions: false,
      stale: false,
      // Com sessão remota (comboio) o piloto parado também precisa dar sinal:
      // sem filtro de distância o SO continua entregando pontos.
      distanceFilter: remota ? 0 : 5,
      minIntervalMs,
      networkFallback: true,
      ...(remota
        ? {
            url: urlPontoNativo(remota.id),
            headers: { [HEADER_SESSAO]: remota.token },
          }
        : {}),
    },
    (location, error) => {
      if (error || !location) return;
      void aplicarLocalizacao(
        location.latitude,
        location.longitude,
        location.time ?? Date.now(),
        location.speed,
        location.accuracy,
      );
    },
  );
  callbackAnexado = true;
};

/** Cada pedido nativo tem limite: o Capgo repete o pedido sem fim quando a permissão não vem. */
const TIMEOUT_PERMISSAO_MS = 30_000;

const MSG_LOCALIZACAO =
  "Permita a localização com \"Usar localização precisa\" ligado nos ajustes do app.";
const MSG_BACKGROUND =
  "Precisamos da localização \"Permitir o tempo todo\" para compartilhar com a tela apagada.";
const MSG_NOTIFICACAO =
  "Permita as notificações: é por elas que você vê o rolê e para a gravação com a tela bloqueada.";

type StatusPermissoes = Awaited<ReturnType<typeof BackgroundGeolocation.checkPermissions>>;

const lerPermissoes = (): Promise<StatusPermissoes | null> =>
  comLimite(BackgroundGeolocation.checkPermissions(), 5_000).catch(() => null);

const localizacaoOk = (s: StatusPermissoes | null) => s?.location === "granted";
const backgroundOkStatus = (s: StatusPermissoes | null) => backgroundOk(s?.backgroundLocation);
const notificacaoOk = (s: StatusPermissoes | null) =>
  Capacitor.getPlatform() !== "android" || s?.notification === "granted";

/**
 * Pede uma permissão e confere o resultado. No Android o "location" do Capgo só
 * conta como concedido com aproximada E precisa; sem a precisa (ou com o pedido
 * negado de vez) o plugin repete o pedido para sempre e a promessa nunca volta.
 * Por isso: limite de tempo e, no fim, vale o que os ajustes dizem.
 */
const pedirPermissao = async (
  permissao: "location" | "backgroundLocation" | "notification",
  ok: (s: StatusPermissoes | null) => boolean,
): Promise<boolean> => {
  try {
    const r = await comLimite(
      BackgroundGeolocation.requestPermissions({ permissions: [permissao] }),
      TIMEOUT_PERMISSAO_MS,
    );
    if (ok(r)) return true;
  } catch {
    /* travou ou falhou: confere o estado real abaixo */
  }
  return ok(await lerPermissoes());
};

/**
 * SPEC 091 AP1: gravar com a tela ligada só pede localização "durante o uso"
 * (e notificação, que mantém o serviço vivo). O "o tempo todo" é opcional.
 */
const exigirBasico = async () => {
  // Já liberado nos ajustes: não chama o pedido nativo (é ele que pode travar).
  const atual = await lerPermissoes();
  if (localizacaoOk(atual) && notificacaoOk(atual)) return;

  if (!localizacaoOk(atual) && !(await pedirPermissao("location", localizacaoOk))) {
    throw new TelemetriaGpsErro("permissao_background", MSG_LOCALIZACAO);
  }
  if (!notificacaoOk(atual) && !(await pedirPermissao("notification", notificacaoOk))) {
    throw new TelemetriaGpsErro("permissao_background", MSG_NOTIFICACAO);
  }
};

/** Comboio com a tela apagada: aqui o "o tempo todo" é obrigatório. */
const exigirBackground = async () => {
  await exigirBasico();
  const atual = await lerPermissoes();
  if (backgroundOkStatus(atual)) return;
  if (!(await pedirPermissao("backgroundLocation", backgroundOkStatus))) {
    throw new TelemetriaGpsErro("permissao_background", MSG_BACKGROUND);
  }
};

const segundoPlanoLiberado = async (): Promise<boolean> =>
  backgroundOkStatus(await lerPermissoes());

const pontoDe = (
  coord: { lat: number; lng: number } | null,
): RoleTelemetriaCreate["pontoInicio"] => ({
  lat: coord?.lat ?? 0,
  lng: coord?.lng ?? 0,
  nome: "",
  endereco: "",
});

type AmostrasDoPasseio = Pick<RoleTelemetriaCreate, "amostras" | "amostrasTrecho">;

/**
 * Sem cache ou com erro, o passeio salva sem amostras: não há segunda chance.
 * Por isso, se o catálogo ainda não foi renovado nesta gravação, tenta uma
 * última vez antes de montar (o fim do passeio costuma ter sinal melhor).
 * Uma vez por encerramento: com pausas, `amostrasDoBuffer` roda por segmento.
 */
const garantirCatalogoNoFim = async (): Promise<void> => {
  if (catalogoRenovadoNaSessao) return;
  await comLimite(renovarCatalogo(), TIMEOUT_CATALOGO_STOP_MS).catch(() => false);
};

const amostrasDoBuffer = async (pontos: PontoGps[]): Promise<AmostrasDoPasseio> => {
  let catalogo: Awaited<ReturnType<typeof lerCacheConquistas>> = [];
  try {
    catalogo = await lerCacheConquistas();
  } catch {
    return { amostras: [] };
  }
  let amostras: NonNullable<RoleTelemetriaCreate["amostras"]> = [];
  let amostrasTrecho: NonNullable<RoleTelemetriaCreate["amostrasTrecho"]> = [];
  try {
    amostras = montarAmostrasConquista(pontos, catalogo);
  } catch {
    /* pino falhou: o trecho segue */
  }
  try {
    amostrasTrecho = montarAmostrasTrecho(pontos, catalogo);
  } catch {
    /* trecho falhou: o pino segue */
  }
  return amostrasTrecho.length > 0 ? { amostras, amostrasTrecho } : { amostras };
};

type ExtrasPausa = Pick<
  RoleTelemetriaCreate,
  "tempoPausadoSegundos" | "pausas" | "tracados"
>;

const montarDados = (
  sessao: SessaoTelemetriaLocal,
  encerradoEm: string,
  tracado: { polyline: string; velocidades: string },
  amostras: AmostrasDoPasseio,
  pausas: PausaLocal[] = [],
  extras: ExtrasPausa = {},
): RoleTelemetriaCreate => {
  // SPEC 088 Q2: com pausas, `tempoSegundos` é só o tempo ativo.
  const tempoSegundos =
    pausas.length > 0
      ? tempoAtivoSegundos(sessao.iniciadoEm, encerradoEm, pausas)
      : tempoParedeSegundos(sessao.iniciadoEm, encerradoEm);
  const ultimaPausa = pausas[pausas.length - 1];
  const fimReserva = ultimaPausa
    ? { lat: ultimaPausa.lat, lng: ultimaPausa.lng }
    : sessao.primeiro;
  return {
    ...(sessao.roleId ? { roleId: sessao.roleId } : {}),
    titulo: tituloPadraoTelemetria(encerradoEm),
    ...arredondarParaPost({
      velocidadeMaxKmh: sessao.velocidadeMaxKmh,
      velocidadeMediaKmh: velocidadeMediaKmh(
        sessao.somaVelocidadesKmh,
        sessao.quantidadeVelocidades,
      ),
      distanciaKm: sessao.distanciaKm,
      tempoSegundos,
      tempoMovimentoSegundos: sessao.tempoMovimentoSegundos,
    }),
    iniciadoEm: sessao.iniciadoEm,
    encerradoEm,
    pontoInicio: pontoDe(sessao.primeiro ?? sessao.ultimo),
    pontoFim: pontoDe(sessao.ultimo ?? fimReserva),
    tracado: tracado.polyline,
    tracadoVelocidades: tracado.velocidades,
    ...amostras,
    ...extras,
  };
};

/** Soma os agregados de duas sessões remotas (segmentos diferentes, sem ligar um ao outro). */
const somarAgregados = (
  a: AgregadosRemotos | null | undefined,
  b: AgregadosRemotos | null,
): AgregadosRemotos | null => {
  if (!a) return b;
  if (!b) return a;
  return {
    distanciaKm: a.distanciaKm + b.distanciaKm,
    velocidadeMaxKmh: Math.max(a.velocidadeMaxKmh, b.velocidadeMaxKmh),
    velocidadeAtualKmh: b.velocidadeAtualKmh,
    somaVelocidadesKmh: a.somaVelocidadesKmh + b.somaVelocidadesKmh,
    quantidadeVelocidades: a.quantidadeVelocidades + b.quantidadeVelocidades,
    tempoMovimentoSegundos: a.tempoMovimentoSegundos + b.tempoMovimentoSegundos,
    primeiro: a.primeiro ?? b.primeiro,
    ultimo: b.ultimo ?? a.ultimo,
  };
};

/**
 * SPEC 088: traçado por segmento, `tracado` legado concatenado (Q13) e
 * trechos A→B sem os cortados por pausa (Q8).
 */
const montarComPausas = async (
  pontos: PontoGps[],
  pausas: PausaLocal[],
): Promise<{
  tracado: { polyline: string; velocidades: string };
  amostras: AmostrasDoPasseio;
  extras: ExtrasPausa;
}> => {
  const segmentos = separarSegmentos(pontos, pausas);
  const tracados = segmentos
    .map(gerarTracado)
    .filter((t) => t.polyline.length > 0)
    .map((t) => ({ tracado: t.polyline, velocidades: t.velocidades }));
  const base = await amostrasDoBuffer(pontos);
  const porSegmento = (
    await Promise.all(segmentos.map((seg) => amostrasDoBuffer(seg)))
  ).flatMap((a) => a.amostrasTrecho ?? []);
  const amostrasTrecho = porSegmento
    .filter((a) => !trechoCortadoPorPausa(a, pausas))
    .slice(0, MAX_AMOSTRAS_TRECHO);
  return {
    tracado: concatenarTracados(tracados),
    amostras: amostrasTrecho.length > 0
      ? { amostras: base.amostras, amostrasTrecho }
      : { amostras: base.amostras },
    extras: { tracados },
  };
};

const limparBufferNativo = async () => {
  await telemetriaBuffer.parar();
  await telemetriaBuffer.limpar();
};

type OpcoesEncerrar = {
  encerradoEm?: string;
  paradoPelaNotificacao?: boolean;
  /** SPEC 088 Q5: bateu os 7 dias. */
  encerradoPorLimite?: boolean;
};

/** Caminho único de "Parar" (tela ou notificação): gera o resumo pendente. */
const encerrarSessao = async (
  sessao: SessaoPersistida,
  opcoes: OpcoesEncerrar = {},
): Promise<ResultadoStopTelemetria> => {
  try {
    await BackgroundGeolocation.stop();
  } catch (erro) {
    // Parado pela notificação (ou pausado: SPEC 088) o watcher já não roda.
    if (
      !opcoes.paradoPelaNotificacao &&
      !opcoes.encerradoPorLimite &&
      sessao.pausadoEm === null
    ) {
      throw erro;
    }
  } finally {
    callbackAnexado = false;
  }

  const pontosBuffer = juntarComCallback(await telemetriaBuffer.listar());
  const comBuffer = await incorporarBufferNaSessao(sessao, pontosBuffer);

  // PF2: as duas esperas de rede correm juntas (no máximo 5 s no total).
  const [agregados] = await Promise.all([
    comBuffer.remota != null ? buscarAgregadosRemotos(comBuffer.remota) : null,
    garantirCatalogoNoFim(),
  ]);
  const remoto = somarAgregados(comBuffer.agregadosAnteriores, agregados);

  // Limpeza no servidor: o resumo não espera por ela.
  if (comBuffer.remota) void encerrarSessaoRemota(comBuffer.remota);

  const estadoRemoto: EstadoCalculo | null = remoto
    ? {
        distanciaKm: remoto.distanciaKm,
        velocidadeMaxKmh: remoto.velocidadeMaxKmh,
        velocidadeAtualKmh: remoto.velocidadeAtualKmh,
        somaVelocidadesKmh: remoto.somaVelocidadesKmh,
        quantidadeVelocidades: remoto.quantidadeVelocidades,
        tempoMovimentoSegundos: remoto.tempoMovimentoSegundos,
        primeiro: remoto.primeiro ?? null,
        ultimo: remoto.ultimo ?? null,
        paradoDesde: null,
      }
    : null;

  const mesclada = aplicarEstado(
    comBuffer,
    mesclarComRemoto(estadoDe(comBuffer), estadoRemoto),
  );
  const encerradoEm = opcoes.encerradoEm ?? new Date().toISOString();
  const encerradoMs = Date.parse(encerradoEm);
  const local = paraSessao({ ...mesclada, ativa: false, remota: null });
  // Pausa aberta fecha no encerramento; pausa depois dele (limite) some.
  const pausas = fecharPausas(
    comBuffer.pausas.filter((p) => p.inicio < encerradoMs),
    encerradoMs,
  );
  let dados: RoleTelemetriaCreate;
  if (pausas.length === 0) {
    dados = montarDados(
      local,
      encerradoEm,
      gerarTracado(pontosBuffer),
      await amostrasDoBuffer(pontosBuffer),
    );
  } else {
    const montado = await montarComPausas(pontosBuffer, pausas);
    dados = montarDados(local, encerradoEm, montado.tracado, montado.amostras, pausas, {
      ...montado.extras,
      tempoPausadoSegundos: tempoPausadoSegundos(encerradoEm, pausas),
      pausas: pausasParaPost(pausas, encerradoMs),
    });
  }
  await gravarResumo({
    dados,
    ...(opcoes.paradoPelaNotificacao ? { paradoPelaNotificacao: true } : {}),
    ...(opcoes.encerradoPorLimite ? { encerradoPorLimite: true } : {}),
  });
  await gravarSessao(null);
  publicarEstado(null);
  limparPontosCallback();
  await limparBufferNativo();
  return { sessao: local, encerradoEm, dados };
};

// ------------------------------------------------------------ SPEC 088

/** QA (PZ4): `localStorage["rolemoto.debug.lembretePausaMs"]` encurta o lembrete. */
const lembretePausaMs = (): number => {
  try {
    const debug = Number(localStorage.getItem("rolemoto.debug.lembretePausaMs"));
    if (Number.isFinite(debug) && debug >= 10_000) return debug;
  } catch {
    /* sem storage */
  }
  return LEMBRETE_PAUSA_MS;
};

/** §5.4: o grupo vê "Pausado". Best-effort: a 1ª posição depois de retomar já limpa. */
const avisarComboioPausa = async (roleId: string | null | undefined, pausado: boolean) => {
  if (!roleId) return;
  try {
    const tokenAuth = await auth.currentUser?.getIdToken();
    if (!tokenAuth) return;
    await comLimite(
      fetch(`${functionsApiUrl}/roles/${encodeURIComponent(roleId)}/comboio/pausa`, {
        method: "POST",
        headers: {
          Authorization: `Bearer ${tokenAuth}`,
          "Content-Type": "application/json",
        },
        body: JSON.stringify({ pausado }),
      }),
      TIMEOUT_SESSAO_MS,
    );
  } catch {
    /* sem rede: o comboio mostra "sem sinal" até voltar */
  }
};

/**
 * Pausa no estado do JS. O GPS (Capgo e buffer) já foi parado por quem chama.
 * Fecha a sessão remota do segmento guardando os agregados dela (Q4).
 */
const aplicarPausa = async (
  sessao: SessaoPersistida,
  emMs: number,
): Promise<SessaoPersistida> => {
  const pontos = juntarComCallback(await telemetriaBuffer.listar()).filter((p) => p.t <= emMs);
  const comBuffer = await incorporarBufferNaSessao(sessao, pontos);
  let agregadosAnteriores = comBuffer.agregadosAnteriores ?? null;
  if (comBuffer.remota) {
    agregadosAnteriores = somarAgregados(
      agregadosAnteriores,
      await buscarAgregadosRemotos(comBuffer.remota),
    );
    void encerrarSessaoRemota(comBuffer.remota);
  }
  const ultimoPonto = pontos.length > 0 ? pontos[pontos.length - 1] : null;
  const pausada = pausarEstado(
    { ...comBuffer, remota: null, remotaPendente: false, agregadosAnteriores },
    emMs,
    ultimoPonto ?? comBuffer.ultimo,
  );
  await gravarSessao(pausada);
  publicarEstado(pausada);
  void avisarComboioPausa(pausada.roleId, true);
  return pausada;
};

let processandoPausa: Promise<void> | null = null;

/** "Pausar" pela notificação (Android): o nativo já parou o GPS; o JS registra. */
const processarPausaPendente = (): Promise<void> => {
  processandoPausa ??= (async () => {
    const pendente = await telemetriaBuffer.pausaPendente();
    if (!pendente.pausa) return;
    const sessao = await lerSessao();
    if (sessao?.ativa && sessao.pausadoEm === null) {
      callbackAnexado = false;
      await aplicarPausa(sessao, pendente.pausadoEmMs ?? Date.now());
    }
    await telemetriaBuffer.limparPausaPendente();
  })().finally(() => {
    processandoPausa = null;
  });
  return processandoPausa;
};

let ultimaTentativaRemotaMs = 0;
let abrindoRemota = false;

/**
 * Q16: retomou sem rede. Com o primeiro ponto depois que a rede volta, abre a
 * sessão remota e reinicia o watcher com a url (o Capgo não troca a url de um
 * watcher vivo). O buffer nativo segue gravando no meio.
 */
const retentarSessaoRemotaSePreciso = (sessao: SessaoPersistida) => {
  if (!sessao.remotaPendente || abrindoRemota) return;
  if (typeof navigator !== "undefined" && navigator.onLine === false) return;
  if (Date.now() - ultimaTentativaRemotaMs < RETENTAR_CATALOGO_MS) return;
  abrindoRemota = true;
  ultimaTentativaRemotaMs = Date.now();
  void (async () => {
    try {
      const remota = await abrirSessaoRemota(sessao.roleId ?? null);
      if (!remota) return;
      const atual = await lerSessao();
      if (!atual?.ativa || atual.pausadoEm !== null) {
        await encerrarSessaoRemota(remota);
        return;
      }
      await gravarSessao({ ...atual, remota, remotaPendente: false });
      try {
        await BackgroundGeolocation.stop();
      } catch {
        /* já parado */
      }
      callbackAnexado = false;
      await anexarCallback(remota);
    } catch {
      /* tenta de novo no próximo ponto */
    } finally {
      abrindoRemota = false;
    }
  })();
};

/** Q4/Q5: passou dos 7 dias corridos → vira resumo pendente sozinha. */
const encerrarSeExpirou = async (sessao: SessaoPersistida): Promise<boolean> => {
  if (!gravacaoExpirou(sessao.iniciadoEm, Date.now())) return false;
  await telemetriaBuffer.encerrarNotificacao();
  const limite = new Date(Date.parse(sessao.iniciadoEm) + LIMITE_GRAVACAO_MS).toISOString();
  await encerrarSessao(sessao, { encerradoEm: limite, encerradoPorLimite: true });
  return true;
};

let processandoParada: Promise<boolean> | null = null;

/**
 * SPEC 074 NT5: "Sim, parar" na notificação (Android) encerra no nativo e deixa
 * a parada pendente. Aqui o JS fecha a sessão pelo mesmo caminho do botão
 * Parar. `true` se havia sessão ativa e ela virou resumo pendente.
 */
const processarParadaPendente = (): Promise<boolean> => {
  processandoParada ??= (async () => {
    const parada = await telemetriaBuffer.paradaPendente();
    if (!parada.parada) return false;
    const sessao = await lerSessao();
    let encerrou = false;
    if (sessao?.ativa) {
      await encerrarSessao(sessao, {
        encerradoEm: new Date(parada.paradoEmMs ?? Date.now()).toISOString(),
        paradoPelaNotificacao: true,
      });
      encerrou = true;
    }
    await telemetriaBuffer.limparParadaPendente();
    return encerrou;
  })().finally(() => {
    processandoParada = null;
  });
  return processandoParada;
};

export const nativeAdapter: TelemetriaGpsAdapter = {
  isNative: () => true,

  exigirPermissoes: exigirBackground,

  segundoPlanoLiberado,

  /** Pede o "o tempo todo". No Android abre os ajustes do app; devolve se foi liberado. */
  pedirSegundoPlano: async () => {
    try {
      await exigirBackground();
      return true;
    } catch {
      return false;
    }
  },

  pedirPermissoes: async () => {
    try {
      await exigirBackground();
      return true;
    } catch {
      return false;
    }
  },

  getSession: async () => {
    try {
      await processarPausaPendente();
    } catch {
      /* aplica na próxima abertura */
    }
    try {
      await processarParadaPendente();
    } catch {
      /* sem resumo agora: tenta de novo na próxima abertura */
    }
    const sessao = await lerSessao();
    if (!sessao?.ativa) {
      publicarEstado(null);
      return null;
    }
    try {
      if (await encerrarSeExpirou(sessao)) return null;
    } catch {
      /* segue gravando; tenta de novo na próxima abertura */
    }
    const comBuffer = await incorporarBufferNaSessao(sessao);
    await gravarSessao(comBuffer);
    publicarEstado(comBuffer);
    // Android: refaz a notificação de pausa (reinício). iOS: não liga o GPS pausado.
    await telemetriaBuffer.garantir();
    if (comBuffer.pausadoEm !== null) return paraSessao(comBuffer);
    if (!callbackAnexado) {
      try {
        await anexarCallback(comBuffer.remota);
      } catch {
        return paraSessao(comBuffer);
      }
    }
    return paraSessao(comBuffer);
  },

  getResumoPendente: lerResumo,

  salvarResumoPendente: salvarResumoMantendoMarcador,

  start: async (opcoes) => {
    const roleId = opcoes?.roleId?.trim() || null;
    await processarParadaPendente().catch(() => false);
    const atual = await lerSessao();
    if (atual?.ativa) {
      throw new TelemetriaGpsErro(
        "sessao_ativa",
        "Finalize a gravação atual antes de iniciar outro passeio.",
      );
    }

    if (await telemetriaBuffer.economiaAfetaGps()) {
      throw new TelemetriaGpsErro(
        "economia_bateria",
        "A economia de bateria desliga o GPS com a tela apagada. Desative para gravar a velocidade do rolê.",
      );
    }

    await exigirBasico();
    limparPontosCallback();
    iniciarRenovacaoCatalogo();

    const iniciado: SessaoPersistida = {
      ...estadoCalculoInicial(),
      ...lerEstadoPausa({}),
      agregadosAnteriores: null,
      remotaPendente: false,
      sessaoId: novoSessaoId(),
      iniciadoEm: new Date().toISOString(),
      ativa: true,
      remota: null,
      roleId,
    };
    await gravarSessao(iniciado);

    try {
      await telemetriaBuffer.iniciar(Date.parse(iniciado.iniciadoEm));
    } catch (erro) {
      await limparBufferNativo();
      await gravarSessao(null);
      throw erro;
    }

    // O Capgo recusa um segundo start (ALREADY_STARTED): a url tem de ir no
    // primeiro. O buffer nativo já grava enquanto a sessão remota abre (≤ 5 s).
    const remota = await abrirSessaoRemota(roleId);
    const comRemota: SessaoPersistida = {
      ...((await lerSessao()) ?? iniciado),
      remota,
    };
    await gravarSessao(comRemota);

    try {
      await anexarCallback(remota);
    } catch (erro) {
      if (remota) await encerrarSessaoRemota(remota);
      await limparBufferNativo();
      await gravarSessao(null);
      throw erro;
    }

    publicarEstado(comRemota);
    return paraSessao(comRemota);
  },

  pausar: async () => {
    await processarPausaPendente().catch(() => undefined);
    const sessao = await lerSessao();
    if (!sessao?.ativa) {
      throw new TelemetriaGpsErro("sem_sessao", "Nenhuma gravação ativa.");
    }
    if (sessao.pausadoEm !== null) return paraSessao(sessao);
    const agora = Date.now();
    try {
      // Q1/Q11: desliga o GPS de verdade (some o FGS no Android e a barra azul no iOS).
      await BackgroundGeolocation.stop();
    } catch {
      /* watcher já parado */
    } finally {
      callbackAnexado = false;
    }
    await telemetriaBuffer.pausar(agora, lembretePausaMs());
    return paraSessao(await aplicarPausa(sessao, agora));
  },

  retomar: async () => {
    await processarPausaPendente().catch(() => undefined);
    const sessao = await lerSessao();
    if (!sessao?.ativa) {
      throw new TelemetriaGpsErro("sem_sessao", "Nenhuma gravação ativa.");
    }
    if (await encerrarSeExpirou(sessao)) return null;
    if (sessao.pausadoEm === null) return paraSessao(sessao);

    // Q16: permissão revogada na pausa → o mesmo aviso do play.
    await exigirBasico();
    iniciarRenovacaoCatalogo();
    const agora = Date.now();
    const retomada: SessaoPersistida = {
      ...retomarEstado(sessao, agora),
      remota: null,
      remotaPendente: false,
    };
    await gravarSessao(retomada);
    await telemetriaBuffer.retomar(agora);

    const remota = await abrirSessaoRemota(retomada.roleId ?? null);
    const comRemota: SessaoPersistida = {
      ...((await lerSessao()) ?? retomada),
      remota,
      remotaPendente: remota === null,
    };
    await gravarSessao(comRemota);
    try {
      await anexarCallback(remota);
    } catch (erro) {
      // Sem o watcher: volta a pausar para não fingir que está gravando.
      if (remota) await encerrarSessaoRemota(remota);
      await telemetriaBuffer.pausar(agora, lembretePausaMs());
      await gravarSessao({ ...comRemota, ...pausarEstado(comRemota, agora, comRemota.ultimo), remota: null });
      throw erro;
    }
    publicarEstado(comRemota);
    return paraSessao(comRemota);
  },

  suportaPausa: () => telemetriaBuffer.suportaPausa(),

  onPausaExterna: (ouvinte) =>
    telemetriaBuffer.onPausa(() => {
      void processarPausaPendente()
        .catch(() => undefined)
        .then(() => ouvinte(true));
    }),

  stop: async (): Promise<ResultadoStopTelemetria> => {
    await processarPausaPendente().catch(() => undefined);
    await processarParadaPendente();
    const sessao = await lerSessao();
    if (!sessao?.ativa) {
      throw new TelemetriaGpsErro("sem_sessao", "Nenhuma gravação ativa.");
    }
    await telemetriaBuffer.encerrarNotificacao();
    return encerrarSessao(sessao);
  },

  limparResumoPendente: async () => {
    await gravarResumo(null);
    limparPontosCallback();
    await limparBufferNativo();
  },

  abrirAjustes: async () => {
    await BackgroundGeolocation.openSettings();
  },

  economiaAfetaGps: () => telemetriaBuffer.economiaAfetaGps(),

  abrirAjustesEconomia: async () => {
    await telemetriaBuffer.abrirAjustesEconomia();
  },

  onParadaExterna: (ouvinte) => telemetriaBuffer.onParada(() => ouvinte()),

  definirContextoGravacao: (contexto) =>
    telemetriaBuffer.definirContextoGravacao(contexto),
};
