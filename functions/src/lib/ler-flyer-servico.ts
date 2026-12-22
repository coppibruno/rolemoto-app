import {randomUUID} from "crypto";
import {adminStorage} from "./firebase-admin";
import {
  LIMITE_LEITURAS_FLYER_DIA,
  leituraFlyerDisponivel,
  lerFlyerComOpenAI,
  modeloFlyer,
  type RascunhoFlyer,
} from "./ler-flyer-evento";
import {erroDe, log} from "./log";
import {clubeLideradoPor, podeCriarEventoSemClube} from "./permissao-evento";
import {ymdSaoPaulo} from "./quando";
import {validarFotoStory} from "./validar-foto-storage";
import {leituraFlyerRepository, usuarioRepository} from "../repositories";

export const MSG_FLYER_FALHOU = "Não consegui ler o flyer. Preencha à mão.";
export const MSG_FLYER_LIMITE =
  `Você usou as ${LIMITE_LEITURAS_FLYER_DIA} leituras de hoje. Preencha à mão.`;
const TAMANHO_MAX_BYTES = 8 * 1024 * 1024;
const TIPOS_IMAGEM = new Set(["image/jpeg", "image/png", "image/webp"]);

export type RespostaFlyer =
  | {status: 200; corpo: {leituraId: string; rascunho: RascunhoFlyer; restantes: number}}
  | {status: 400 | 403 | 429 | 502 | 503 | 504; corpo: {erro: string; motivo: string}};

const falha = (
  status: 400 | 403 | 429 | 502 | 503 | 504,
  motivo: string,
  erro: string,
): RespostaFlyer => ({status, corpo: {erro, motivo}});

/** Quem cria evento: admin, líder de clube ou organizador com `criarEvento`. */
const podeLerFlyer = async (uid: string): Promise<boolean> => {
  if ((await usuarioRepository.buscarPorId(uid))?.admin === true) return true;
  return (await podeCriarEventoSemClube(uid)) || Boolean(await clubeLideradoPor(uid));
};

const baixarImagem = async (
  storagePath: string,
): Promise<{bytes: Buffer; contentType: string} | null> => {
  try {
    const arquivo = adminStorage.bucket().file(storagePath);
    const [metadados] = await arquivo.getMetadata();
    if (Number(metadados.size ?? 0) > TAMANHO_MAX_BYTES) return null;
    const [bytes] = await arquivo.download();
    const tipo = String(metadados.contentType ?? "image/jpeg");
    return {bytes, contentType: TIPOS_IMAGEM.has(tipo) ? tipo : "image/jpeg"};
  } catch (error) {
    log.warn("LerFlyer", "Não achei a imagem no Storage", {storagePath, ...erroDe(error)});
    return null;
  }
};

/** `POST /eventos/ler-flyer {imagemUrl, legenda?}` — devolve um rascunho, nunca publica. */
export const lerFlyerDoUsuario = async (uid: string, body: unknown): Promise<RespostaFlyer> => {
  if (!(await podeLerFlyer(uid))) {
    return falha(403, "sem_permissao", "Só quem cria eventos lê o flyer");
  }
  if (!leituraFlyerDisponivel()) {
    return falha(503, "indisponivel", "A leitura do flyer está indisponível. Preencha à mão.");
  }
  const bruto = (body && typeof body === "object" ? body : {}) as Record<string, unknown>;
  const foto = validarFotoStory(bruto.imagemUrl, `eventos/capas/${uid}`);
  if (!foto.ok) return falha(400, "imagem_invalida", "Imagem inválida");
  const legenda = typeof bruto.legenda === "string" ? bruto.legenda.slice(0, 2000) : "";

  const ymd = ymdSaoPaulo(new Date());
  const usadas = await leituraFlyerRepository.usadasNoDia(uid, ymd);
  if (usadas >= LIMITE_LEITURAS_FLYER_DIA) {
    return falha(429, "limite", MSG_FLYER_LIMITE);
  }
  const imagem = await baixarImagem(foto.storagePath);
  if (!imagem) return falha(400, "imagem_ausente", MSG_FLYER_FALHOU);

  const leitura = await lerFlyerComOpenAI(imagem, legenda);
  // Só conta no limite quando a chamada chegou à OpenAI (falha de rede antes não conta).
  const total = leitura.chegouNaOpenAI ?
    await leituraFlyerRepository.registrar(uid, ymd) :
    usadas;
  const leituraId = randomUUID();
  log.info("LerFlyer", "Leitura", {
    uid,
    leituraId,
    modelo: modeloFlyer(),
    ms: leitura.ms,
    resultado: leitura.ok ? "ok" : leitura.motivo,
    camposLidos: leitura.ok ?
      Object.entries(leitura.rascunho).filter(([, v]) => v !== null && v !== "" && v !== false)
        .map(([k]) => k) :
      [],
  });
  if (!leitura.ok) {
    if (leitura.motivo === "indisponivel") {
      return falha(503, "indisponivel", "A leitura do flyer está indisponível. Preencha à mão.");
    }
    return falha(leitura.motivo === "timeout" ? 504 : 502, leitura.motivo, MSG_FLYER_FALHOU);
  }
  return {
    status: 200,
    corpo: {
      leituraId,
      rascunho: leitura.rascunho,
      restantes: Math.max(0, LIMITE_LEITURAS_FLYER_DIA - total),
    },
  };
};

/** Quais campos a pessoa corrigiu antes de publicar (medição, SPEC 091 AP10 item 15). */
export const registrarCorrecoesFlyer = (uid: string, body: unknown): void => {
  const bruto = (body && typeof body === "object" ? body : {}) as Record<string, unknown>;
  const campos = Array.isArray(bruto.camposCorrigidos) ?
    bruto.camposCorrigidos.filter((c): c is string => typeof c === "string").slice(0, 12) :
    [];
  log.info("LerFlyer", "Correções antes de publicar", {
    uid,
    leituraId: typeof bruto.leituraId === "string" ? bruto.leituraId.slice(0, 64) : "",
    camposCorrigidos: campos,
  });
};
