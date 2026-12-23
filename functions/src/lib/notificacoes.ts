import type {BatchResponse, MulticastMessage} from "firebase-admin/messaging";
import { adminMessaging } from "./firebase-admin";
import {
  contadorDiarioRepository,
  dispositivoRepository,
  notificacaoInboxRepository,
  usuarioRepository,
} from "../repositories";
import {chaveAvisoAlbum, entregaDoAlbum} from "./album-evento";
import {ymdSaoPaulo} from "./quando";
import {payloadParaInbox} from "./notificacao-inbox";
import { origemApp } from "./origem";
import { erroDe, log } from "./log";
import type { PlataformaDispositivo } from "../types/dispositivo";
import type {
  AlvoLembrete,
  AntecedenciaLembrete,
  PayloadLembrete,
} from "../types/lembrete";
import type {SubtipoNotificacaoVinculo} from "../types/vinculo-mochilinha";

export type TipoPush =
  | "pedido_vaga"
  | "entrada_role"
  | "aceite_vaga"
  | "lembrete_role"
  | "lembrete_evento"
  | "cancelamento_role"
  | "evento_alterado"
  | "role_ao_vivo"
  | "comboio_afastado"
  | "story_local"
  | "story_compartilhado"
  | "novo_seguidor"
  | "convite_evento"
  | "album_evento"
  | "comentario_foto"
  | "comentario_atividade"
  | "resposta_comentario"
  | "curtida_comentario"
  | "vinculo_mochilinha"
  | "convite_motoclube"
  | "role_motoclube"
  | "evento_motoclube"
  | "pedido_evento"
  | "resposta_evento"
  | "sos"
  | "sos_resposta"
  | "organizador"
  | "relampago_marcado"
  | "relampago_perto"
  | "relampago_cheguei"
  | "mensagem"
  | "marketplace_mensagem"
  | "marketplace_aprovado"
  | "marketplace_recusado"
  | "marketplace_expirando"
  | "marketplace_analise_admin"
  | "clube_aviso"
  | "clube_mensagem"
  | "clube_solicitacao"
  | "clube_solicitacao_aprovada";

type PayloadPush = {
  tipo: TipoPush;
  title: string;
  body: string;
  url: string;
  roleId: string;
  localId: string;
  eventoId: string;
  /** Quem gerou a ação; avatar na inbox. */
  atorUid?: string | null;
  /** SPEC 086 — mesma `tag` substitui a notificação anterior na bandeja. */
  tag?: string;
  clubeId?: string;
  mensagemId?: string;
  /** Só grava na caixa de notificações, sem push (ex.: 2º álbum do dia, SPEC 092 AM16). */
  somenteInbox?: boolean;
};

const COPY = {
  pedido_vaga: "Um motociclista solicitou vaga para um rolê",
  entrada_role: "Um piloto entrou no rolê",
  aceite_vaga: "O organizador aceitou você no rolê",
} as const;

/** Título do lembrete. 24 h = “amanhã”; 2 h diz as horas. Sem o aviso de 1 h. */
export const tituloLembrete = (
  alvo: AlvoLembrete,
  antecedencia: AntecedenciaLembrete,
): string => {
  if (alvo === "evento") {
    return antecedencia === "24h" ?
      "Tem evento amanhã" :
      "Seu evento começa em 2 horas";
  }
  return antecedencia === "24h" ?
    "Seu rolê é amanhã" :
    "Seu rolê começa em 2 horas";
};

const CANAL_NATIVO = "rolemoto_push";
/** SPEC 073 — canal Android de alta importância para o push `sos`. */
const CANAL_SOS = "sos";
/** SPEC 079 — canal Android com a sirene (volume de alarme); só apps novos o criam. */
const CANAL_SOS_ALERTA = "sos_alerta_v2";
const SOM_SIRENE_IOS = "sirene.caf";

/** SPEC 079 §4 — canal e som do push `sos` por dispositivo. */
export type VarianteSos = {
  /** Canal Android. */
  canal: typeof CANAL_SOS | typeof CANAL_SOS_ALERTA;
  /** Som no iOS (`sirene.caf` ou `default`). */
  somIos: typeof SOM_SIRENE_IOS | "default";
  /** `true` só no `sos_alerta`: o payload não manda `sound`, o canal define. */
  sirene: boolean;
  /** `true`: push só com `data` — o app (serviço nativo) monta a notificação como alarme. */
  somenteDados: boolean;
};

export const varianteSos = (
  dispositivoSirene: boolean | undefined,
  usuarioSosSirene: boolean | undefined,
  dispositivoSireneNativa?: boolean,
): VarianteSos => {
  const sirene = dispositivoSirene === true && usuarioSosSirene !== false;
  return sirene ?
    {
      canal: CANAL_SOS_ALERTA,
      somIos: SOM_SIRENE_IOS,
      sirene: true,
      somenteDados: dispositivoSireneNativa === true,
    } :
    {canal: CANAL_SOS, somIos: "default", sirene: false, somenteDados: false};
};

const CODIGOS_TOKEN_INVALIDO = new Set([
  "messaging/registration-token-not-registered",
  "messaging/invalid-registration-token",
]);

/** Resultado do envio — DELETE/cancelamento audita sem falhar o domínio. */
export type ResultadoPush = {
  uid: string;
  tokens: number;
  sucesso: number;
  falha: number;
  erros: string[];
  ignoradoEmulator: boolean;
};

const resultadoVazio = (
  uid: string,
  parcial: Partial<ResultadoPush> = {},
): ResultadoPush => ({
  uid,
  tokens: 0,
  sucesso: 0,
  falha: 0,
  erros: [],
  ignoradoEmulator: false,
  ...parcial,
});

