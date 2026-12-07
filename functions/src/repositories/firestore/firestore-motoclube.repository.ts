import type {DocumentSnapshot, Transaction} from "firebase-admin/firestore";
import {FieldValue, Timestamp} from "firebase-admin/firestore";
import {firestore} from "../../lib/firebase-admin";
import {
  camposBuscaClube,
  lerResumoUsuario,
  resumoUsuario,
  statusEfetivo,
} from "../../lib/motoclube";
import {normalizarBusca} from "../../lib/busca-piloto";
import type {
  ConviteMotoclube,
  MembroMotoclube,
  MotivoEncerramentoMembro,
  Motoclube,
  MotoclubeCreate,
  MotoclubePatch,
  PapelMotoclube,
  StatusConviteMotoclube,
} from "../../types/motoclube";
import type {
  MotoclubeRepository,
  ResultadoAceiteConvite,
  ResultadoCriarClube,
  ResultadoEncerrar,
} from "../interfaces/motoclube.repository";
import {toIso, toIsoOrNull} from "./mapper";

const CLUBES = "motoclubes";
const MEMBROS = "membrosmotoclube";
const CONVITES = "convitesmotoclube";
const USERS = "users";

const idMembro = (clubeId: string, uid: string): string => `${clubeId}_${uid}`;
const idValido = (id: string): boolean => Boolean(id) && !id.includes("/");

const numero = (v: unknown): number | null =>
  typeof v === "number" && Number.isFinite(v) ? v : null;

const toClube = (snap: DocumentSnapshot): Motoclube => {
  const d = snap.data() ?? {};
  return {
    id: snap.id,
    slug: String(d.slug ?? ""),
    nome: String(d.nome ?? ""),
    nomeBusca: String(d.nomeBusca ?? ""),
    sigla: String(d.sigla ?? ""),
    siglaBusca: String(d.siglaBusca ?? ""),
    brasaoUrl: String(d.brasaoUrl ?? ""),
    capaUrl: typeof d.capaUrl === "string" && d.capaUrl ? d.capaUrl : null,
    cidade: String(d.cidade ?? ""),
    uf: String(d.uf ?? ""),
    sedeLat: numero(d.sedeLat),
    sedeLng: numero(d.sedeLng),
    anoFundacao: numero(d.anoFundacao),
    descricao: String(d.descricao ?? ""),
    instagram: typeof d.instagram === "string" && d.instagram ? d.instagram : null,
    liderId: typeof d.liderId === "string" && d.liderId ? d.liderId : null,
    semLider: d.semLider === true,
    totalMembros: Math.max(0, numero(d.totalMembros) ?? 0),
    totalRolesRealizados: Math.max(0, numero(d.totalRolesRealizados) ?? 0),
    kmJuntos: Math.max(0, numero(d.kmJuntos) ?? 0),
    status: d.status === "arquivado" ? "arquivado" : "ativo",
    criadoPor: String(d.criadoPor ?? ""),
    createdAt: toIso(d.createdAt),
    updatedAt: toIso(d.updatedAt),
    arquivadoEm: toIsoOrNull(d.arquivadoEm),
  };
};

const toMembro = (snap: DocumentSnapshot): MembroMotoclube => {
  const d = snap.data() ?? {};
  return {
    id: snap.id,
    motoclubeId: String(d.motoclubeId ?? ""),
    usuarioId: String(d.usuarioId ?? ""),
    papel: d.papel === "lider" ? "lider" : "membro",
    cargo: typeof d.cargo === "string" && d.cargo ? d.cargo : null,
    status: d.status === "ativo" ? "ativo" : "encerrado",
    motivoEncerramento: typeof d.motivoEncerramento === "string" ?
      d.motivoEncerramento as MotivoEncerramentoMembro : null,
    entrouEm: toIso(d.entrouEm),
    encerradoEm: toIsoOrNull(d.encerradoEm),
    nomeBusca: String(d.nomeBusca ?? ""),
  };
};

const STATUS_CONVITE: StatusConviteMotoclube[] =
  ["pendente", "aceito", "recusado", "cancelado", "expirado"];

