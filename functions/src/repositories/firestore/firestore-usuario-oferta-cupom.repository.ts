import {FieldValue, Timestamp, type DocumentSnapshot} from "firebase-admin/firestore";
import {firestore} from "../../lib/firebase-admin";
import {situacaoUso} from "../../lib/limite-uso-oferta";
import type {LimiteUsoOferta, UsuarioOfertaCupomCreate} from "../../types/oferta-local";
import type {
  ResultadoUsoCupom,
  UsuarioOfertaCupomDoc,
  UsuarioOfertaCupomRepository,
} from "../interfaces/usuario-oferta-cupom.repository";
import {apagarPorCampo} from "./apagar-por-campo";

const COLECAO = "usersofertacupom";
const COLECAO_USO = "usersofertauso";
const JA_EXISTE = 6;

const isoDe = (doc: DocumentSnapshot): string =>
  (doc.get("createdAt") as Timestamp).toDate().toISOString();

const copiaDe = (dados: Omit<UsuarioOfertaCupomCreate, "ymd">) => ({
  usuarioId: dados.usuarioId,
  ofertaId: dados.ofertaId,
  localId: dados.localId,
  ...(dados.titulo ? {titulo: dados.titulo} : {}),
  ...(dados.rotulo ? {rotulo: dados.rotulo} : {}),
  ...(dados.localNome ? {localNome: dados.localNome} : {}),
  ...(dados.localTipo ? {localTipo: dados.localTipo} : {}),
});

const texto = (valor: unknown): string | null =>
  typeof valor === "string" && valor ? valor : null;

const paraDoc = (doc: DocumentSnapshot): UsuarioOfertaCupomDoc => {
  const tipo = doc.get("localTipo");
  return {
    id: doc.id,
    ofertaId: String(doc.get("ofertaId") ?? ""),
    localId: String(doc.get("localId") ?? ""),
    createdAt: isoDe(doc),
    titulo: texto(doc.get("titulo")),
    rotulo: texto(doc.get("rotulo")),
    localNome: texto(doc.get("localNome")),
    localTipo: tipo === "servico" || tipo === "local" ? tipo : null,
  };
};

const doLocalDesde = (colecao: string, localId: string, desde: Date) =>
  firestore
    .collection(colecao)
    .where("localId", "==", localId)
    .where("createdAt", ">=", Timestamp.fromDate(desde))
    .orderBy("createdAt", "desc");

const contar = async (colecao: string, localId: string, desde: Date): Promise<number> =>
  (await doLocalDesde(colecao, localId, desde).count().get()).data().count;

const listar = async (
  colecao: string,
  localId: string,
  desde: Date,
  limite: number,
): Promise<{ofertaId: string; createdAt: string}[]> => {
  const snap = await doLocalDesde(colecao, localId, desde)
    .limit(limite)
    .select("ofertaId", "createdAt")
    .get();
  return snap.docs.map((doc) => ({
    ofertaId: String(doc.get("ofertaId") ?? ""),
    createdAt: isoDe(doc),
  }));
};

export class FirestoreUsuarioOfertaCupomRepository implements UsuarioOfertaCupomRepository {
  async abrir(dados: UsuarioOfertaCupomCreate): Promise<{novo: boolean}> {
    const id = `${dados.usuarioId}_${dados.ofertaId}_${dados.ymd}`;
    try {
      await firestore.collection(COLECAO).doc(id).create({
        ...copiaDe(dados),
        createdAt: FieldValue.serverTimestamp(),
      });
      return {novo: true};
    } catch (error) {
      if ((error as {code?: unknown}).code === JA_EXISTE) {
        return {novo: false};
      }
      throw error;
    }
  }

  contarPorLocalDesde(localId: string, desde: Date): Promise<number> {
    return contar(COLECAO, localId, desde);
  }

  listarPorLocalDesde(localId: string, desde: Date, limite = 5000) {
    return listar(COLECAO, localId, desde, limite);
  }

  contarUsosPorLocalDesde(localId: string, desde: Date): Promise<number> {
    return contar(COLECAO_USO, localId, desde);
  }

  listarUsosPorLocalDesde(localId: string, desde: Date) {
    return listar(COLECAO_USO, localId, desde, 5000);
  }

  async abertoNosDias(usuarioId: string, ofertaId: string, ymds: string[]): Promise<boolean> {
    const docs = await firestore.getAll(
      ...ymds.map((ymd) => firestore.collection(COLECAO).doc(`${usuarioId}_${ofertaId}_${ymd}`)),
    );
    return docs.some((doc) => doc.exists);
  }

  private usosDaOferta(usuarioId: string, ofertaId: string) {
    return firestore
      .collection(COLECAO_USO)
      .where("usuarioId", "==", usuarioId)
      .where("ofertaId", "==", ofertaId);
  }

  async listarUsosDaOferta(usuarioId: string, ofertaId: string): Promise<string[]> {
    return (await this.usosDaOferta(usuarioId, ofertaId).get()).docs.map(isoDe);
  }

  async registrarUso(
    dados: Omit<UsuarioOfertaCupomCreate, "ymd">,
    {chave, limite, agora}: {chave: string; limite: LimiteUsoOferta | null; agora: Date},
  ): Promise<ResultadoUsoCupom> {
    const ref = firestore
      .collection(COLECAO_USO)
      .doc(`${dados.usuarioId}_${dados.ofertaId}_${chave}`);
    return firestore.runTransaction(async (tx) => {
      const anteriores = await tx.get(this.usosDaOferta(dados.usuarioId, dados.ofertaId));
      const usos = anteriores.docs.map(isoDe);
      const repetido = anteriores.docs.find((doc) => doc.id === ref.id);
      if (repetido) return {tipo: "registrado", usadoEm: isoDe(repetido), usos};
      if (situacaoUso(limite, usos, agora).esgotado) return {tipo: "limite", usos};
      tx.create(ref, {...copiaDe(dados), createdAt: Timestamp.fromDate(agora)});
      const usadoEm = agora.toISOString();
      return {tipo: "registrado", usadoEm, usos: [...usos, usadoEm]};
    });
  }

  async listarUsosPorUsuario(usuarioId: string, limite = 500): Promise<UsuarioOfertaCupomDoc[]> {
    const snap = await firestore
      .collection(COLECAO_USO)
      .where("usuarioId", "==", usuarioId)
      .orderBy("createdAt", "desc")
      .limit(limite)
      .get();
    return snap.docs.map(paraDoc);
  }

  async listarPorUsuario(
    usuarioId: string,
    opcoes: {limite: number; antesDe?: Date; desde?: Date},
  ): Promise<UsuarioOfertaCupomDoc[]> {
    let consulta = firestore
      .collection(COLECAO)
      .where("usuarioId", "==", usuarioId);
    if (opcoes.desde) {
      consulta = consulta.where("createdAt", ">=", Timestamp.fromDate(opcoes.desde));
    }
    consulta = consulta.orderBy("createdAt", "desc");
    if (opcoes.antesDe) {
      consulta = consulta.startAfter(Timestamp.fromDate(opcoes.antesDe));
    }
    const snap = await consulta.limit(opcoes.limite).get();
    return snap.docs.map(paraDoc);
  }

  async removerPorLocal(localId: string): Promise<number> {
    const [aberturas, usos] = await Promise.all([
      apagarPorCampo(COLECAO, "localId", localId),
      apagarPorCampo(COLECAO_USO, "localId", localId),
    ]);
    return aberturas + usos;
  }
}