const ehNativo = (plataforma: PlataformaDispositivo): boolean =>
  plataforma === "android" || plataforma === "ios";

type ContextoPush = {
  uid: string;
  tipo: TipoPush;
  roleId: string;
  plataforma: "web" | "nativo";
};

const processarResposta = async (
  tokens: string[],
  resposta: BatchResponse,
  contexto: ContextoPush,
): Promise<{sucesso: number; falha: number; erros: string[]}> => {
  const invalidos: string[] = [];
  const erros: string[] = [];
  resposta.responses.forEach((resultado, indice) => {
    if (resultado.success) {
      return;
    }
    const codigo = resultado.error?.code ?? "desconhecido";
    erros.push(codigo);
    if (CODIGOS_TOKEN_INVALIDO.has(codigo)) {
      invalidos.push(tokens[indice]);
      log.warn("Push", "Token inválido removido", {
        ...contexto,
        codigo,
      });
      return;
    }
    log.warn("Push", "Falha FCM em token", {
      ...contexto,
      codigo,
      mensagem: resultado.error?.message,
    });
  });

  if (invalidos.length > 0) {
    log.warn("Push", "Removendo tokens inválidos", {
      ...contexto,
      removidos: invalidos.length,
    });
  }

  await Promise.all(
    invalidos.map((token) => dispositivoRepository.removerPorToken(token)),
  );

  log.info("Push", "Envio concluído", {
    ...contexto,
    sucesso: resposta.successCount,
    falha: resposta.failureCount,
    tokensRemovidos: invalidos.length,
  });

  return {
    sucesso: resposta.successCount,
    falha: resposta.failureCount,
    erros,
  };
};

const mensagemWeb = (
  tokens: string[],
  payload: PayloadPush,
  icon: string,
): MulticastMessage => ({
  tokens,
  data: {
    tipo: payload.tipo,
    url: payload.url,
    roleId: payload.roleId,
    localId: payload.localId,
    eventoId: payload.eventoId,
    title: payload.title,
    body: payload.body,
    icon,
    ...(payload.tag ? {tag: payload.tag} : {}),
    ...(payload.clubeId ? {clubeId: payload.clubeId, mensagemId: payload.mensagemId ?? ""} : {}),
  },
  webpush: {
    headers: {
      Urgency: "high",
      TTL: "86400",
    },
  },
});

export const mensagemNativa = (
  tokens: string[],
  payload: PayloadPush,
  variante: VarianteSos = varianteSos(false, false),
): MulticastMessage => ({
  tokens,
  // Só dados: o FCM desenha a notificação no volume de notificação (pode estar mudo) e,
  // com o app aberto, nem desenha. O serviço nativo do app monta o alarme sempre.
  ...(variante.somenteDados ? {} : {
    notification: {
      title: payload.title,
      body: payload.body,
    },
  }),
  data: {
    tipo: payload.tipo,
    url: payload.url,
    roleId: payload.roleId,
    localId: payload.localId,
    eventoId: payload.eventoId,
    title: payload.title,
    body: payload.body,
    ...(payload.clubeId ? {clubeId: payload.clubeId, mensagemId: payload.mensagemId ?? ""} : {}),
    ...(variante.somenteDados ? {alertaNativo: "1"} : {}),
  },
  android: variante.somenteDados ? {priority: "high", ttl: 10 * 60 * 1000} : {
    priority: "high",
    notification: {
      // SPEC 073: canal `sos` (importância máxima, com som) criado no app.
      // SPEC 079: `sos_alerta` define a sirene; o payload não manda `sound`.
      channelId: payload.tipo === "sos" ? variante.canal : CANAL_NATIVO,
      ...(payload.tag ? {tag: payload.tag} : {}),
      ...(payload.tipo === "sos" ?
        {priority: "max" as const, ...(variante.sirene ? {} : {defaultSound: true})} :
        {}),
    },
  },
  apns: {
    ...(payload.tipo === "sos" ? {headers: {"apns-priority": "10"}} : {}),
    ...(payload.tag ? {headers: {"apns-collapse-id": payload.tag.slice(0, 64)}} : {}),
    payload: {
      aps: {
        sound: payload.tipo === "sos" ? variante.somIos : "default",
        // SPEC 073: fura o resumo/foco do iOS (alerta crítico exige a Apple; não entra).
        ...(payload.tipo === "sos" ? {"interruption-level": "time-sensitive"} : {}),
      },
    },
  },
});

/** SPEC 079 — falha ao ler = sirene ligada (padrão); o SOS nunca deixa de sair. */
const preferenciaSosSirene = async (uid: string): Promise<boolean> => {
  try {
    const usuario = await usuarioRepository.buscarPorId(uid);
    return usuario?.sosSirene !== false;
  } catch {
    return true;
  }
};

const registrarInbox = async (uid: string, payload: PayloadPush): Promise<void> => {
  const dados = payloadParaInbox(uid, payload);
  if (!dados) {
    return;
  }
  try {
    await notificacaoInboxRepository.criar(dados);
  } catch (error) {
    log.warn("Push", "Falha ao gravar inbox", {
      uid,
      tipo: payload.tipo,
      ...erroDe(error),
    });
  }
};

