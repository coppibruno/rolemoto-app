import {Router, Request, Response} from "express";
import {firestore} from "../lib/firebase-admin";
import {autenticar} from "../middleware/auth";
import {responderErro} from "../middleware/errors";
import {rateLimitAutenticado} from "../middleware/rate-limit";
import {carregarMalha, simplificarTracado} from "../lib/desbravado";
import {regioesNoExterior, type DesbravadoCompleto, type RegiaoExterior} from "../lib/bandeiras";
import {
  COLECAO_DESBRAVADO,
  lerDesbravadoDoc,
  recalcularDesbravado,
} from "../lib/desbravado-servico";
import {codificarPolyline, decodificarPolyline} from "../lib/tracado";

/**
 * SPEC 082 (E2) — GET /desbravado?pagina=0
 * Só o próprio usuário: o doc de placar + os traçados (≤ 300 vértices cada, 200 por página).
 * Traçados privados entram: esta camada é pessoal e nunca sai daqui para outra pessoa.
 */
export const desbravadoRouter = Router();

desbravadoRouter.use(autenticar);
desbravadoRouter.use(rateLimitAutenticado);

const POR_PAGINA = 200;

export type RespostaDesbravado = DesbravadoCompleto & {
  totaisEstado: Record<string, number>;
  /** Províncias/estados fora do Brasil (só na página 0). */
  exterior: RegiaoExterior[];
  tracados: string[];
  pagina: number;
  temMais: boolean;
};

desbravadoRouter.get("/", async (req: Request, res: Response) => {
  try {
    const uid = req.usuario?.uid;
    if (!uid) {
      res.status(401).json({erro: "Não autenticado"});
      return;
    }
    const pagina = Math.max(0, Math.floor(Number(req.query.pagina ?? 0)) || 0);

    const doc = await firestore.collection(COLECAO_DESBRAVADO).doc(uid).get();
    // Quem gravou antes desta SPEC e ainda não passou pelo backfill é calculado na hora.
    const placar: DesbravadoCompleto = doc.exists ?
      lerDesbravadoDoc(doc.data() ?? {}) :
      (await recalcularDesbravado(uid)).depois;

    const snap = await firestore
      .collection("rolestelemetria")
      .where("usuarioId", "==", uid)
      .orderBy("encerradoEm", "desc")
      .select("tracado")
      .offset(pagina * POR_PAGINA)
      .limit(POR_PAGINA + 1)
      .get();
    const docs = snap.docs.slice(0, POR_PAGINA);
    const tracados = docs
      .map((d) => d.get("tracado"))
      .filter((t): t is string => typeof t === "string" && t.length > 0)
      .map((t) => codificarPolyline(simplificarTracado(decodificarPolyline(t))));

    const resposta: RespostaDesbravado = {
      ...placar,
      totaisEstado: carregarMalha().totais,
      exterior: pagina === 0 ? regioesNoExterior(placar) : [],
      tracados,
      pagina,
      temMais: snap.docs.length > POR_PAGINA,
    };
    res.json(resposta);
  } catch (error) {
    responderErro(res, error);
  }
});