const toConvite = (snap: DocumentSnapshot): ConviteMotoclube => {
  const d = snap.data() ?? {};
  return {
    id: snap.id,
    motoclubeId: String(d.motoclubeId ?? ""),
    convidadoId: String(d.convidadoId ?? ""),
    convidadoPor: String(d.convidadoPor ?? ""),
    status: STATUS_CONVITE.includes(d.status) ? d.status : "cancelado",
    expiraEm: toIso(d.expiraEm),
    createdAt: toIso(d.createdAt),
    respondidoEm: toIsoOrNull(d.respondidoEm),
  };
};

const nomeBuscaDoUsuario = (snap: DocumentSnapshot): string => {
  const d = snap.data() ?? {};
  return normalizarBusca(`${String(d.nome ?? "")} ${String(d.apelido ?? "")}`);
};

const ts = (iso: string): Timestamp => Timestamp.fromDate(new Date(iso));

/** Campos que entram no resumo de `users.motoclube`. */
const CAMPOS_RESUMO = ["nome", "sigla", "brasaoUrl", "slug"] as const;

export class FirestoreMotoclubeRepository implements MotoclubeRepository {
  private col(nome: string) {
    return firestore.collection(nome);
  }

  async criar(dados: MotoclubeCreate): Promise<ResultadoCriarClube> {
    const ref = this.col(CLUBES).doc();
    return firestore.runTransaction(async (tx) => {
      const [slugSnap, liderSnap] = await Promise.all([
        tx.get(this.col(CLUBES).where("slug", "==", dados.slug).limit(1)),
        tx.get(this.col(USERS).doc(dados.liderId)),
      ]);
      if (!slugSnap.empty) return {ok: false as const, motivo: "slug" as const};
      if (!liderSnap.exists) return {ok: false as const, motivo: "lider_ausente" as const};
      const atual = lerResumoUsuario(liderSnap.get("motoclube"));
      if (atual) {
        return {ok: false as const, motivo: "lider_com_clube" as const, clubeDoLider: atual.nome};
      }
      const agora = FieldValue.serverTimestamp();
      const doc = {
        id: ref.id,
        ...dados,
        ...camposBuscaClube(dados.nome, dados.sigla),
        semLider: false,
        totalMembros: 1,
        totalRolesRealizados: 0,
        kmJuntos: 0,
        status: "ativo",
        createdAt: agora,
        updatedAt: agora,
        arquivadoEm: null,
      };
      tx.set(ref, doc);
      tx.set(this.col(MEMBROS).doc(idMembro(ref.id, dados.liderId)), {
        id: idMembro(ref.id, dados.liderId),
        motoclubeId: ref.id,
        usuarioId: dados.liderId,
        papel: "lider",
        cargo: null,
        status: "ativo",
        motivoEncerramento: null,
        entrouEm: agora,
        encerradoEm: null,
        nomeBusca: nomeBuscaDoUsuario(liderSnap),
      });
      tx.update(liderSnap.ref, {
        motoclube: resumoUsuario({id: ref.id, ...dados}, "lider", null),
      });
      return {ok: true as const, clube: null as unknown as Motoclube};
    }).then(async (r) => {
      if (!r.ok) return r;
      return {ok: true as const, clube: toClube(await ref.get())};
    });
  }

  async buscarPorId(id: string): Promise<Motoclube | null> {
    if (!idValido(id)) return null;
    const snap = await this.col(CLUBES).doc(id).get();
    return snap.exists ? toClube(snap) : null;
  }

  async buscarPorSlug(slug: string): Promise<Motoclube | null> {
    if (!slug) return null;
    const snap = await this.col(CLUBES).where("slug", "==", slug).limit(1).get();
    return snap.empty ? null : toClube(snap.docs[0]);
  }

  async buscarPorIds(ids: string[]): Promise<Motoclube[]> {
    const unicos = [...new Set(ids.filter(idValido))];
    if (unicos.length === 0) return [];
    const snaps = await firestore.getAll(...unicos.map((id) => this.col(CLUBES).doc(id)));
    return snaps.filter((s) => s.exists).map(toClube);
  }

  async slugsComPrefixo(base: string): Promise<string[]> {
    const snap = await this.col(CLUBES)
      .where("slug", ">=", base)
      .where("slug", "<=", `${base}`)
      .get();
    return snap.docs.map((d) => String(d.get("slug") ?? ""));
  }

