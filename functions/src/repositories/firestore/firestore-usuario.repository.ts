import type {DocumentSnapshot} from "firebase-admin/firestore";
import {FieldValue, Timestamp} from "firebase-admin/firestore";
import {firestore} from "../../lib/firebase-admin";
import {
  agregadoCheckinVazio,
  categoriasZeradas,
  normalizarSelos,
} from "../../lib/selos";
import type {AgregadoCheckinUsuario, CheckinsPorCategoria} from "../../types/checkin-local";
import type {CategoriaLocal} from "../../types/local";
import {CATEGORIAS_LOCAL} from "../../types/local";
import type {
  CamposBusca,
  CamposBuscaLidos,
  PessoaBusca,
} from "../../types/seguir";
import {LIMITE_BUSCA_PILOTOS} from "../../types/seguir";
import type {
  TipoMoto,
  Usuario,
  UsuarioCreate,
  UsuarioUpdate,
} from "../../types/usuario";
import type {UsuarioRepository} from "../interfaces/usuario.repository";
import {toIso, toIsoOrNull} from "./mapper";
import {tipoContaDe} from "../../lib/vinculo-mochilinha";
import {brasaoDe, lerGrupos, lerResumoUsuario} from "../../lib/motoclube";
import {lerOrganizador} from "../../lib/organizador";
import type {Organizador, StatusOrganizador} from "../../types/organizador";

const COLECAO = "users";
const CAMPOS_PREFIXO: (keyof CamposBusca)[] = [
  "apelidoBusca",
  "primeiroNomeBusca",
  "ultimoNomeBusca",
  "nomeBusca",
];
const CHUNK = 100;
const TIPOS_MOTO: TipoMoto[] = ["trail", "speed", "custom", "naked"];
const emChunks = <T>(itens: T[]): T[][] => {
  const saida: T[][] = [];
  for (let i = 0; i < itens.length; i += CHUNK) {
    saida.push(itens.slice(i, i + CHUNK));
  }
  return saida;
};

const normalizarTipoMoto = (valor: unknown): TipoMoto | null => {
  if (typeof valor !== "string") {
    return null;
  }
  return TIPOS_MOTO.includes(valor as TipoMoto) ? (valor as TipoMoto) : null;
};

const normalizarIds = (valor: unknown): string[] => {
  if (!Array.isArray(valor)) {
    return [];
  }
  return valor.filter((item): item is string =>
    typeof item === "string" && item.length > 0,
  );
};

const normalizarPorCategoria = (valor: unknown): CheckinsPorCategoria => {
  const base = categoriasZeradas();
  if (!valor || typeof valor !== "object") {
    return base;
  }
  const bruto = valor as Record<string, unknown>;
  for (const categoria of CATEGORIAS_LOCAL) {
    const n = bruto[categoria];
    if (typeof n === "number" && Number.isFinite(n) && n >= 0) {
      base[categoria as CategoriaLocal] = Math.floor(n);
    }
  }
  return base;
};

const toAgregado = (data: Record<string, unknown>): AgregadoCheckinUsuario => ({
  locaisVisitadosUnicos: Number(data.locaisVisitadosUnicos ?? 0) || 0,
  locaisVisitadosIds: normalizarIds(data.locaisVisitadosIds),
  checkinsPorCategoria: normalizarPorCategoria(data.checkinsPorCategoria),
  selos: normalizarSelos(data.selos),
});

const contador = (valor: unknown): number => {
  if (typeof valor !== "number" || !Number.isFinite(valor) || valor <= 0) {
    return 0;
  }
  return Math.floor(valor);
};

const textoBusca = (data: Record<string, unknown>, chave: keyof CamposBusca): string => {
  const valor = data[chave];
  return typeof valor === "string" ? valor : "";
};

const campoLido = (
  data: Record<string, unknown>,
  chave: keyof CamposBusca,
): string | null => {
  if (!Object.prototype.hasOwnProperty.call(data, chave)) {
    return null;
  }
  const valor = data[chave];
  return typeof valor === "string" ? valor : null;
};

const toPessoaBusca = (snap: DocumentSnapshot): PessoaBusca => {
  const data = (snap.data() ?? {}) as Record<string, unknown>;
  return {
    uid: snap.id,
    nome: String(data.nome ?? ""),
    apelido: String(data.apelido ?? ""),
    fotoUrl: String(data.fotoUrl ?? ""),
    cidade: String(data.cidade ?? ""),
    tipoConta: tipoContaDe(data.tipoConta),
    motoclube: brasaoDe(lerResumoUsuario(data.motoclube)),
    nomeBusca: textoBusca(data, "nomeBusca"),
    apelidoBusca: textoBusca(data, "apelidoBusca"),
    primeiroNomeBusca: textoBusca(data, "primeiroNomeBusca"),
    ultimoNomeBusca: textoBusca(data, "ultimoNomeBusca"),
  };
};

