import {FieldValue} from "firebase-admin/firestore";
import {firestore} from "./firebase-admin";
import {calcularDesbravado, type Desbravado} from "./desbravado";
import {log, erroDe} from "./log";

const COLECAO_TELEMETRIA = "rolestelemetria";
export const COLECAO_DESBRAVADO = "usuariosdesbravado";

/** Todos os traçados da pessoa (só os campos usados), públicos e privados. */
export const lerTracadosDoUsuario = async (
  uid: string,
): Promise<Array<{id: string; tracado: string; distanciaKm: number}>> => {
  const snap = await firestore
    .collection(COLECAO_TELEMETRIA)
    .where("usuarioId", "==", uid)
    .select("tracado", "distanciaKm")
    .get();
  return snap.docs.map((d) => ({
    id: d.id,
    tracado: typeof d.get("tracado") === "string" ? d.get("tracado") : "",
    distanciaKm: Number(d.get("distanciaKm") ?? 0),
  }));
};

/**
 * Recalcula do zero e grava. Ao salvar e ao apagar uma gravação roda a mesma conta,
 * então apagar devolve o placar ao valor anterior e o backfill nunca duplica.
 */
export const recalcularDesbravado = async (uid: string): Promise<Desbravado> => {
  const resultado = calcularDesbravado(await lerTracadosDoUsuario(uid));
  await firestore
    .collection(COLECAO_DESBRAVADO)
    .doc(uid)
    .set({...resultado, atualizadoEm: FieldValue.serverTimestamp()});
  return resultado;
};

/** Gancho dos fluxos de telemetria: falha aqui nunca derruba a gravação. */
export const atualizarDesbravadoSilencioso = async (uid: string): Promise<void> => {
  try {
    await recalcularDesbravado(uid);
  } catch (erro) {
    log.error("desbravado", "falha ao recalcular", {uid, ...erroDe(erro)});
  }
};
