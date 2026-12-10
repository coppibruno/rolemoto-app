import { BackgroundGeolocation } from "@capgo/background-geolocation";
import { Capacitor } from "@capacitor/core";
import { Preferences } from "@capacitor/preferences";
import type {
  RoleTelemetriaCreate,
  SessaoTelemetriaLocal,
} from "@/types/role-telemetria";
import { auth, functionsApiUrl } from "@/lib/firebase";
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
import { montarAmostrasTrecho } from "./amostras-trecho";
import { atualizarCacheConquistas, lerCacheConquistas } from "./cache-conquistas";
import { telemetriaBuffer } from "./telemetria-buffer";
import { gerarTracado } from "./tracado";
import {
  TelemetriaGpsErro,
  type ResultadoStopTelemetria,
  type ResumoTelemetriaPendente,
  type TelemetriaGpsAdapter,
} from "./telemetria-gps.adapter";

const KEY_SESSAO = "rolemoto.telemetria.sessao";
const KEY_RESUMO = "rolemoto.telemetria.resumo";
const HEADER_SESSAO = "X-Rolemoto-Sessao-Token";
const TIMEOUT_SESSAO_MS = 5_000;

type SessaoRemota = {
  id: string;
  token: string;
  iniciadoEm: string;
};

type SessaoPersistida = SessaoTelemetriaLocal & {
  ativa: boolean;
  paradoDesde: number | null;
  velocidadeAtualKmh: number;
  velocidadesRecentesKmh?: number[];
  remota?: SessaoRemota | null;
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

const comTimeout = <T>(promessa: Promise<T>, ms: number): Promise<T> =>
  new Promise((resolve, reject) => {
    const id = setTimeout(() => reject(new Error("timeout")), ms);
    promessa.then(
      (valor) => {
        clearTimeout(id);
        resolve(valor);
      },
      (erro) => {
        clearTimeout(id);
        reject(erro);
      },
    );
  });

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
});

const lerSessao = async (): Promise<SessaoPersistida | null> => {
  if (memoria) return memoria;
  const { value } = await Preferences.get({ key: KEY_SESSAO });
  if (!value) return null;
  memoria = JSON.parse(value) as SessaoPersistida;
  return memoria;
};

const gravarSessao = async (sessao: SessaoPersistida | null) => {
  memoria = sessao;
  if (!sessao) {
    await Preferences.remove({ key: KEY_SESSAO });
    return;
  }
  await Preferences.set({ key: KEY_SESSAO, value: JSON.stringify(sessao) });
};

const lerResumo = async (): Promise<ResumoTelemetriaPendente | null> => {
  const { value } = await Preferences.get({ key: KEY_RESUMO });
  if (!value) return null;
  const bruto = JSON.parse(value) as ResumoTelemetriaPendente & {
    roleId?: string;
  };
  if (!bruto.dados?.pontoInicio || !bruto.dados?.pontoFim) {
    return null;
  }
  return bruto.paradoPelaNotificacao === true
    ? { dados: bruto.dados, paradoPelaNotificacao: true }
    : { dados: bruto.dados };
};

const gravarResumo = async (resumo: ResumoTelemetriaPendente | null) => {
  if (!resumo) {
    await Preferences.remove({ key: KEY_RESUMO });
    return;
  }
  await Preferences.set({ key: KEY_RESUMO, value: JSON.stringify(resumo) });
};

/** Revisão/edição do mesmo passeio mantém o marcador da SPEC 074. */
const salvarResumoMantendoMarcador = async (
  resumo: ResumoTelemetriaPendente,
) => {
  if (resumo.paradoPelaNotificacao === undefined) {
    const atual = await lerResumo().catch(() => null);
    if (
      atual?.paradoPelaNotificacao &&
      atual.dados.iniciadoEm === resumo.dados.iniciadoEm
    ) {
      await gravarResumo({ ...resumo, paradoPelaNotificacao: true });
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
  return aplicarEstado(sessao, incorporarBuffer(estadoDe(sessao), pontos));
};

const aplicarLocalizacao = async (
  lat: number,
  lng: number,
  t: number,
  speed: number | null,
  accuracy: number,
) => {
  const sessao = await lerSessao();
  if (!sessao?.ativa) return;
  const ponto: PontoGps = { lat, lng, t, speed, accuracy };
  pontosDoCallback.push(ponto);
  retentarCatalogoSePreciso();
  const proximo = aplicarPonto(estadoDe(sessao), ponto);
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
    return await comTimeout(abrirSessaoRemotaInterno(roleId), TIMEOUT_SESSAO_MS);
  } catch {
    return null;
  }
};

const buscarAgregadosRemotos = async (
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
  const tokenAuth = await auth.currentUser?.getIdToken();
  if (!tokenAuth) return;
  try {
    await fetch(`${functionsApiUrl}/telemetria/sessao/${remota.id}`, {
      method: "DELETE",
      headers: { Authorization: `Bearer ${tokenAuth}` },
    });
  } catch {
    /* best-effort */
  }
};

const anexarCallback = async (remota?: SessaoRemota | null) => {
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
      minIntervalMs: 2000,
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
  comTimeout(BackgroundGeolocation.checkPermissions(), 5_000).catch(() => null);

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
    const r = await comTimeout(
      BackgroundGeolocation.requestPermissions({ permissions: [permissao] }),
      TIMEOUT_PERMISSAO_MS,
    );
    if (ok(r)) return true;
  } catch {
    /* travou ou falhou: confere o estado real abaixo */
  }
  return ok(await lerPermissoes());
};

