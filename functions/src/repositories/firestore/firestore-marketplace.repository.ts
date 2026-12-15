import type {DocumentSnapshot, Query} from "firebase-admin/firestore";
import {FieldValue} from "firebase-admin/firestore";
import {adminStorage, firestore} from "../../lib/firebase-admin";
import {erroDe, log} from "../../lib/log";
import {
  ESTADOS_CONTAM_ATIVOS,
  ESTADOS_VITRINE,
  diaDe,
  recusaDeCriacao,
} from "../../lib/marketplace/regras";
import type {
  Anuncio,
  ConfigMarketplace,
  ConversaMarketplace,
  EstadoAnuncio,
  MarcaMoto,
  MensagemMarketplace,
  ModeloMoto,
} from "../../types/marketplace";

const ANUNCIOS = "marketplaceanuncios";
const CONVERSAS = "marketplaceconversas";
const MENSAGENS = "mensagens";
const SALVOS = "marketplacesalvos";
const MARCAS = "marketplacemarcas";
const MODELOS = "marketplacemodelos";
const CONTADORES = "marketplacecontadores";

const toAnuncio = (snap: DocumentSnapshot): Anuncio => ({...(snap.data() as Anuncio), id: snap.id});
const toConversa = (snap: DocumentSnapshot): ConversaMarketplace =>
  ({...(snap.data() as ConversaMarketplace), id: snap.id});
const toMensagem = (snap: DocumentSnapshot): MensagemMarketplace =>
  ({...(snap.data() as MensagemMarketplace), id: snap.id});

/** Remove `undefined` (o Firestore recusa). */
const limpo = <T extends object>(obj: T): T =>
  JSON.parse(JSON.stringify(obj)) as T;

export type ResultadoCriarAnuncio = {ok: true; anuncio: Anuncio} | {ok: false; erro: string};

/** SPEC 084 — anúncios, conversas, salvos, catálogo FIPE e contadores. */
export class FirestoreMarketplaceRepository {
  // ---------- Anúncios ----------

  novoIdAnuncio(): string {
    return firestore.collection(ANUNCIOS).doc().id;
  }

  /** Cria respeitando os limites (Q21) numa transação com o contador do dia. */
  async criarAnuncio(
    anuncio: Anuncio,
    config: ConfigMarketplace,
    agora: number,
  ): Promise<ResultadoCriarAnuncio> {
    const ref = firestore.collection(ANUNCIOS).doc(anuncio.id);
    const refContador = firestore.collection(CONTADORES).doc(anuncio.vendedorId);
    const consultaAtivos = firestore.collection(ANUNCIOS)
      .where("vendedorId", "==", anuncio.vendedorId)
      .where("estado", "in", ESTADOS_CONTAM_ATIVOS);
    return firestore.runTransaction(async (tx) => {
      const [contadorSnap, ativosSnap] = await Promise.all([
        tx.get(refContador),
        tx.get(consultaAtivos.count()),
      ]);
      const contador = contadorSnap.exists ?
        contadorSnap.data() as {dia: string; criadosNoDia: number} :
        null;
      const ativos = ativosSnap.data().count;
      const recusa = recusaDeCriacao(contador, ativos, config, agora);
      if (recusa) return {ok: false, erro: recusa} as const;
      const hoje = diaDe(agora);
      const criadosNoDia = (contador?.dia === hoje ? contador.criadosNoDia : 0) + 1;
      tx.set(refContador, {dia: hoje, criadosNoDia, ativos: ativos + 1});
      tx.set(ref, limpo(anuncio));
      return {ok: true, anuncio} as const;
    });
  }

  async contarAtivos(uid: string): Promise<number> {
    const snap = await firestore.collection(ANUNCIOS)
      .where("vendedorId", "==", uid)
      .where("estado", "in", ESTADOS_CONTAM_ATIVOS)
      .count()
      .get();
    return snap.data().count;
  }

  async buscarAnuncio(id: string): Promise<Anuncio | null> {
    if (!id || id.includes("/")) return null;
    const snap = await firestore.collection(ANUNCIOS).doc(id).get();
    return snap.exists ? toAnuncio(snap) : null;
  }