  async listar(filtro: {status?: "ativo" | "arquivado"}): Promise<Motoclube[]> {
    const consulta = filtro.status ?
      this.col(CLUBES).where("status", "==", filtro.status) :
      this.col(CLUBES);
    const snap = await consulta.get();
    return snap.docs.map(toClube);
  }

  async atualizar(id: string, patch: MotoclubePatch): Promise<Motoclube | null | "slug"> {
    if (!idValido(id)) return null;
    const ref = this.col(CLUBES).doc(id);
    const antes = await ref.get();
    if (!antes.exists) return null;
    const atual = toClube(antes);
    if (patch.slug && patch.slug !== atual.slug) {
      const ocupado = await this.buscarPorSlug(patch.slug);
      if (ocupado && ocupado.id !== id) return "slug";
    }
    const gravar: Record<string, unknown> = {...patch, updatedAt: FieldValue.serverTimestamp()};
    if (patch.nome !== undefined || patch.sigla !== undefined) {
      Object.assign(gravar, camposBuscaClube(patch.nome ?? atual.nome, patch.sigla ?? atual.sigla));
    }
    await ref.update(gravar);
    const depois = toClube(await ref.get());
    const mudouResumo = CAMPOS_RESUMO.some(
      (c) => patch[c] !== undefined && patch[c] !== atual[c],
    );
    if (mudouResumo) {
      const membros = await this.listarMembrosAtivos(id);
      await this.gravarEmLote(membros.map((m) => ({
        ref: this.col(USERS).doc(m.usuarioId),
        dados: {motoclube: resumoUsuario(depois, m.papel, m.cargo)},
      })));
    }
    return depois;
  }

  private async gravarEmLote(
    itens: {ref: FirebaseFirestore.DocumentReference; dados: Record<string, unknown>}[],
  ): Promise<void> {
    for (let i = 0; i < itens.length; i += 400) {
      const batch = firestore.batch();
      for (const item of itens.slice(i, i + 400)) {
        batch.set(item.ref, item.dados, {merge: true});
      }
      await batch.commit();
    }
  }

  async arquivar(id: string, agoraIso: string): Promise<Motoclube | null> {
    const clube = await this.buscarPorId(id);
    if (!clube) return null;
    const [membros, convites] = await Promise.all([
      this.listarMembrosAtivos(id),
      this.listarConvitesDoClube(id, "pendente"),
    ]);
    const quando = ts(agoraIso);
    await this.gravarEmLote([
      ...membros.flatMap((m) => [
        {
          ref: this.col(MEMBROS).doc(m.id),
          dados: {status: "encerrado", motivoEncerramento: "arquivado", encerradoEm: quando},
        },
        {ref: this.col(USERS).doc(m.usuarioId), dados: {motoclube: null}},
      ]),
      ...convites.map((c) => ({
        ref: this.col(CONVITES).doc(c.id),
        dados: {status: "cancelado", respondidoEm: quando},
      })),
    ]);
    await this.col(CLUBES).doc(id).update({
      status: "arquivado",
      arquivadoEm: quando,
      totalMembros: 0,
      updatedAt: FieldValue.serverTimestamp(),
    });
    return this.buscarPorId(id);
  }

  async atualizarEstatisticas(
    id: string,
    valores: {totalRolesRealizados: number; kmJuntos: number},
  ): Promise<void> {
    if (!idValido(id)) return;
    await this.col(CLUBES).doc(id).update(valores);
  }

  async membroAtivoDoUsuario(uid: string): Promise<MembroMotoclube | null> {
    if (!idValido(uid)) return null;
    const snap = await this.col(MEMBROS)
      .where("usuarioId", "==", uid)
      .where("status", "==", "ativo")
      .limit(1)
      .get();
    return snap.empty ? null : toMembro(snap.docs[0]);
  }

  async membro(clubeId: string, uid: string): Promise<MembroMotoclube | null> {
    if (!idValido(clubeId) || !idValido(uid)) return null;
    const snap = await this.col(MEMBROS).doc(idMembro(clubeId, uid)).get();
    return snap.exists ? toMembro(snap) : null;
  }

  async listarMembrosAtivos(clubeId: string): Promise<MembroMotoclube[]> {
    if (!idValido(clubeId)) return [];
    const snap = await this.col(MEMBROS)
      .where("motoclubeId", "==", clubeId)
      .where("status", "==", "ativo")
      .get();
    return snap.docs.map(toMembro);
  }