const exigirBackground = async () => {
  // Já liberado nos ajustes: não chama o pedido nativo (é ele que pode travar).
  const atual = await lerPermissoes();
  if (localizacaoOk(atual) && backgroundOkStatus(atual) && notificacaoOk(atual)) return;

  if (!localizacaoOk(atual) && !(await pedirPermissao("location", localizacaoOk))) {
    throw new TelemetriaGpsErro("permissao_background", MSG_LOCALIZACAO);
  }
  if (
    !backgroundOkStatus(atual) &&
    !(await pedirPermissao("backgroundLocation", backgroundOkStatus))
  ) {
    throw new TelemetriaGpsErro("permissao_background", MSG_BACKGROUND);
  }
  if (!notificacaoOk(atual) && !(await pedirPermissao("notification", notificacaoOk))) {
    throw new TelemetriaGpsErro("permissao_background", MSG_NOTIFICACAO);
  }
};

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
 */
const amostrasDoBuffer = async (pontos: PontoGps[]): Promise<AmostrasDoPasseio> => {
  if (!catalogoRenovadoNaSessao) {
    await comTimeout(renovarCatalogo(), TIMEOUT_CATALOGO_STOP_MS).catch(() => false);
  }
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

const montarDados = (
  sessao: SessaoTelemetriaLocal,
  encerradoEm: string,
  tracado: { polyline: string; velocidades: string },
  amostras: AmostrasDoPasseio,
): RoleTelemetriaCreate => {
  const tempoSegundos = tempoParedeSegundos(sessao.iniciadoEm, encerradoEm);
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
    pontoFim: pontoDe(sessao.ultimo ?? sessao.primeiro),
    tracado: tracado.polyline,
    tracadoVelocidades: tracado.velocidades,
    ...amostras,
  };
};

const limparBufferNativo = async () => {
  await telemetriaBuffer.parar();
  await telemetriaBuffer.limpar();
};

type OpcoesEncerrar = {
  encerradoEm?: string;
  paradoPelaNotificacao?: boolean;
};

/** Caminho único de "Parar" (tela ou notificação): gera o resumo pendente. */
const encerrarSessao = async (
  sessao: SessaoPersistida,
  opcoes: OpcoesEncerrar = {},
): Promise<ResultadoStopTelemetria> => {
  try {
    await BackgroundGeolocation.stop();
  } catch (erro) {
    // Parado pela notificação o nativo já encerrou o watcher.
    if (!opcoes.paradoPelaNotificacao) throw erro;
  } finally {
    callbackAnexado = false;
  }

  const pontosBuffer = juntarComCallback(await telemetriaBuffer.listar());
  const comBuffer = await incorporarBufferNaSessao(sessao, pontosBuffer);

  const remoto =
    comBuffer.remota != null
      ? await buscarAgregadosRemotos(comBuffer.remota)
      : null;

  if (comBuffer.remota) {
    await encerrarSessaoRemota(comBuffer.remota);
  }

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
  const local = paraSessao({ ...mesclada, ativa: false, remota: null });
  const dados = montarDados(
    local,
    encerradoEm,
    gerarTracado(pontosBuffer),
    await amostrasDoBuffer(pontosBuffer),
  );
  await gravarResumo(
    opcoes.paradoPelaNotificacao
      ? { dados, paradoPelaNotificacao: true }
      : { dados },
  );
  await gravarSessao(null);
  limparPontosCallback();
  await limparBufferNativo();
  return { sessao: local, encerradoEm, dados };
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
      await processarParadaPendente();
    } catch {
      /* sem resumo agora: tenta de novo na próxima abertura */
    }
    const sessao = await lerSessao();
    if (!sessao?.ativa) return null;
    const comBuffer = await incorporarBufferNaSessao(sessao);
    await gravarSessao(comBuffer);
    await telemetriaBuffer.garantir();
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

    await exigirBackground();
    limparPontosCallback();
    iniciarRenovacaoCatalogo();

    const iniciado: SessaoPersistida = {
      ...estadoCalculoInicial(),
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

    return paraSessao(comRemota);
  },

  stop: async (): Promise<ResultadoStopTelemetria> => {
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