const enviar = async (
  uid: string,
  payload: PayloadPush,
): Promise<ResultadoPush> => {
  const contexto = {
    uid,
    tipo: payload.tipo,
    roleId: payload.roleId,
  };

  await registrarInbox(uid, payload);
  if (payload.somenteInbox) {
    return resultadoVazio(uid);
  }

  try {
    const dispositivos = await dispositivoRepository.listarPorUid(uid);
    if (dispositivos.length === 0) {
      log.warn("Push", "0 tokens FCM — push não enviado", contexto);
      return resultadoVazio(uid);
    }

    // Emulator aponta ao FCM de produção — lista tokens p/ diagnóstico, sem disparar.
    if (process.env.FUNCTIONS_EMULATOR === "true") {
      log.info("Push", "Ignorado no emulator", {
        ...contexto,
        tokens: dispositivos.length,
      });
      return resultadoVazio(uid, {
        tokens: dispositivos.length,
        ignoradoEmulator: true,
      });
    }

    const webTokens = dispositivos
      .filter((item) => item.plataforma === "web")
      .map((item) => item.token);
    const nativoTokens = dispositivos
      .filter((item) => ehNativo(item.plataforma))
      .map((item) => item.token);

    log.info("Push", "Iniciando envio", {
      ...contexto,
      tokens: dispositivos.length,
      web: webTokens.length,
      nativo: nativoTokens.length,
    });

    const origem = origemApp();
    const icon = origem ? `${origem}/icons/icon-192.png` : "";

    const parciais: Array<{sucesso: number; falha: number; erros: string[]}> = [];

    if (webTokens.length > 0) {
      const ctxWeb: ContextoPush = {...contexto, plataforma: "web"};
      // Só `data`: com `webpush.notification` o Chrome engole o push se o PWA
      // estiver aberto em segundo plano (nem SW nem onMessage desenham o card).
      const resposta = await adminMessaging.sendEachForMulticast(
        mensagemWeb(webTokens, payload, icon),
      );
      parciais.push(await processarResposta(webTokens, resposta, ctxWeb));
    }

    if (nativoTokens.length > 0) {
      const ctxNativo: ContextoPush = {...contexto, plataforma: "nativo"};
      // SPEC 079: no `sos`, cada dispositivo pode ter canal/som diferente → um envio por variante.
      const grupos = new Map<string, {variante: VarianteSos; tokens: string[]}>();
      if (payload.tipo === "sos") {
        const sosSirene = await preferenciaSosSirene(uid);
        for (const item of dispositivos.filter((d) => ehNativo(d.plataforma))) {
          const variante = varianteSos(item.sirene, sosSirene, item.sireneNativa);
          const chave = `${variante.canal}|${variante.somIos}|${variante.somenteDados}`;
          const grupo = grupos.get(chave) ?? {variante, tokens: []};
          grupo.tokens.push(item.token);
          grupos.set(chave, grupo);
        }
      } else {
        grupos.set("padrao", {variante: varianteSos(false, false), tokens: nativoTokens});
      }
      for (const grupo of grupos.values()) {
        const resposta = await adminMessaging.sendEachForMulticast(
          mensagemNativa(grupo.tokens, payload, grupo.variante),
        );
        parciais.push(await processarResposta(grupo.tokens, resposta, ctxNativo));
      }
    }

    const agregado = parciais.reduce(
      (acc, item) => ({
        sucesso: acc.sucesso + item.sucesso,
        falha: acc.falha + item.falha,
        erros: acc.erros.concat(item.erros),
      }),
      {sucesso: 0, falha: 0, erros: [] as string[]},
    );

    return {
      uid,
      tokens: dispositivos.length,
      sucesso: agregado.sucesso,
      falha: agregado.falha,
      erros: agregado.erros,
      ignoradoEmulator: false,
    };
  } catch (error) {
    log.error("Push", "Erro ao enviar", {...contexto, ...erroDe(error)});
    return resultadoVazio(uid, {
      falha: 1,
      erros: [error instanceof Error ? error.message : "erro_desconhecido"],
    });
  }
};

export const notificarPedidoVaga = async (
  criadorId: string,
  roleId: string,
  titulo: string,
  atorUid?: string,
): Promise<ResultadoPush> => {
  return enviar(criadorId, {
    tipo: "pedido_vaga",
    title: COPY.pedido_vaga,
    body: titulo,
    url: "/aprovacoes",
    roleId,
    localId: "",
    eventoId: "",
    atorUid: atorUid ?? null,
  });
};

/** Evento fechado / "membros + pedidos": avisa quem aprova (criador ou líder). */
export const notificarPedidoEvento = async (
  aprovadorId: string,
  eventoId: string,
  titulo: string,
  atorUid: string,
): Promise<ResultadoPush> =>
  enviar(aprovadorId, {
    tipo: "pedido_evento",
    title: "Pedido para participar",
    body: titulo,
    url: `/eventos/${eventoId}#pedidos`,
    roleId: "",
    localId: "",
    eventoId,
    atorUid,
  });

/** Resposta ao pedido de participação no evento. */
export const notificarRespostaEvento = async (
  usuarioId: string,
  eventoId: string,
  titulo: string,
  aceito: boolean,
): Promise<ResultadoPush> =>
  enviar(usuarioId, {
    tipo: "resposta_evento",
    title: aceito ? "Pedido aceito: você está no evento" : "Pedido recusado",
    body: titulo,
    url: `/eventos/${eventoId}`,
    roleId: "",
    localId: "",
    eventoId,
  });

/** Rolê aberto: a entrada já nasce aceita; o toque leva o criador à lista de confirmados. */
export const notificarEntradaRole = async (
  criadorId: string,
  roleId: string,
  titulo: string,
  atorUid?: string,
): Promise<ResultadoPush> => {
  return enviar(criadorId, {
    tipo: "entrada_role",
    title: COPY.entrada_role,
    body: titulo,
    url: `/roles/${roleId}/gerenciar`,
    roleId,
    localId: "",
    eventoId: "",
    atorUid: atorUid ?? null,
  });
};