  async uidsQueJaForamMembros(clubeId: string): Promise<string[]> {
    if (!idValido(clubeId)) return [];
    const snap = await this.col(MEMBROS).where("motoclubeId", "==", clubeId).get();
    return snap.docs.map((d) => String(d.get("usuarioId") ?? "")).filter(Boolean);
  }

  async encerrarMembro(
    clubeId: string,
    uid: string,
    motivo: MotivoEncerramentoMembro,
    agoraIso: string,
  ): Promise<ResultadoEncerrar> {
    if (!idValido(clubeId) || !idValido(uid)) return {ok: false, motivo: "ausente"};
    const refClube = this.col(CLUBES).doc(clubeId);
    const refMembro = this.col(MEMBROS).doc(idMembro(clubeId, uid));
    const r = await firestore.runTransaction(async (tx) => {
      const refUser = this.col(USERS).doc(uid);
      const [sc, sm, su] = await Promise.all([
        tx.get(refClube),
        tx.get(refMembro),
        tx.get(refUser),
      ]);
      if (!sc.exists || !sm.exists) return {ok: false as const};
      const membro = toMembro(sm);
      if (membro.status !== "ativo") return {ok: false as const};
      const eraLider = membro.papel === "lider";
      tx.update(refMembro, {
        status: "encerrado",
        motivoEncerramento: motivo,
        encerradoEm: ts(agoraIso),
      });
      const patchClube: Record<string, unknown> = {
        totalMembros: FieldValue.increment(-1),
        updatedAt: FieldValue.serverTimestamp(),
      };
      if (eraLider) {
        patchClube.liderId = null;
        patchClube.semLider = true;
      }
      tx.update(refClube, patchClube);
      // Conta já apagada: não recria o doc de `users`.
      if (su.exists && lerResumoUsuario(su.get("motoclube"))?.id === clubeId) {
        tx.update(refUser, {motoclube: null});
      }
      return {ok: true as const, eraLider};
    });
    if (!r.ok) return {ok: false, motivo: "ausente"};
    const clube = await this.buscarPorId(clubeId);
    return {ok: true, clube: clube as Motoclube, eraLider: r.eraLider};
  }

  async atualizarCargo(clubeId: string, uid: string, cargo: string | null): Promise<boolean> {
    const clube = await this.buscarPorId(clubeId);
    const membro = await this.membro(clubeId, uid);
    if (!clube || !membro || membro.status !== "ativo") return false;
    const batch = firestore.batch();
    batch.update(this.col(MEMBROS).doc(membro.id), {cargo});
    batch.set(
      this.col(USERS).doc(uid),
      {motoclube: resumoUsuario(clube, membro.papel, cargo)},
      {merge: true},
    );
    await batch.commit();
    return true;
  }

  private trocarPapel(
    tx: Transaction,
    clube: Motoclube,
    uid: string,
    papel: PapelMotoclube,
    cargo: string | null,
  ): void {
    tx.update(this.col(MEMBROS).doc(idMembro(clube.id, uid)), {papel});
    tx.set(
      this.col(USERS).doc(uid),
      {motoclube: resumoUsuario(clube, papel, cargo)},
      {merge: true},
    );
  }

  async transferirLideranca(clubeId: string, deUid: string, paraUid: string): Promise<boolean> {
    const refClube = this.col(CLUBES).doc(clubeId);
    return firestore.runTransaction(async (tx) => {
      const [sc, sDe, sPara] = await Promise.all([
        tx.get(refClube),
        tx.get(this.col(MEMBROS).doc(idMembro(clubeId, deUid))),
        tx.get(this.col(MEMBROS).doc(idMembro(clubeId, paraUid))),
      ]);
      if (!sc.exists || !sDe.exists || !sPara.exists) return false;
      const clube = toClube(sc);
      const de = toMembro(sDe);
      const para = toMembro(sPara);
      if (clube.liderId !== deUid || de.status !== "ativo" || de.papel !== "lider") return false;
      if (para.status !== "ativo") return false;
      this.trocarPapel(tx, clube, deUid, "membro", de.cargo);
      this.trocarPapel(tx, clube, paraUid, "lider", para.cargo);
      tx.update(refClube, {
        liderId: paraUid,
        semLider: false,
        updatedAt: FieldValue.serverTimestamp(),
      });
      return true;
    });
  }