const toUsuario = (snap: DocumentSnapshot): Usuario => {
  const data = snap.data() ?? {};
  const agregado = toAgregado(data);
  return {
    uid: snap.id,
    nome: String(data.nome ?? ""),
    apelido: String(data.apelido ?? ""),
    moto: String(data.moto ?? ""),
    tipoMoto: normalizarTipoMoto(data.tipoMoto),
    pilotagem: data.pilotagem ?? "tranquila",
    fotoUrl: String(data.fotoUrl ?? ""),
    cidade: String(data.cidade ?? ""),
    garupaFrequente: Boolean(data.garupaFrequente),
    tipoConta: tipoContaDe(data.tipoConta),
    admin: Boolean(data.admin),
    sosSirene: data.sosSirene !== false,
    marketplaceMensagens: data.marketplaceMensagens !== false,
    fotosEventos: data.fotosEventos !== false,
    aparecerNosRankings: data.aparecerNosRankings !== false,
    verificadoLocalizacaoAoVivo: data.verificadoLocalizacaoAoVivo === true,
    verificadoLocalizacaoAoVivoEm: toIsoOrNull(data.verificadoLocalizacaoAoVivoEm),
    verificadoLocalizacaoAoVivoPor: typeof data.verificadoLocalizacaoAoVivoPor === "string" ?
      data.verificadoLocalizacaoAoVivoPor : null,
    motoclube: lerResumoUsuario(data.motoclube),
    grupos: lerGrupos(data.grupos),
    organizador: lerOrganizador(data.organizador, toIsoOrNull),
    emMemoria: data.emMemoria === true,
    locaisVisitadosUnicos: agregado.locaisVisitadosUnicos,
    selos: agregado.selos,
    seguindo: contador(data.seguindo),
    seguidores: contador(data.seguidores),
    createdAt: toIso(data.createdAt),
  };
};

export class FirestoreUsuarioRepository implements UsuarioRepository {
  async buscarPorId(uid: string): Promise<Usuario | null> {
    const snap = await firestore.collection(COLECAO).doc(uid).get();
    if (!snap.exists) {
      return null;
    }
    return toUsuario(snap);
  }

  async definirVerificadoLocalizacao(
    uid: string,
    ativo: boolean,
    adminUid: string,
  ): Promise<Usuario | null> {
    const ref = firestore.collection(COLECAO).doc(uid);
    const snap = await ref.get();
    if (!snap.exists) {
      return null;
    }
    await ref.update({
      verificadoLocalizacaoAoVivo: ativo,
      verificadoLocalizacaoAoVivoEm: ativo ? FieldValue.serverTimestamp() : null,
      verificadoLocalizacaoAoVivoPor: ativo ? adminUid : null,
    });
    return this.buscarPorId(uid);
  }

  async definirOrganizador(uid: string, org: Organizador | null): Promise<Usuario | null> {
    const ref = firestore.collection(COLECAO).doc(uid);
    const snap = await ref.get();
    if (!snap.exists) {
      return null;
    }
    const quando = (iso: string | null) => iso ? Timestamp.fromDate(new Date(iso)) : null;
    await ref.update({
      organizador: org ? {
        ...org,
        pedidoEm: quando(org.pedidoEm),
        decididoEm: quando(org.decididoEm),
      } : FieldValue.delete(),
    });
    return this.buscarPorId(uid);
  }

  async listarOrganizadores(status: StatusOrganizador): Promise<Usuario[]> {
    const snap = await firestore
      .collection(COLECAO)
      .where("organizador.status", "==", status)
      .limit(200)
      .get();
    return snap.docs.map(toUsuario);
  }

  async contarOrganizadores(status: StatusOrganizador): Promise<number> {
    const snap = await firestore
      .collection(COLECAO)
      .where("organizador.status", "==", status)
      .count()
      .get();
    return snap.data().count;
  }

  async listarAdmins(): Promise<string[]> {
    const snap = await firestore
      .collection(COLECAO)
      .where("admin", "==", true)
      .limit(50)
      .select()
      .get();
    return snap.docs.map((d) => d.id);
  }

  async buscarPorIds(uids: string[]): Promise<Usuario[]> {
    const unicos = [...new Set(uids)].filter(Boolean);
    if (unicos.length === 0) {
      return [];
    }

    const encontrados: Usuario[] = [];
    for (const chunk of emChunks(unicos)) {
      const refs = chunk.map((uid) => firestore.collection(COLECAO).doc(uid));
      const snaps = await firestore.getAll(...refs);
      for (const snap of snaps) {
        if (snap.exists) {
          encontrados.push(toUsuario(snap));
        }
      }
    }
    return encontrados;
  }

  async buscarPorApelido(apelido: string): Promise<Usuario[]> {
    const snap = await firestore
      .collection(COLECAO)
      .where("apelido", "==", apelido)
      .limit(2)
      .get();
    return snap.docs.map((doc) => toUsuario(doc));
  }