export const notificarAceite = async (
  usuarioId: string,
  roleId: string,
  titulo: string,
): Promise<ResultadoPush> => {
  return enviar(usuarioId, {
    tipo: "aceite_vaga",
    title: COPY.aceite_vaga,
    body: titulo,
    url: `/roles/${roleId}/participar`,
    roleId,
    localId: "",
    eventoId: "",
  });
};

export const notificarLembrete = async (
  payload: PayloadLembrete,
  titulo: string,
): Promise<ResultadoPush> => {
  const evento = payload.alvo === "evento";
  return enviar(payload.userId, {
    tipo: evento ? "lembrete_evento" : "lembrete_role",
    title: tituloLembrete(payload.alvo, payload.antecedencia),
    body: titulo,
    url: evento ?
      `/eventos/${payload.alvoId}` :
      `/roles/${payload.alvoId}/participar`,
    roleId: evento ? "" : payload.alvoId,
    localId: "",
    eventoId: evento ? payload.alvoId : "",
  });
};

/** Push aos confirmados — não filtra `usersrole.notificar` (aceite implica interesse). */
export const notificarCancelamentoRole = async (
  usuarioId: string,
  roleId: string,
  titulo: string,
): Promise<ResultadoPush> => {
  return enviar(usuarioId, {
    tipo: "cancelamento_role",
    title: "Rolê cancelado",
    body: `${titulo} foi cancelado pelo organizador.`,
    url: "/meus-roles",
    roleId,
    localId: "",
    eventoId: "",
  });
};

/** SPEC 071 — a janela ao vivo abriu. Toque abre a central do rolê. */
export const notificarRoleAoVivo = async (
  usuarioId: string,
  roleId: string,
  titulo: string,
  comConsentimento = false,
): Promise<ResultadoPush> => {
  return enviar(usuarioId, {
    tipo: "role_ao_vivo",
    title: `O rolê ${titulo} começou`,
    body: comConsentimento ?
      "Toque para começar a compartilhar sua localização" :
      "Acompanhe pelo app",
    url: `/roles/${roleId}/ao-vivo`,
    roleId,
    localId: "",
    eventoId: "",
  });
};

/** SPEC 076 CR7 — confirmou o compartilhamento, mas não entrou no mapa. */
export const notificarLocalizacaoPendente = async (
  usuarioId: string,
  roleId: string,
  titulo: string,
): Promise<ResultadoPush> => {
  return enviar(usuarioId, {
    tipo: "role_ao_vivo",
    title: "Você ainda não está no mapa",
    body: `Abra o app para o grupo ver você no rolê ${titulo}`,
    url: `/roles/${roleId}/ao-vivo`,
    roleId,
    localId: "",
    eventoId: "",
  });
};

/** Mesmo valor lido no app (`src/lib/fcm-nativo.ts`). */
export const TIPO_SINAL_LOCALIZACAO = "role_ao_vivo_localizacao";

/**
 * Sinal silencioso (só `data`, alta prioridade) aos celulares nativos de quem
 * consentiu: acorda o app com a tela apagada para ligar a localização do rolê
 * sem o toque do piloto. O push visível `role_ao_vivo` continua indo à parte;
 * este não entra na inbox e não desenha card.
 */
export const sinalizarInicioLocalizacao = async (
  usuarioId: string,
  roleId: string,
): Promise<void> => {
  const contexto: ContextoPush = {
    uid: usuarioId,
    tipo: "role_ao_vivo",
    roleId,
    plataforma: "nativo",
  };
  const tokens = (await dispositivoRepository.listarPorUid(usuarioId))
    .filter((item) => ehNativo(item.plataforma))
    .map((item) => item.token);
  if (tokens.length === 0 || process.env.FUNCTIONS_EMULATOR === "true") {
    return;
  }
  const resposta = await adminMessaging.sendEachForMulticast({
    tokens,
    data: {tipo: TIPO_SINAL_LOCALIZACAO, roleId},
    // Android: alta prioridade tira o app do Doze e libera o FGS de localização.
    android: {priority: "high", ttl: 10 * 60 * 1000},
    // iOS: push de fundo (content-available); o sistema pode atrasar ou cortar.
    apns: {
      headers: {"apns-push-type": "background", "apns-priority": "5"},
      payload: {aps: {contentAvailable: true}},
    },
  });
  await processarResposta(tokens, resposta, contexto);
};

/** SPEC 072 — alerta ao líder: alguém ficou para trás ou está sem sinal. */
export const notificarComboioAfastado = async (
  liderId: string,
  roleId: string,
  nome: string,
  motivo: "afastado" | "sem_sinal",
  atorUid?: string,
): Promise<ResultadoPush> => {
  const title = motivo === "afastado" ?
    `${nome} ficou para trás` :
    `${nome} está sem sinal há 5 min`;
  return enviar(liderId, {
    tipo: "comboio_afastado",
    title,
    body: "Toque para ver no mapa do comboio.",
    url: `/roles/${roleId}/ao-vivo/comboio`,
    roleId,
    localId: "",
    eventoId: "",
    atorUid: atorUid ?? null,
  });
};

const LOTE_PUSH = 8;
const LOTE_PUSH_LARGO = 20;

