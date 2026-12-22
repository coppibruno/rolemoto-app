import type {DocumentSnapshot} from "firebase-admin/firestore";
import {FieldValue} from "firebase-admin/firestore";
import {firestore} from "../../lib/firebase-admin";
import type {
  DiaSemana,
  FacilidadeLocal,
  HorarioDiaLocal,
  Local,
  LocalCreate,
  LocalPublicacao,
  TipoLocal,
} from "../../types/local";
import {categoriaDoDocumento, tipoDoDocumento} from "../../lib/tipo-local";
import {DIAS_SEMANA} from "../../types/local";
import type {Liberacao} from "../../types/liberacao";
import type {LocalRepository} from "../interfaces/local.repository";
import {toIso} from "./mapper";
import {reservarYmd} from "./reservar-ymd";

const COLECAO = "locais";

const lerPlano = (valor: unknown): Liberacao | null => {
  if (!valor || typeof valor !== "object") return null;
  const bruto = valor as Record<string, unknown>;
  return {
    ativo: bruto.ativo === true,
    liberadoPor: typeof bruto.liberadoPor === "string" ? bruto.liberadoPor : "",
    liberadoEm: typeof bruto.liberadoEm === "string" ? bruto.liberadoEm : "",
    ...(typeof bruto.ate === "string" && bruto.ate ? {ate: bruto.ate} : {}),
  };
};
const CHUNK = 100;
const LIMITE_FOTOS_LOCAL = 5;

const listaDeTextos = (valor: unknown): string[] => {
  if (!Array.isArray(valor)) {
    return [];
  }
  const saida: string[] = [];
  for (const item of valor) {
    if (typeof item !== "string") {
      continue;
    }
    const texto = item.trim();
    if (!texto || saida.includes(texto)) {
      continue;
    }
    saida.push(texto);
    if (saida.length === LIMITE_FOTOS_LOCAL) {
      break;
    }
  }
  return saida;
};

/** Galeria persistida, ou a capa antiga quando o documento ainda não tem a lista. */
const fotosDoDocumento = (data: {
  fotosUrls?: unknown;
  fotoFachadaUrl?: unknown;
}): {fotoFachadaUrl: string; fotosUrls: string[]} => {
  const lista = listaDeTextos(data.fotosUrls);
  const capa = String(data.fotoFachadaUrl ?? "").trim();
  const fotosUrls = lista.length > 0 ? lista : (capa ? [capa] : []);
  return {
    fotoFachadaUrl: fotosUrls[0] ?? "",
    fotosUrls,
  };
};

const emChunks = <T>(itens: T[]): T[][] => {
  const saida: T[][] = [];
  for (let i = 0; i < itens.length; i += CHUNK) {
    saida.push(itens.slice(i, i + CHUNK));
  }
  return saida;
};

const toHora = (valor: unknown): string | null =>
  typeof valor === "string" && valor.trim() ? valor.trim() : null;

const toHorarioDia = (valor: unknown): HorarioDiaLocal | null => {
  if (!valor || typeof valor !== "object") {
    return null;
  }
  const o = valor as Record<string, unknown>;
  if (typeof o.dia !== "number" || !(DIAS_SEMANA as number[]).includes(o.dia)) {
    return null;
  }
  const fechado = Boolean(o.fechado);
  return {
    dia: o.dia as DiaSemana,
    fechado,
    abertura: fechado ? null : toHora(o.abertura),
    fechamento: fechado ? null : toHora(o.fechamento),
  };
};

const toHorarios = (data: Record<string, unknown>): HorarioDiaLocal[] => {
  if (Array.isArray(data.horarios) && data.horarios.length > 0) {
    return data.horarios
      .map(toHorarioDia)
      .filter((item): item is HorarioDiaLocal => item !== null);
  }

  const abertura = toHora(data.horaAbertura);
  const fechamento = toHora(data.horaFechamento);
  if (data.aberto24h || !abertura || !fechamento) {
    return [];
  }
  return DIAS_SEMANA.map((dia) => ({
    dia,
    fechado: false,
    abertura,
    fechamento,
  }));
};