  async definirLiderAdmin(
    clubeId: string,
    novoUid: string,
    agoraIso: string,
  ): Promise<{ok: true} | {ok: false; motivo: "ausente" | "outro_clube"; clubeDoUsuario?: string}> {
    const refClube = this.col(CLUBES).doc(clubeId);
    return firestore.runTransaction(async (tx) => {
      const [sc, su, sm] = await Promise.all([
        tx.get(refClube),
        tx.get(this.col(USERS).doc(novoUid)),
        tx.get(this.col(MEMBROS).doc(idMembro(clubeId, novoUid))),
      ]);
      if (!sc.exists || !su.exists) return {ok: false as const, motivo: "ausente" as const};
      const clube = toClube(sc);
      if (clube.liderId === novoUid) return {ok: true as const};
      const resumo = lerResumoUsuario(su.get("motoclube"));
      const jaMembro = sm.exists && toMembro(sm).status === "ativo";
      if (resumo && resumo.id !== clubeId) {
        return {ok: false as const, motivo: "outro_clube" as const, clubeDoUsuario: resumo.nome};
      }
      let liderAntigo: MembroMotoclube | null = null;
      if (clube.liderId) {
        const sl = await tx.get(this.col(MEMBROS).doc(idMembro(clubeId, clube.liderId)));
        liderAntigo = sl.exists ? toMembro(sl) : null;
      }
      if (liderAntigo && liderAntigo.status === "ativo") {
        this.trocarPapel(tx, clube, liderAntigo.usuarioId, "membro", liderAntigo.cargo);
      }
      const patchClube: Record<string, unknown> = {
        liderId: novoUid,
        semLider: false,
        updatedAt: FieldValue.serverTimestamp(),
      };
      if (jaMembro) {
        this.trocarPapel(tx, clube, novoUid, "lider", toMembro(sm).cargo);
      } else {
        tx.set(this.col(MEMBROS).doc(idMembro(clubeId, novoUid)), {
          id: idMembro(clubeId, novoUid),
          motoclubeId: clubeId,
          usuarioId: novoUid,
          papel: "lider",
          cargo: null,
          status: "ativo",
          motivoEncerramento: null,
          entrouEm: ts(agoraIso),
          encerradoEm: null,
          nomeBusca: nomeBuscaDoUsuario(su),
        });
        tx.update(su.ref, {motoclube: resumoUsuario(clube, "lider", null)});
        patchClube.totalMembros = FieldValue.increment(1);
      }
      tx.update(refClube, patchClube);
      return {ok: true as const};
    });
  }

  async criarConvite(dados: {
    motoclubeId: string;
    convidadoId: string;
    convidadoPor: string;
    expiraEm: string;
  }): Promise<ConviteMotoclube> {
    const ref = this.col(CONVITES).doc();
    await ref.set({
      id: ref.id,
      ...dados,
      status: "pendente",
      expiraEm: ts(dados.expiraEm),
      createdAt: FieldValue.serverTimestamp(),
      respondidoEm: null,
    });
    return toConvite(await ref.get());
  }

  async buscarConvite(id: string): Promise<ConviteMotoclube | null> {
    if (!idValido(id)) return null;
    const snap = await this.col(CONVITES).doc(id).get();
    return snap.exists ? toConvite(snap) : null;
  }

  async listarConvitesDoClube(
    clubeId: string,
    status?: StatusConviteMotoclube,
  ): Promise<ConviteMotoclube[]> {
    if (!idValido(clubeId)) return [];
    let q = this.col(CONVITES).where("motoclubeId", "==", clubeId);
    if (status) q = q.where("status", "==", status);
    const snap = await q.get();
    return snap.docs.map(toConvite).sort((a, b) => b.createdAt.localeCompare(a.createdAt));
  }

  async listarConvitesDoUsuario(
    uid: string,
    status?: StatusConviteMotoclube,
  ): Promise<ConviteMotoclube[]> {
    if (!idValido(uid)) return [];
    let q = this.col(CONVITES).where("convidadoId", "==", uid);
    if (status) q = q.where("status", "==", status);
    const snap = await q.get();
    return snap.docs.map(toConvite).sort((a, b) => b.createdAt.localeCompare(a.createdAt));
  }