const emLote = async (
  uids: string[],
  tamanho: number,
  enviarUm: (uid: string) => Promise<void>,
): Promise<void> => {
  for (let i = 0; i < uids.length; i += tamanho) {
    const lote = uids.slice(i, i + tamanho);
    await Promise.all(lote.map(async (uid) => {
      try {
        await enviarUm(uid);
      } catch (error) {
        log.warn("Push", "Falha em um destinatário", {uid, ...erroDe(error)});
      }
    }));
  }
};

/** Push na hora em que o vínculo nasce. Falha de FCM não sobe para a rota. */
export const notificarNovoSeguidor = async (
  seguidoId: string,
  seguidorId: string,
  nome: string,
): Promise<ResultadoPush> => {
  const frase = `${nome} começou a te seguir`;
  return enviar(seguidoId, {
    tipo: "novo_seguidor",
    title: frase,
    body: frase,
    url: `/perfil/${seguidorId}`,
    roleId: "",
    localId: "",
    eventoId: "",
    atorUid: seguidorId,
  });
};

/** Título com a frase inteira: o toast com o app aberto mostra só o título. */
export const notificarComentarioFoto = async (
  autorFotoUid: string,
  postId: string,
  nome: string,
  atorUid?: string,
): Promise<ResultadoPush> => {
  const frase = `${nome} comentou na sua foto`;
  return enviar(autorFotoUid, {
    tipo: "comentario_foto",
    title: frase,
    body: frase,
    url: `/perfil/${autorFotoUid}/fotos/${postId}`,
    roleId: "",
    localId: "",
    eventoId: "",
    atorUid: atorUid ?? null,
  });
};

const ROTULO_COMENTARIO_ATIVIDADE: Record<string, string> = {
  telemetria: "no seu rolê gravado",
  role_criado: "no seu rolê",
  role_realizado: "no seu rolê",
  avaliacao_local: "na sua avaliação",
  avaliacao_evento: "na sua avaliação",
};

/** Comentário em item do Início que não é foto. Toque abre `/atividades/{id}`. */
export const notificarComentarioAtividade = async (
  autorAtividadeUid: string,
  atividadeId: string,
  tipo: string,
  nome: string,
  texto: string,
  atorUid?: string,
): Promise<ResultadoPush> => {
  const rotulo = ROTULO_COMENTARIO_ATIVIDADE[tipo] ?? "no seu post";
  return enviar(autorAtividadeUid, {
    tipo: "comentario_atividade",
    title: `${nome} comentou ${rotulo}`,
    body: texto,
    url: `/atividades/${atividadeId}`,
    roleId: "",
    localId: "",
    eventoId: "",
    atorUid: atorUid ?? null,
  });
};

const TRECHO_MAX = 80;
const trecho = (texto: string): string =>
  texto.length > TRECHO_MAX ? `${texto.slice(0, TRECHO_MAX - 1)}…` : texto;

/** Alguém respondeu ao comentário do destinatário. Toque abre a conversa da foto/item. */
export const notificarRespostaComentario = async (
  destinatarioUid: string,
  url: string,
  nome: string,
  texto: string,
  atorUid: string,
): Promise<ResultadoPush> =>
  enviar(destinatarioUid, {
    tipo: "resposta_comentario",
    title: `${nome} respondeu ao seu comentário`,
    body: trecho(texto),
    url,
    roleId: "",
    localId: "",
    eventoId: "",
    atorUid,
  });

/** Alguém curtiu o comentário do destinatário. */
export const notificarCurtidaComentario = async (
  destinatarioUid: string,
  url: string,
  nome: string,
  texto: string,
  atorUid: string,
): Promise<ResultadoPush> =>
  enviar(destinatarioUid, {
    tipo: "curtida_comentario",
    title: `${nome} curtiu seu comentário`,
    body: trecho(texto),
    url,
    roleId: "",
    localId: "",
    eventoId: "",
    atorUid,
  });

/** Título com quem mandou; o corpo leva o trecho. Toque abre a conversa. */
export const notificarMensagem = async (
  destinatarioId: string,
  conversaId: string,
  nome: string,
  trecho: string,
): Promise<ResultadoPush> => {
  return enviar(destinatarioId, {
    tipo: "mensagem",
    title: `${nome}: ${trecho}`,
    body: trecho,
    url: `/mensagens/${conversaId}`,
    roleId: "",
    localId: "",
    eventoId: "",
  });
};

/** Um push por destinatário novo. Falha de um não cancela os outros nem o POST. */
export const notificarConvitesEvento = async (
  uids: string[],
  eventoId: string,
  title: string,
  body: string,
  atorUid?: string,
): Promise<void> => {
  const url = `/eventos/${eventoId}`;
  await emLote(uids, LOTE_PUSH, async (uid) => {
    await enviar(uid, {
      tipo: "convite_evento",
      title,
      body,
      url,
      roleId: "",
      localId: "",
      eventoId,
      atorUid: atorUid ?? null,
    });
  });
};

/** SPEC 092 AM7 — aos inscritos: evento cancelado ou com data/horário alterado. */
export const notificarEventoAlterado = async (
  uids: string[],
  eventoId: string,
  title: string,
  body: string,
): Promise<void> => {
  await emLote(uids, LOTE_PUSH, async (uid) => {
    await enviar(uid, {
      tipo: "evento_alterado",
      title,
      body,
      url: `/eventos/${eventoId}`,
      roleId: "",
      localId: "",
      eventoId,
    });
  });
};

export type AlvoAvisoAlbum = {tipo: "evento" | "role"; id: string};

/**
 * Álbum novo (SPEC 065, ampliado na SPEC 092 AM16): avisa inscritos ou confirmados a cada
 * novo autor. No máximo 1 push por evento/rolê, por pessoa, por dia; os outros avisos
 * do dia (e quem desligou "Fotos dos meus eventos") entram só na caixa de notificações.
 * Os lembretes de 24 h e 2 h do evento não passam por aqui.
 */