export const camposNovoLocal = (dados: LocalCreate) => ({
  nome: dados.nome,
  endereco: dados.endereco,
  lat: dados.lat,
  lng: dados.lng,
  tipo: dados.tipo ?? "local",
  categoria: dados.categoria,
  facilidades: dados.facilidades,
  aberto24h: dados.aberto24h,
  horarios: dados.horarios,
  linkMaps: dados.linkMaps,
  fotoFachadaUrl: dados.fotoFachadaUrl,
  fotosUrls: dados.fotosUrls,
  fotoAtribuicao: dados.fotoAtribuicao ?? "",
  criadorId: dados.criadorId,
  googlePlaceId: dados.googlePlaceId ?? null,
  notaMedia: 0,
  totalAvaliacoes: 0,
  recomendacoesComboio: 0,
  somaNotas: 0,
  createdAt: FieldValue.serverTimestamp(),
  updatedAt: FieldValue.serverTimestamp(),
});

export const toLocal = (snap: DocumentSnapshot): Local => {
  const data = snap.data() ?? {};
  const facilidadesBrutas = Array.isArray(data.facilidades) ?
    data.facilidades :
    [];
  const totalAvaliacoes = Number(data.totalAvaliacoes ?? 0);
  return {
    id: snap.id,
    nome: String(data.nome ?? ""),
    endereco: String(data.endereco ?? ""),
    lat: Number(data.lat ?? 0),
    lng: Number(data.lng ?? 0),
    tipo: tipoDoDocumento(data),
    categoria: categoriaDoDocumento(data),
    facilidades: facilidadesBrutas.map((item) => String(item)) as FacilidadeLocal[],
    aberto24h: Boolean(data.aberto24h),
    horarios: toHorarios(data),
    linkMaps: String(data.linkMaps ?? ""),
    ...fotosDoDocumento(data),
    fotoAtribuicao: String(data.fotoAtribuicao ?? ""),
    googlePlaceId:
      typeof data.googlePlaceId === "string" && data.googlePlaceId ?
        data.googlePlaceId :
        null,
    criadorId: String(data.criadorId ?? ""),
    notaMedia: totalAvaliacoes > 0 ? Number(data.notaMedia ?? 0) : 0,
    totalAvaliacoes,
    recomendacoesComboio: Number(data.recomendacoesComboio ?? 0),
    ...(data.rotaBiker === true ?
      {
        rotaBiker: true,
        rotaBikerNumero: Number.isFinite(Number(data.rotaBikerNumero)) ?
          Number(data.rotaBikerNumero) :
          null,
      } :
      {}),
    ...(typeof data.nomeAlteradoEm !== "undefined" && data.nomeAlteradoEm ?
      {
        nomeAlteradoEm: toIso(data.nomeAlteradoEm),
        nomeAlteradoPor:
          typeof data.nomeAlteradoPor === "string" ? data.nomeAlteradoPor : null,
      } :
      {}),
    createdAt: toIso(data.createdAt),
    updatedAt: toIso(data.updatedAt),
  };
};

export class FirestoreLocalRepository implements LocalRepository {
  async criar(dados: LocalCreate): Promise<Local> {
    const ref = await firestore.collection(COLECAO).add(camposNovoLocal(dados));
    const criado = await this.buscarPorId(ref.id);
    return criado as Local;
  }

  async listar(): Promise<Local[]> {
    const snap = await firestore
      .collection(COLECAO)
      .orderBy("nome", "asc")
      .get();
    return snap.docs.map(toLocal);
  }

  async buscarPorId(id: string): Promise<Local | null> {
    const snap = await firestore.collection(COLECAO).doc(id).get();
    if (!snap.exists) {
      return null;
    }
    return toLocal(snap);
  }

  async buscarPorIds(ids: string[]): Promise<Local[]> {
    const unicos = [...new Set(ids)].filter(Boolean);
    if (unicos.length === 0) {
      return [];
    }

    const encontrados: Local[] = [];
    for (const chunk of emChunks(unicos)) {
      const refs = chunk.map((id) => firestore.collection(COLECAO).doc(id));
      const snaps = await firestore.getAll(...refs);
      for (const snap of snaps) {
        if (snap.exists) {
          encontrados.push(toLocal(snap));
        }
      }
    }
    return encontrados;
  }

  async reservarPushDoDia(id: string, ymd: string): Promise<boolean> {
    return reservarYmd(COLECAO, id, ymd);
  }

