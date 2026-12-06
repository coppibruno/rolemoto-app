import {FieldValue} from "firebase-admin/firestore";
import {firestore} from "./firebase-admin";
import {erroDe, log} from "./log";
import {ymdSaoPaulo} from "./quando";

/**
 * Painel de métricas — marca que o usuário usou o app no dia.
 *
 * `usoapp/{ymd}_{uid}` = um doc por pessoa por dia (America/Sao_Paulo).
 * `users/{uid}.ultimoAcessoEm` = último dia em que apareceu.
 * Cache em memória: no máximo uma escrita por pessoa, por dia, por instância.
 */
export const COLECAO_USO_APP = "usoapp";

const LIMITE_CACHE = 5000;
const vistos = new Set<string>();

export const chaveUsoApp = (uid: string, ymd: string): string => `${ymd}_${uid}`;

export const registrarUsoApp = (uid: string, agora: Date = new Date()): void => {
  const ymd = ymdSaoPaulo(agora);
  const chave = chaveUsoApp(uid, ymd);
  if (vistos.has(chave)) return;
  if (vistos.size >= LIMITE_CACHE) vistos.clear();
  vistos.add(chave);

  firestore
    .collection(COLECAO_USO_APP)
    .doc(chave)
    .set({uid, dia: ymd, em: FieldValue.serverTimestamp()}, {merge: true})
    .catch((error) => {
      vistos.delete(chave);
      log.warn("UsoApp", "Falha ao registrar uso", {uid, ...erroDe(error)});
    });
  // `update` (não `set`): conta ainda sem perfil não ganha doc fantasma em `users`.
  firestore
    .collection("users")
    .doc(uid)
    .update({ultimoAcessoEm: FieldValue.serverTimestamp()})
    .catch(() => undefined);
};