  async buscarAgregadoCheckin(
    uid: string,
  ): Promise<AgregadoCheckinUsuario | null> {
    const snap = await firestore.collection(COLECAO).doc(uid).get();
    if (!snap.exists) {
      return null;
    }
    return toAgregado(snap.data() ?? {});
  }

  async salvarAgregadoCheckin(
    uid: string,
    dados: AgregadoCheckinUsuario,
  ): Promise<void> {
    const ref = firestore.collection(COLECAO).doc(uid);
    await ref.set(
      {
        locaisVisitadosUnicos: dados.locaisVisitadosUnicos,
        locaisVisitadosIds: dados.locaisVisitadosIds,
        checkinsPorCategoria: dados.checkinsPorCategoria,
        selos: dados.selos,
      },
      {merge: true},
    );
  }

  async criar(
    uid: string,
    dados: UsuarioCreate,
    busca: CamposBusca,
  ): Promise<Usuario> {
    const vazio = agregadoCheckinVazio();
    const ref = firestore.collection(COLECAO).doc(uid);
    await ref.set({
      ...dados,
      ...vazio,
      ...busca,
      seguindo: 0,
      seguidores: 0,
      createdAt: FieldValue.serverTimestamp(),
    });
    const criado = await this.buscarPorId(uid);
    return criado as Usuario;
  }

  async atualizar(
    uid: string,
    dados: UsuarioUpdate,
    busca: CamposBusca,
  ): Promise<Usuario | null> {
    const ref = firestore.collection(COLECAO).doc(uid);
    const snap = await ref.get();
    if (!snap.exists) {
      return null;
    }
    await ref.update({...dados, ...busca});
    return this.buscarPorId(uid);
  }

  async definirSosSirene(uid: string, valor: boolean): Promise<Usuario | null> {
    const ref = firestore.collection(COLECAO).doc(uid);
    const snap = await ref.get();
    if (!snap.exists) {
      return null;
    }
    await ref.update({sosSirene: valor});
    return this.buscarPorId(uid);
  }

  async definirMarketplaceMensagens(uid: string, valor: boolean): Promise<Usuario | null> {
    const ref = firestore.collection(COLECAO).doc(uid);
    const snap = await ref.get();
    if (!snap.exists) {
      return null;
    }
    await ref.update({marketplaceMensagens: valor});
    return this.buscarPorId(uid);
  }

  async definirFotosEventos(uid: string, valor: boolean): Promise<Usuario | null> {
    const ref = firestore.collection(COLECAO).doc(uid);
    const snap = await ref.get();
    if (!snap.exists) {
      return null;
    }
    await ref.update({fotosEventos: valor});
    return this.buscarPorId(uid);
  }

  async definirAparecerNosRankings(uid: string, valor: boolean): Promise<Usuario | null> {
    const ref = firestore.collection(COLECAO).doc(uid);
    const snap = await ref.get();
    if (!snap.exists) {
      return null;
    }
    await ref.update({aparecerNosRankings: valor});
    return this.buscarPorId(uid);
  }

  async remover(uid: string): Promise<boolean> {
    const ref = firestore.collection(COLECAO).doc(uid);
    const snap = await ref.get();
    if (!snap.exists) {
      return false;
    }
    await ref.delete();
    return true;
  }

  async lerCamposBusca(uid: string): Promise<CamposBuscaLidos | null> {
    const snap = await firestore.collection(COLECAO).doc(uid).get();
    if (!snap.exists) {
      return null;
    }
    const data = (snap.data() ?? {}) as Record<string, unknown>;
    return {
      nomeBusca: campoLido(data, "nomeBusca"),
      apelidoBusca: campoLido(data, "apelidoBusca"),
      primeiroNomeBusca: campoLido(data, "primeiroNomeBusca"),
      ultimoNomeBusca: campoLido(data, "ultimoNomeBusca"),
    };
  }

  async gravarCamposBusca(uid: string, campos: CamposBusca): Promise<void> {
    await firestore.collection(COLECAO).doc(uid).update({...campos});
  }

  async buscarPorPrefixo(termo: string): Promise<PessoaBusca[]> {
    if (!termo) {
      return [];
    }
    const fim = `${termo}\uf8ff`;
    const listas = await Promise.all(CAMPOS_PREFIXO.map(async (campo) => {
      const snap = await firestore
        .collection(COLECAO)
        .where(campo, ">=", termo)
        .where(campo, "<=", fim)
        .limit(LIMITE_BUSCA_PILOTOS)
        .get();
      return snap.docs.map(toPessoaBusca);
    }));

    const porUid = new Map<string, PessoaBusca>();
    for (const lista of listas) {
      for (const pessoa of lista) {
        if (!porUid.has(pessoa.uid)) {
          porUid.set(pessoa.uid, pessoa);
        }
      }
    }
    return [...porUid.values()];
  }
}