  async buscarComDono(
    id: string,
  ): Promise<{local: Local; donoId: string | null} | null> {
    const snap = await firestore.collection(COLECAO).doc(id).get();
    if (!snap.exists) {
      return null;
    }
    const donoId = snap.get("donoId");
    return {
      local: toLocal(snap),
      donoId: typeof donoId === "string" && donoId ? donoId : null,
    };
  }

  async definirDono(id: string, donoId: string | null): Promise<void> {
    await firestore.collection(COLECAO).doc(id).update({donoId});
  }

  async buscarPlano(id: string): Promise<Liberacao | null> {
    const snap = await firestore.collection(COLECAO).doc(id).get();
    return snap.exists ? lerPlano(snap.get("plano")) : null;
  }

  async definirPlano(id: string, plano: Liberacao | null): Promise<void> {
    await firestore.collection(COLECAO).doc(id).update({
      plano: plano ?? FieldValue.delete(),
    });
  }

  async listarComPlano(): Promise<
    {id: string; nome: string; tipo: TipoLocal; plano: Liberacao}[]
    > {
    const snap = await firestore
      .collection(COLECAO)
      .where("plano.ativo", "==", true)
      .limit(500)
      .get();
    const itens: {id: string; nome: string; tipo: TipoLocal; plano: Liberacao}[] = [];
    for (const doc of snap.docs) {
      const plano = lerPlano(doc.get("plano"));
      if (!plano) continue;
      itens.push({
        id: doc.id,
        nome: String(doc.get("nome") ?? ""),
        tipo: tipoDoDocumento(doc.data()),
        plano,
      });
    }
    return itens.sort((a, b) => a.nome.localeCompare(b.nome, "pt-BR"));
  }

  async listarComDono(): Promise<{id: string; donoId: string; plano: Liberacao | null}[]> {
    const snap = await firestore.collection(COLECAO).where("donoId", ">", "").get();
    return snap.docs.map((doc) => ({
      id: doc.id,
      donoId: String(doc.get("donoId")),
      plano: lerPlano(doc.get("plano")),
    }));
  }

  async listarPorDono(
    donoId: string,
  ): Promise<{id: string; nome: string; tipo: TipoLocal}[]> {
    const snap = await firestore.collection(COLECAO).where("donoId", "==", donoId).get();
    return snap.docs
      .map((doc) => ({
        id: doc.id,
        nome: String(doc.get("nome") ?? ""),
        tipo: tipoDoDocumento(doc.data()),
      }))
      .sort((a, b) => a.nome.localeCompare(b.nome, "pt-BR"));
  }

  async atualizar(
    id: string,
    dados: LocalPublicacao & {tipo: TipoLocal},
    opcoes?: {nomeAlteradoPor?: string},
  ): Promise<Local | null> {
    const ref = firestore.collection(COLECAO).doc(id);
    const snap = await ref.get();
    if (!snap.exists) {
      return null;
    }
    await ref.update({
      nome: dados.nome,
      endereco: dados.endereco,
      lat: dados.lat,
      lng: dados.lng,
      tipo: dados.tipo,
      categoria: dados.categoria,
      facilidades: dados.facilidades,
      aberto24h: dados.aberto24h,
      horarios: dados.horarios,
      linkMaps: dados.linkMaps,
      fotoFachadaUrl: dados.fotoFachadaUrl,
      fotosUrls: dados.fotosUrls,
      ...(opcoes?.nomeAlteradoPor ?
        {
          nomeAlteradoEm: FieldValue.serverTimestamp(),
          nomeAlteradoPor: opcoes.nomeAlteradoPor,
        } :
        {}),
      updatedAt: FieldValue.serverTimestamp(),
    });
    return this.buscarPorId(id);
  }

  async atualizarEndereco(
    id: string,
    dados: {endereco: string; lat: number; lng: number},
  ): Promise<void> {
    await firestore.collection(COLECAO).doc(id).update({
      endereco: dados.endereco,
      lat: dados.lat,
      lng: dados.lng,
      updatedAt: FieldValue.serverTimestamp(),
    });
  }

  async remover(id: string): Promise<void> {
    await firestore.collection(COLECAO).doc(id).delete();
  }
}