export const notificarAlbumEvento = async (
  uids: string[],
  alvo: AlvoAvisoAlbum,
  body: string,
  agora: Date = new Date(),
): Promise<void> => {
  const evento = alvo.tipo === "evento";
  const url = evento ? `/eventos/${alvo.id}?album=1` : `/r/${alvo.id}?album=1`;
  const ymd = ymdSaoPaulo(agora);
  const colecao = evento ? "eventos" : "roles";
  await emLote(uids, LOTE_PUSH, async (uid) => {
    let entrega: "push" | "inbox" = "inbox";
    try {
      const pessoa = await usuarioRepository.buscarPorId(uid);
      const preferenciaLigada = pessoa?.fotosEventos !== false;
      const primeiroPushDoDia = preferenciaLigada ?
        await contadorDiarioRepository.registrar(
          {colecao, id: alvo.id},
          "avisoAlbum",
          ymd,
          chaveAvisoAlbum(uid, ymd),
        ) :
        false;
      entrega = entregaDoAlbum({preferenciaLigada, primeiroPushDoDia});
    } catch (error) {
      log.warn("Push", "Falha ao decidir entrega do álbum; vai só à caixa", {
        uid,
        ...erroDe(error),
      });
    }
    await enviar(uid, {
      tipo: "album_evento",
      title: evento ? "Fotos do evento disponíveis" : "Fotos do rolê disponíveis",
      body,
      url,
      roleId: evento ? "" : alvo.id,
      localId: "",
      eventoId: evento ? alvo.id : "",
      somenteInbox: entrega === "inbox",
    });
  });
};

/** Um envio por uid. Falha de um não aborta os outros nem o POST da story. */
export const notificarStory = async (
  uids: string[],
  title: string,
  body: string,
  url: string,
  refs: {localId: string; eventoId: string},
  lote = LOTE_PUSH,
): Promise<void> => {
  await emLote(uids, lote, async (uid) => {
    await enviar(uid, {
      tipo: "story_local",
      title,
      body,
      url,
      roleId: "",
      localId: refs.localId,
      eventoId: refs.eventoId,
    });
  });
};

/** SPEC 081 — alguém pôs o item do destinatário no próprio story. Abre o story dela. */
export const notificarStoryCompartilhado = async (
  destinatarioUid: string,
  atorUid: string,
  nome: string,
  rotulo: string,
): Promise<ResultadoPush> => {
  const frase = `${nome} compartilhou seu ${rotulo} no story`;
  return enviar(destinatarioUid, {
    tipo: "story_compartilhado",
    title: frase,
    body: frase,
    url: `/perfil/${atorUid}?stories=1`,
    roleId: "",
    localId: "",
    eventoId: "",
    atorUid,
  });
};

/** Mesmo texto para cada uid. Usado no aviso de 24 h do evento. */
export const notificarLembretes = async (
  uids: string[],
  base: PayloadLembrete,
  titulo: string,
): Promise<void> => {
  await emLote(uids, LOTE_PUSH_LARGO, async (userId) => {
    await notificarLembrete({...base, userId, audiencia: "pessoa"}, titulo);
  });
};

const FRASE_VINCULO_MOCHILINHA: Record<
  SubtipoNotificacaoVinculo,
  (nome: string, relacao: string) => {title: string; body: string}
> = {
  pedido: (nome, relacao) => ({
    title: `${nome} pediu vínculo de mochilinha`,
    body: `Pedido de vínculo: ${relacao}. Aceite ou recuse no seu perfil.`,
  }),
  aceito: (nome) => ({
    title: `${nome} aceitou seu pedido de vínculo`,
    body: "Vínculo aceito: o selo já aparece nos dois perfis.",
  }),
  recusado: (nome) => ({
    title: `${nome} recusou seu pedido de vínculo`,
    body: "Pedido de vínculo recusado.",
  }),
  encerrado: (nome) => ({
    title: `${nome} desfez o vínculo de mochilinha`,
    body: "Vínculo encerrado: o selo saiu dos perfis.",
  }),
  relacao_proposta: (nome, relacao) => ({
    title: `${nome} quer mudar a relação para ${relacao}`,
    body: `Mudança de relação proposta: ${relacao}.`,
  }),
  relacao_aceita: (nome, relacao) => ({
    title: `${nome} aceitou a nova relação: ${relacao}`,
    body: `Mudança de relação aceita: ${relacao}.`,
  }),
  relacao_recusada: (nome) => ({
    title: `${nome} manteve a relação como estava`,
    body: "Mudança de relação recusada.",
  }),
};

/** SPEC 070 — cada transição do vínculo. Toque abre `/perfil/mochilinha`. */
export const notificarVinculoMochilinha = async (
  destinatarioId: string,
  subtipo: SubtipoNotificacaoVinculo,
  nomeAtor: string,
  rotuloRelacao: string,
  atorUid?: string,
): Promise<ResultadoPush> => {
  const frase = FRASE_VINCULO_MOCHILINHA[subtipo](nomeAtor, rotuloRelacao);
  return enviar(destinatarioId, {
    tipo: "vinculo_mochilinha",
    title: frase.title,
    body: frase.body,
    url: "/perfil/mochilinha",
    roleId: "",
    localId: "",
    eventoId: "",
    atorUid: atorUid ?? null,
  });
};

