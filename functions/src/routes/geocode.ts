import {Router, Request, Response} from "express";
import {FieldValue} from "firebase-admin/firestore";
import {firestore} from "../lib/firebase-admin";
import {
  aplicarReservaBusca,
  limiteBuscasMes,
  type EstadoCotaBusca,
} from "../lib/busca-endereco/cota";
import {buscarEnderecoPlaces, type ItemBuscaEndereco} from "../lib/busca-endereco/places-busca";
import {log} from "../lib/log";
import {ymdSaoPaulo} from "../lib/quando";
import {autenticar} from "../middleware/auth";
import {responderErro} from "../middleware/errors";
import {rateLimit} from "../middleware/rate-limit";

/**
 * Busca de endereço e lugar pelo Google Places (Text Search), para os
 * cadastros de rolê, evento, local e serviço.
 *
 * GET /geocode/buscar?q=&restritoSul=1&lat=&lng=
 *
 * Responde `{itens, provedor}`. `provedor = "indisponivel"` (sem chave, cota do
 * mês esgotada ou falha do Google) manda o app usar o Nominatim.
 */
export const geocodeRouter = Router();

geocodeRouter.use(autenticar);
geocodeRouter.use(
  rateLimit({
    nome: "geocode-buscar",
    max: 40,
    chave: (req) => req.usuario?.uid ?? "anon",
  }),
);

const COLECAO = "config";
const DOC = "buscaEnderecoPlaces";
const PERIODO = /^\d{4}-\d{2}$/;
const CACHE_MS = 10 * 60 * 1000;
const CACHE_MAX = 500;

const cache = new Map<string, {ate: number; itens: ItemBuscaEndereco[]}>();

const lerEstado = (dados: FirebaseFirestore.DocumentData | undefined): EstadoCotaBusca | null => {
  const periodo = dados?.periodo;
  const buscas = dados?.buscas;
  if (typeof periodo !== "string" || !PERIODO.test(periodo)) return null;
  if (typeof buscas !== "number" || !Number.isFinite(buscas) || buscas < 0) return null;
  return {periodo, buscas: Math.floor(buscas)};
};

const reservar = async (): Promise<boolean> => {
  const ref = firestore.collection(COLECAO).doc(DOC);
  const periodo = ymdSaoPaulo(new Date()).slice(0, 7);
  const limite = limiteBuscasMes(process.env.BUSCA_ENDERECO_LIMITE_MES);
  return firestore.runTransaction(async (tx) => {
    const snap = await tx.get(ref);
    const r = aplicarReservaBusca(snap.exists ? lerEstado(snap.data()) : null, periodo, limite);
    if (r.gravar) {
      tx.set(ref, {...r.estado, limite, updatedAt: FieldValue.serverTimestamp()});
    }
    return r.permitido;
  });
};

const numero = (valor: unknown): number | null => {
  const n = Number(Array.isArray(valor) ? valor[0] : valor);
  return Number.isFinite(n) ? n : null;
};

geocodeRouter.get("/buscar", async (req: Request, res: Response) => {
  try {
    const bruto = req.query.q;
    const q = (typeof bruto === "string" ? bruto : "").trim().slice(0, 200);
    if (q.length < 3) {
      res.json({itens: [], provedor: "places"});
      return;
    }
    const restritoSul = req.query.restritoSul !== "0";
    const lat = numero(req.query.lat);
    const lng = numero(req.query.lng);
    const perto = lat !== null && lng !== null ? {lat, lng} : null;

    const chave = (process.env.PLACES_API_KEY ?? "").trim();
    if (!chave) {
      res.json({itens: [], provedor: "indisponivel"});
      return;
    }

    const chaveCache = `${restritoSul ? 1 : 0}|${q.toLowerCase()}`;
    const emCache = cache.get(chaveCache);
    if (emCache && emCache.ate > Date.now()) {
      res.json({itens: emCache.itens, provedor: "places"});
      return;
    }

    if (!(await reservar())) {
      log.warn("BuscaEndereco", "Cota mensal do Places esgotada; usando Nominatim");
      res.json({itens: [], provedor: "indisponivel"});
      return;
    }

    const itens = await buscarEnderecoPlaces(chave, q, {restritoSul, perto});
    if (itens === null) {
      res.json({itens: [], provedor: "indisponivel"});
      return;
    }
    if (cache.size >= CACHE_MAX) cache.clear();
    cache.set(chaveCache, {ate: Date.now() + CACHE_MS, itens});
    res.json({itens, provedor: "places"});
  } catch (error) {
    responderErro(res, error);
  }
});