  async buscarAnuncios(ids: string[]): Promise<Anuncio[]> {
    const validos = ids.filter((id) => id && !id.includes("/"));
    if (validos.length === 0) return [];
    const snaps = await firestore.getAll(
      ...validos.map((id) => firestore.collection(ANUNCIOS).doc(id)),
    );
    return snaps.filter((s) => s.exists).map(toAnuncio);
  }

  /** Grava campos (com caminhos aninhados tipo `moderacao.pendenteIa`). */
  async atualizarAnuncio(id: string, campos: Record<string, unknown>): Promise<void> {
    const dados: Record<string, unknown> = {};
    for (const [chave, valor] of Object.entries(campos)) {
      dados[chave] = valor === undefined ? FieldValue.delete() : valor;
    }
    await firestore.collection(ANUNCIOS).doc(id).update(dados);
  }

  async apagarAnuncio(anuncio: Anuncio): Promise<void> {
    await this.apagarArquivos(anuncio.fotos.map((f) => f.path));
    await firestore.collection(ANUNCIOS).doc(anuncio.id).delete();
    const salvos = await firestore.collection(SALVOS).where("anuncioId", "==", anuncio.id).get();
    await this.apagarEmLotes(salvos.docs.map((d) => d.ref));
  }

  /** Vitrine: Ativo/Reservado, mais recentes primeiro. Os demais filtros rodam em memória. */
  async listarVitrine(
    opcoes: {categoria?: string; termo?: string; limite: number},
  ): Promise<Anuncio[]> {
    let q: Query = firestore.collection(ANUNCIOS).where("estado", "in", ESTADOS_VITRINE);
    if (opcoes.categoria) q = q.where("categoria", "==", opcoes.categoria);
    if (opcoes.termo) q = q.where("palavras", "array-contains", opcoes.termo);
    const snap = await q.orderBy("publicadoEm", "desc").limit(opcoes.limite).get();
    return snap.docs.map(toAnuncio);
  }

  async listarDoVendedor(uid: string, estado?: EstadoAnuncio): Promise<Anuncio[]> {
    let q: Query = firestore.collection(ANUNCIOS).where("vendedorId", "==", uid);
    if (estado) q = q.where("estado", "==", estado);
    const snap = await q.orderBy("atualizadoEm", "desc").limit(200).get();
    return snap.docs.map(toAnuncio);
  }

  async contarVitrineDoVendedor(uid: string): Promise<number> {
    const snap = await firestore.collection(ANUNCIOS)
      .where("vendedorId", "==", uid)
      .where("estado", "in", ESTADOS_VITRINE)
      .count()
      .get();
    return snap.data().count;
  }

  async listarFilaAdmin(): Promise<Anuncio[]> {
    const snap = await firestore.collection(ANUNCIOS)
      .where("moderacao.pendenteAdmin", "==", true)
      .orderBy("atualizadoEm", "asc")
      .limit(100)
      .get();
    return snap.docs.map(toAnuncio);
  }

  async contarFilaAdmin(): Promise<number> {
    const snap = await firestore.collection(ANUNCIOS)
      .where("moderacao.pendenteAdmin", "==", true)
      .count()
      .get();
    return snap.data().count;
  }

  /** Ativo/Reservado com `expiraEm` antes de `ateIso`. */
  async listarExpirandoAte(
    estado: EstadoAnuncio,
    ateIso: string,
    limite = 300,
  ): Promise<Anuncio[]> {
    const snap = await firestore.collection(ANUNCIOS)
      .where("estado", "==", estado)
      .where("expiraEm", "<=", ateIso)
      .orderBy("expiraEm", "asc")
      .limit(limite)
      .get();
    return snap.docs.map(toAnuncio);
  }

  async listarParaApagar(agoraIso: string, limite = 200): Promise<Anuncio[]> {
    const snap = await firestore.collection(ANUNCIOS)
      .where("apagarEm", "<=", agoraIso)
      .orderBy("apagarEm", "asc")
      .limit(limite)
      .get();
    return snap.docs.map(toAnuncio);
  }

  /** Pedidos de análise que o trigger não concluiu (Q: reprocessar IA). */
  async listarAnalisePendente(antesIso: string, limite = 50): Promise<Anuncio[]> {
    const snap = await firestore.collection(ANUNCIOS)
      .where("moderacao.pendenteIa", "==", true)
      .where("moderacao.solicitadaEm", "<=", antesIso)
      .limit(limite)
      .get();
    return snap.docs.map(toAnuncio);
  }