/**
 * SPEC 073 — alerta `sos` para os participantes do rolê. Ignora `usersrole.notificar`
 * (emergência) e sai com prioridade alta (canal `sos` / time-sensitive).
 * Falha de um destinatário não derruba os outros.
 */
export const notificarSos = async (
  destinatarios: string[],
  dados: {
    roleId: string;
    title: string;
    body: string;
    url: string;
    autorUid: string;
  },
): Promise<void> => {
  await emLote(destinatarios, LOTE_PUSH_LARGO, async (uid) => {
    await enviar(uid, {
      tipo: "sos",
      title: dados.title,
      body: dados.body,
      url: dados.url,
      roleId: dados.roleId,
      localId: "",
      eventoId: "",
      atorUid: dados.autorUid,
    });
  });
};

/** SPEC 073 — "{nome} está indo até você", para o autor do SOS. */
export const notificarSosResposta = async (
  autorId: string,
  dados: {
    roleId: string;
    title: string;
    body: string;
    url: string;
    atorUid: string;
  },
): Promise<ResultadoPush> => {
  return enviar(autorId, {
    tipo: "sos_resposta",
    title: dados.title,
    body: dados.body,
    url: dados.url,
    roleId: dados.roleId,
    localId: "",
    eventoId: "",
    atorUid: dados.atorUid,
  });
};

/**
 * SPEC 078 — `convite_motoclube` (convite, aceito, liderança) e
 * `role_motoclube` (novo rolê do clube). Push + inbox, mesmo sem token.
 */
export const notificarMotoclube = async (
  destinatarioId: string,
  dados: {
    tipo: "convite_motoclube" | "role_motoclube" | "evento_motoclube";
    title: string;
    body: string;
    url: string;
    atorUid: string | null;
    roleId?: string;
    eventoId?: string;
  },
): Promise<ResultadoPush> => {
  return enviar(destinatarioId, {
    tipo: dados.tipo,
    title: dados.title,
    body: dados.body,
    url: dados.url,
    roleId: dados.roleId ?? "",
    localId: "",
    eventoId: dados.eventoId ?? "",
    atorUid: dados.atorUid,
  });
};

/** "Novo evento do clube" para os membros (menos quem criou). */
export const notificarEventoMotoclube = async (
  destinatarios: string[],
  dados: {eventoId: string; title: string; body: string; atorUid: string},
): Promise<void> => {
  await emLote(destinatarios, LOTE_PUSH_LARGO, async (uid) => {
    await notificarMotoclube(uid, {
      tipo: "evento_motoclube",
      title: dados.title,
      body: dados.body,
      url: `/eventos/${dados.eventoId}`,
      atorUid: dados.atorUid,
      eventoId: dados.eventoId,
    });
  });
};

/** SPEC 078 — "novo rolê do clube" para os membros (menos o líder). */
export const notificarRoleMotoclube = async (
  destinatarios: string[],
  dados: {roleId: string; title: string; body: string; atorUid: string},
): Promise<void> => {
  await emLote(destinatarios, LOTE_PUSH_LARGO, async (uid) => {
    await notificarMotoclube(uid, {
      tipo: "role_motoclube",
      title: dados.title,
      body: dados.body,
      url: `/r/${dados.roleId}`,
      atorUid: dados.atorUid,
      roleId: dados.roleId,
    });
  });
};

/**
 * SPEC 080 — `organizador`: novo pedido (para os admins) e decisão
 * (para quem pediu). Push + inbox.
 */
export const notificarOrganizador = async (
  destinatarios: string[],
  dados: {title: string; body: string; url: string; atorUid: string | null},
): Promise<void> => {
  await emLote(destinatarios, LOTE_PUSH_LARGO, async (uid) => {
    await enviar(uid, {
      tipo: "organizador",
      title: dados.title,
      body: dados.body,
      url: dados.url,
      roleId: "",
      localId: "",
      eventoId: "",
      atorUid: dados.atorUid,
    });
  });
};

const urlRelampago = (id: string): string => `/mapa?relampago=${encodeURIComponent(id)}`;

/** SPEC 083 — "Fulano te marcou num rolê relâmpago". */
export const notificarRelampagoMarcado = async (
  marcadoId: string,
  criadorId: string,
  relampagoId: string,
  nome: string,
): Promise<ResultadoPush> => {
  const frase = `${nome} te marcou num rolê relâmpago`;
  return enviar(marcadoId, {
    tipo: "relampago_marcado",
    title: frase,
    body: "Toque para ver no mapa",
    url: urlRelampago(relampagoId),
    roleId: "",
    localId: "",
    eventoId: "",
    atorUid: criadorId,
  });
};

/** SPEC 083 (E2) — "⚡ Rolê relâmpago a 2 km: [frase]". Sem foto. */
export const notificarRelampagoPerto = async (
  uid: string,
  criadorId: string,
  relampagoId: string,
  distancia: string,
  frase: string,
): Promise<ResultadoPush> => {
  const titulo = `⚡ Rolê relâmpago a ${distancia}${frase ? `: ${frase}` : ""}`;
  return enviar(uid, {
    tipo: "relampago_perto",
    title: titulo,
    body: "Toque para ver no mapa",
    url: urlRelampago(relampagoId),
    roleId: "",
    localId: "",
    eventoId: "",
    atorUid: criadorId,
  });
};

/** SPEC 083 — avisa o criador quando "Cheguei" passa de 0 para 1 e ao chegar a 5. */
export const notificarRelampagoCheguei = async (
  criadorId: string,
  relampagoId: string,
  total: number,
): Promise<ResultadoPush> => {
  const frase = total === 1 ?
    "Alguém chegou no seu rolê relâmpago" :
    `${total} pessoas chegaram no seu rolê relâmpago`;
  return enviar(criadorId, {
    tipo: "relampago_cheguei",
    title: frase,
    body: "Toque para ver no mapa",
    url: urlRelampago(relampagoId),
    roleId: "",
    localId: "",
    eventoId: "",
  });
};