  async responderConvite(
    id: string,
    status: StatusConviteMotoclube,
    agoraIso: string,
  ): Promise<boolean> {
    if (!idValido(id)) return false;
    const ref = this.col(CONVITES).doc(id);
    return firestore.runTransaction(async (tx) => {
      const snap = await tx.get(ref);
      if (!snap.exists || snap.get("status") !== "pendente") return false;
      tx.update(ref, {status, respondidoEm: ts(agoraIso)});
      return true;
    });
  }

  async aceitarConvite(id: string, agora: Date): Promise<ResultadoAceiteConvite> {
    if (!idValido(id)) return {ok: false, motivo: "ausente"};
    const ref = this.col(CONVITES).doc(id);
    const agoraIso = agora.toISOString();
    const r = await firestore.runTransaction(async (tx) => {
      const sConv = await tx.get(ref);
      if (!sConv.exists) return {ok: false as const, motivo: "ausente" as const};
      const convite = toConvite(sConv);
      const efetivo = statusEfetivo(convite, agora);
      if (efetivo === "expirado") {
        tx.update(ref, {status: "expirado"});
        return {ok: false as const, motivo: "expirado" as const};
      }
      if (efetivo !== "pendente") return {ok: false as const, motivo: "status" as const};
      const refClube = this.col(CLUBES).doc(convite.motoclubeId);
      const refUser = this.col(USERS).doc(convite.convidadoId);
      const [sClube, sUser, outros] = await Promise.all([
        tx.get(refClube),
        tx.get(refUser),
        tx.get(this.col(CONVITES)
          .where("convidadoId", "==", convite.convidadoId)
          .where("status", "==", "pendente")),
      ]);
      if (!sClube.exists || sClube.get("status") !== "ativo") {
        return {ok: false as const, motivo: "clube_inativo" as const};
      }
      if (!sUser.exists) return {ok: false as const, motivo: "ausente" as const};
      if (lerResumoUsuario(sUser.get("motoclube"))) {
        return {ok: false as const, motivo: "ja_tem_clube" as const};
      }
      const clube = toClube(sClube);
      const refMembro = this.col(MEMBROS).doc(idMembro(clube.id, convite.convidadoId));
      tx.set(refMembro, {
        id: refMembro.id,
        motoclubeId: clube.id,
        usuarioId: convite.convidadoId,
        papel: "membro",
        cargo: null,
        status: "ativo",
        motivoEncerramento: null,
        entrouEm: ts(agoraIso),
        encerradoEm: null,
        nomeBusca: nomeBuscaDoUsuario(sUser),
      });
      tx.update(refClube, {
        totalMembros: FieldValue.increment(1),
        updatedAt: FieldValue.serverTimestamp(),
      });
      tx.update(refUser, {motoclube: resumoUsuario(clube, "membro", null)});
      tx.update(ref, {status: "aceito", respondidoEm: ts(agoraIso)});
      const cancelados: string[] = [];
      for (const doc of outros.docs) {
        if (doc.id === id) continue;
        tx.update(doc.ref, {status: "cancelado", respondidoEm: ts(agoraIso)});
        cancelados.push(doc.id);
      }
      return {ok: true as const, cancelados, clubeId: clube.id};
    });
    if (!r.ok) return r;
    const clube = await this.buscarPorId(r.clubeId);
    return {ok: true, clube: clube as Motoclube, cancelados: r.cancelados};
  }

  async cancelarConvitesDe(uid: string, agoraIso: string): Promise<number> {
    if (!idValido(uid)) return 0;
    const [recebidos, enviados] = await Promise.all([
      this.col(CONVITES).where("convidadoId", "==", uid).where("status", "==", "pendente").get(),
      this.col(CONVITES).where("convidadoPor", "==", uid).where("status", "==", "pendente").get(),
    ]);
    const docs = [...recebidos.docs, ...enviados.docs];
    await this.gravarEmLote(docs.map((d) => ({
      ref: d.ref,
      dados: {status: "cancelado", respondidoEm: ts(agoraIso)},
    })));
    return docs.length;
  }
}