  // ---------- Salvos ----------

  async salvar(uid: string, anuncioId: string, agoraIso: string): Promise<boolean> {
    const ref = firestore.collection(SALVOS).doc(`${uid}_${anuncioId}`);
    return firestore.runTransaction(async (tx) => {
      const snap = await tx.get(ref);
      if (snap.exists) return false;
      tx.set(ref, {uid, anuncioId, criadoEm: agoraIso});
      tx.update(firestore.collection(ANUNCIOS).doc(anuncioId), {
        qtdSalvos: FieldValue.increment(1),
      });
      return true;
    });
  }

  async removerSalvo(uid: string, anuncioId: string): Promise<boolean> {
    const ref = firestore.collection(SALVOS).doc(`${uid}_${anuncioId}`);
    const refAnuncio = firestore.collection(ANUNCIOS).doc(anuncioId);
    return firestore.runTransaction(async (tx) => {
      const [snap, anuncio] = await Promise.all([tx.get(ref), tx.get(refAnuncio)]);
      if (!snap.exists) return false;
      tx.delete(ref);
      if (anuncio.exists) tx.update(refAnuncio, {qtdSalvos: FieldValue.increment(-1)});
      return true;
    });
  }

  async estaSalvo(uid: string, anuncioId: string): Promise<boolean> {
    const snap = await firestore.collection(SALVOS).doc(`${uid}_${anuncioId}`).get();
    return snap.exists;
  }

  async listarSalvos(uid: string): Promise<string[]> {
    const snap = await firestore.collection(SALVOS)
      .where("uid", "==", uid)
      .orderBy("criadoEm", "desc")
      .limit(200)
      .get();
    return snap.docs.map((d) => String(d.data().anuncioId));
  }

  // ---------- Conversas ----------

  async buscarConversa(id: string): Promise<ConversaMarketplace | null> {
    if (!id || id.includes("/")) return null;
    const snap = await firestore.collection(CONVERSAS).doc(id).get();
    return snap.exists ? toConversa(snap) : null;
  }

  /** Cria a conversa (se nova) e grava a mensagem. Devolve se a conversa é nova. */
  async enviarMensagem(
    conversa: ConversaMarketplace,
    mensagem: Omit<MensagemMarketplace, "id">,
    destinatarioId: string,
  ): Promise<{nova: boolean; mensagem: MensagemMarketplace}> {
    const ref = firestore.collection(CONVERSAS).doc(conversa.id);
    const refMsg = ref.collection(MENSAGENS).doc();
    const nova = await firestore.runTransaction(async (tx) => {
      const snap = await tx.get(ref);
      const texto = mensagem.tipo === "foto" ? "📷 Foto" : mensagem.texto ?? "";
      if (!snap.exists) {
        tx.set(ref, limpo({
          ...conversa,
          ultimaMensagemTexto: texto,
          ultimaMensagemEm: mensagem.criadoEm,
          ultimaMensagemAutorId: mensagem.autorId,
          naoLidaPara: [destinatarioId],
          apagadaPara: [],
        }));
        tx.update(firestore.collection(ANUNCIOS).doc(conversa.anuncioId), {
          qtdConversas: FieldValue.increment(1),
        });
      } else {
        tx.update(ref, {
          ultimaMensagemTexto: texto,
          ultimaMensagemEm: mensagem.criadoEm,
          ultimaMensagemAutorId: mensagem.autorId,
          naoLidaPara: FieldValue.arrayUnion(destinatarioId),
          // Mensagem nova faz a conversa reaparecer para quem apagou (Q31).
          apagadaPara: [],
          apagadaPorTodos: false,
        });
      }
      tx.set(refMsg, limpo(mensagem));
      return !snap.exists;
    });
    return {nova, mensagem: {...mensagem, id: refMsg.id}};
  }

  /** Mensagem de sistema em todas as conversas do anúncio (ex.: vendido). */
  async avisarConversasDoAnuncio(
    anuncioId: string,
    texto: string,
    agoraIso: string,
    resumo: ConversaMarketplace["anuncioResumo"],
  ): Promise<void> {
    const snap = await firestore.collection(CONVERSAS).where("anuncioId", "==", anuncioId).get();
    for (const doc of snap.docs) {
      const batch = firestore.batch();
      if (texto) {
        batch.set(doc.ref.collection(MENSAGENS).doc(), {
          autorId: "sistema",
          texto,
          tipo: "sistema",
          criadoEm: agoraIso,
        });
      }
      batch.update(doc.ref, {
        anuncioResumo: resumo,
        ...(texto ?
          {
            ultimaMensagemTexto: texto,
            ultimaMensagemEm: agoraIso,
            ultimaMensagemAutorId: "sistema",
          } :
          {}),
      });
      await batch.commit();
    }
  }