// ---------- SPEC 084 — Marketplace ----------

const pushMarketplace = (
  uid: string,
  tipo: TipoPush,
  title: string,
  body: string,
  url: string,
  atorUid?: string,
): Promise<ResultadoPush> => enviar(uid, {
  tipo,
  title,
  body,
  url,
  roleId: "",
  localId: "",
  eventoId: "",
  ...(atorUid ? {atorUid} : {}),
});

/** Respeita o interruptor "Mensagens do marketplace" (ausente = ligado). */
export const notificarMensagemMarketplace = async (
  destinatarioId: string,
  autorId: string,
  conversaId: string,
  nome: string,
  trecho: string,
): Promise<ResultadoPush | null> => {
  const destinatario = await usuarioRepository.buscarPorId(destinatarioId);
  if (!destinatario || destinatario.marketplaceMensagens === false) return null;
  return pushMarketplace(
    destinatarioId,
    "marketplace_mensagem",
    `${nome}: ${trecho}`,
    trecho,
    `/marketplace/mensagens/${conversaId}`,
    autorId,
  );
};

export const notificarAnuncioAprovado = (vendedorId: string, anuncioId: string, titulo: string) =>
  pushMarketplace(
    vendedorId,
    "marketplace_aprovado",
    `Seu anúncio está no ar: ${titulo}`,
    "Toque para ver o anúncio",
    `/marketplace/${anuncioId}`,
  );

export const notificarAnuncioRecusado = (vendedorId: string, anuncioId: string, motivo: string) =>
  pushMarketplace(
    vendedorId,
    "marketplace_recusado",
    `Seu anúncio não foi aprovado: ${motivo}`,
    "Toque para editar e reenviar",
    "/marketplace/meus-anuncios?estado=recusado",
  );

export const notificarAnuncioExpirando = (vendedorId: string, anuncioId: string, titulo: string) =>
  pushMarketplace(
    vendedorId,
    "marketplace_expirando",
    `${titulo} expira em 3 dias. Toque para renovar`,
    "Renove em 1 toque para manter o anúncio no ar",
    `/marketplace/${anuncioId}`,
  );

export const notificarAdminsAnuncio = async (
  adminIds: string[],
  titulo: string,
  motivoFila: string,
): Promise<void> => {
  await Promise.all(adminIds.map((uid) => pushMarketplace(
    uid,
    "marketplace_analise_admin",
    `Anúncio para analisar: ${titulo} (${motivoFila})`,
    "Toque para abrir a fila do Marketplace",
    "/moderacao/marketplace",
  )));
};

/**
 * SPEC 086 — AVISO do clube: todos os membros (menos o autor), inclusive quem
 * silenciou. Título chamativo, uma notificação por aviso (sem `tag`) e inbox.
 */
export const notificarAvisoClube = async (
  destinatarios: string[],
  dados: {
    clubeId: string;
    mensagemId: string;
    nomeClube: string;
    corpo: string;
    atorUid: string;
  },
): Promise<void> => {
  await emLote(destinatarios, LOTE_PUSH_LARGO, async (uid) => {
    await enviar(uid, {
      tipo: "clube_aviso",
      title: `Alerta (${dados.nomeClube})`,
      body: dados.corpo,
      url: `/clubes/${dados.clubeId}/chat?mensagem=${dados.mensagemId}`,
      roleId: "",
      localId: "",
      eventoId: "",
      atorUid: dados.atorUid,
      clubeId: dados.clubeId,
      mensagemId: dados.mensagemId,
    });
  });
};

/**
 * SPEC 086 — mensagem normal: título = nome do clube; corpo calculado por
 * destinatário (`corpoDe`); a `tag` do clube substitui a notificação anterior.
 */
export const notificarMensagemClube = async (
  destinatarios: string[],
  dados: {
    clubeId: string;
    mensagemId: string;
    nomeClube: string;
    atorUid: string;
    corpoDe: (uid: string) => Promise<string>;
  },
): Promise<void> => {
  await emLote(destinatarios, LOTE_PUSH_LARGO, async (uid) => {
    await enviar(uid, {
      tipo: "clube_mensagem",
      title: dados.nomeClube,
      body: await dados.corpoDe(uid),
      url: `/clubes/${dados.clubeId}/chat`,
      roleId: "",
      localId: "",
      eventoId: "",
      atorUid: dados.atorUid,
      tag: `clube_${dados.clubeId}`,
      clubeId: dados.clubeId,
      mensagemId: dados.mensagemId,
    });
  });
};

/** SPEC 086 — solicitação nova (diretoria) e aprovada (solicitante). */
export const notificarSolicitacaoClube = async (
  destinatarios: string[],
  dados: {
    tipo: "clube_solicitacao" | "clube_solicitacao_aprovada";
    nomeClube: string;
    corpo: string;
    url: string;
    clubeId: string;
    atorUid: string | null;
  },
): Promise<void> => {
  await emLote(destinatarios, LOTE_PUSH_LARGO, async (uid) => {
    await enviar(uid, {
      tipo: dados.tipo,
      title: dados.nomeClube,
      body: dados.corpo,
      url: dados.url,
      roleId: "",
      localId: "",
      eventoId: "",
      atorUid: dados.atorUid,
      clubeId: dados.clubeId,
    });
  });
};