  async listarConversas(
    uid: string,
    aba: "comprando" | "vendendo",
    cursor: string | null,
    limite = 30,
  ): Promise<{itens: ConversaMarketplace[]; proximoCursor: string | null}> {
    let q: Query = firestore.collection(CONVERSAS)
      .where(aba === "vendendo" ? "vendedorId" : "compradorId", "==", uid)
      .orderBy("ultimaMensagemEm", "desc");
    if (cursor) q = q.startAfter(cursor);
    const snap = await q.limit(limite).get();
    const itens = snap.docs.map(toConversa);
    const ultimo = itens[itens.length - 1];
    return {
      itens: itens.filter((c) => !c.apagadaPara.includes(uid)),
      proximoCursor: itens.length === limite && ultimo ? ultimo.ultimaMensagemEm : null,
    };
  }

  async contarNaoLidas(uid: string): Promise<number> {
    const snap = await firestore.collection(CONVERSAS)
      .where("naoLidaPara", "array-contains", uid)
      .count()
      .get();
    return snap.data().count;
  }

  async listarMensagens(
    conversaId: string,
    opcoes: {antes?: string | null; depois?: string | null; limite?: number},
  ): Promise<MensagemMarketplace[]> {
    const col = firestore.collection(CONVERSAS).doc(conversaId).collection(MENSAGENS);
    if (opcoes.depois) {
      const snap = await col.where("criadoEm", ">", opcoes.depois).orderBy("criadoEm", "asc")
        .limit(100).get();
      return snap.docs.map(toMensagem);
    }
    let q: Query = col.orderBy("criadoEm", "desc");
    if (opcoes.antes) q = q.where("criadoEm", "<", opcoes.antes);
    const snap = await q.limit(opcoes.limite ?? 40).get();
    return snap.docs.map(toMensagem).reverse();
  }

  async atualizarConversa(id: string, campos: Record<string, unknown>): Promise<void> {
    await firestore.collection(CONVERSAS).doc(id).update(campos);
  }

  async marcarLida(id: string, uid: string): Promise<void> {
    await firestore.collection(CONVERSAS).doc(id).update({
      naoLidaPara: FieldValue.arrayRemove(uid),
    });
  }

  async apagarParaMim(id: string, uid: string): Promise<void> {
    const ref = firestore.collection(CONVERSAS).doc(id);
    await firestore.runTransaction(async (tx) => {
      const snap = await tx.get(ref);
      if (!snap.exists) return;
      const c = toConversa(snap);
      const apagadaPara = [...new Set([...c.apagadaPara, uid])];
      tx.update(ref, {
        apagadaPara,
        naoLidaPara: FieldValue.arrayRemove(uid),
        apagadaPorTodos: c.participantes.every((p) => apagadaPara.includes(p)),
      });
    });
  }

  async listarConversasDoAnuncio(anuncioId: string): Promise<ConversaMarketplace[]> {
    const snap = await firestore.collection(CONVERSAS).where("anuncioId", "==", anuncioId).get();
    return snap.docs.map(toConversa);
  }

  /** Q31: apagada pelos dois lados some com mensagens e fotos; parada há 1 ano perde as fotos. */
  async limparConversasAbandonadas(antesIso: string): Promise<{apagadas: number; fotos: number}> {
    let apagadas = 0;
    let fotos = 0;
    const deTodos = await firestore.collection(CONVERSAS)
      .where("apagadaPorTodos", "==", true).limit(100).get();
    for (const doc of deTodos.docs) {
      const msgs = await doc.ref.collection(MENSAGENS).get();
      const paths = msgs.docs
        .map((m) => (m.data() as MensagemMarketplace).foto?.path)
        .filter((p): p is string => Boolean(p));
      await this.apagarArquivos(paths);
      await this.apagarEmLotes([...msgs.docs.map((m) => m.ref), doc.ref]);
      apagadas++;
    }
    const paradas = await firestore.collection(CONVERSAS)
      .where("ultimaMensagemEm", "<=", antesIso).limit(100).get();
    for (const doc of paradas.docs) {
      const comFoto = await doc.ref.collection(MENSAGENS).where("tipo", "==", "foto").get();
      if (comFoto.empty) continue;
      await this.apagarArquivos(comFoto.docs
        .map((m) => (m.data() as MensagemMarketplace).foto?.path)
        .filter((p): p is string => Boolean(p)));
      const batch = firestore.batch();
      comFoto.docs.forEach((m) => batch.update(m.ref, {
        tipo: "texto",
        texto: "📷 Foto removida",
        foto: FieldValue.delete(),
      }));
      await batch.commit();
      fotos += comFoto.size;
    }
    return {apagadas, fotos};
  }

  // ---------- Catálogo FIPE ----------

  async listarMarcas(): Promise<MarcaMoto[]> {
    const snap = await firestore.collection(MARCAS).where("ativa", "==", true).get();
    return snap.docs.map((d) => ({...(d.data() as MarcaMoto), id: d.id}));
  }

  async buscarMarca(id: string): Promise<MarcaMoto | null> {
    if (!id || id.includes("/")) return null;
    const snap = await firestore.collection(MARCAS).doc(id).get();
    return snap.exists ? {...(snap.data() as MarcaMoto), id: snap.id} : null;
  }

  async listarModelos(marcaId: string, prefixo: string, limite = 50): Promise<ModeloMoto[]> {
    let q: Query = firestore.collection(MODELOS).where("marcaId", "==", marcaId);
    if (prefixo) {
      q = q.where("nomeNormalizado", ">=", prefixo).where("nomeNormalizado", "<", `${prefixo}`);
    }
    const snap = await q.orderBy("nomeNormalizado").limit(limite).get();
    return snap.docs.map((d) => ({...(d.data() as ModeloMoto), id: d.id}));
  }

  async gravarMarcas(marcas: MarcaMoto[]): Promise<void> {
    await this.gravarEmLotes(MARCAS, marcas);
  }

  async gravarModelos(modelos: ModeloMoto[]): Promise<void> {
    await this.gravarEmLotes(MODELOS, modelos);
  }

  // ---------- Exclusão de conta ----------

  async limparPorUsuario(uid: string): Promise<void> {
    const anuncios = await firestore.collection(ANUNCIOS).where("vendedorId", "==", uid).get();
    for (const doc of anuncios.docs) await this.apagarAnuncio(toAnuncio(doc));
    const salvos = await firestore.collection(SALVOS).where("uid", "==", uid).get();
    await this.apagarEmLotes(salvos.docs.map((d) => d.ref));
    const conversas = await firestore.collection(CONVERSAS)
      .where("participantes", "array-contains", uid).get();
    for (const doc of conversas.docs) {
      await doc.ref.update({
        apagadaPara: FieldValue.arrayUnion(uid),
        naoLidaPara: FieldValue.arrayRemove(uid),
        bloqueada: true,
      });
    }
    await firestore.collection(CONTADORES).doc(uid).delete();
  }

  // ---------- Infra ----------

  async apagarArquivos(paths: string[]): Promise<void> {
    const bucket = adminStorage.bucket();
    await Promise.all(paths.map(async (path) => {
      try {
        await bucket.file(path).delete({ignoreNotFound: true});
      } catch (error) {
        log.warn("Marketplace", "Falha ao apagar arquivo", {path, ...erroDe(error)});
      }
    }));
  }

  private async apagarEmLotes(refs: FirebaseFirestore.DocumentReference[]): Promise<void> {
    for (let i = 0; i < refs.length; i += 400) {
      const batch = firestore.batch();
      refs.slice(i, i + 400).forEach((r) => batch.delete(r));
      await batch.commit();
    }
  }

  private async gravarEmLotes<T extends {id: string}>(colecao: string, itens: T[]): Promise<void> {
    for (let i = 0; i < itens.length; i += 400) {
      const batch = firestore.batch();
      for (const item of itens.slice(i, i + 400)) {
        const {id, ...resto} = item;
        batch.set(firestore.collection(colecao).doc(id), resto, {merge: true});
      }
      await batch.commit();
    }
  }
}
