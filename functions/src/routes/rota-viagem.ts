import {Router, Request, Response} from "express";
import {FieldValue} from "firebase-admin/firestore";
import {firestore} from "../lib/firebase-admin";
import {hashPontosViagem, cadeiaViagem} from "../lib/mapa-viagem";
import {decodificarPolyline} from "../lib/rota-viagem/polyline";
import {buscarRotaPorRuas} from "../lib/rota-viagem/routes-client";
import {param} from "../lib/params";
import {autenticar} from "../middleware/auth";
import {responderErro} from "../middleware/errors";
import {rateLimitAutenticado} from "../middleware/rate-limit";
import {roleRepository} from "../repositories";

/**
 * GET /roles/:id/rota — traçado pelas ruas entre saída, paradas e destino
 * (Google Routes API). A rota fica guardada em `rolesrota/{roleId}` e só é
 * recalculada quando os pontos mudam. Sem rota: `{pontos: []}` e o app
 * desenha a linha reta de antes.
 */
export const rotaViagemRouter = Router();

rotaViagemRouter.get(
  "/:id/rota",
  autenticar,
  rateLimitAutenticado,
  async (req: Request, res: Response) => {
    try {
      const roleId = param(req, "id");
      const role = await roleRepository.buscarPorId(roleId);
      if (!role) {
        res.status(404).json({erro: "Rolê não encontrado"});
        return;
      }
      const cadeia = cadeiaViagem(role.localSaida, role.paradas ?? [], role.destinoFinal);
      const hash = hashPontosViagem(cadeia);
      const ref = firestore.collection("rolesrota").doc(roleId);
      const snap = await ref.get();
      const guardado = snap.data();
      if (guardado?.hash === hash && typeof guardado.polyline === "string") {
        res.json({hash, pontos: decodificarPolyline(guardado.polyline)});
        return;
      }
      // Rota que falhou fica marcada por 1 h para não gastar chamada a cada abertura.
      const falhouEm = guardado?.hash === hash ? guardado.falhouEm?.toMillis?.() : null;
      if (typeof falhouEm === "number" && Date.now() - falhouEm < 60 * 60 * 1000) {
        res.json({hash, pontos: []});
        return;
      }
      const chave = (process.env.PLACES_API_KEY ?? "").trim();
      const rota = chave ? await buscarRotaPorRuas(chave, cadeia) : null;
      if (!rota) {
        if (chave) await ref.set({hash, falhouEm: FieldValue.serverTimestamp()});
        res.json({hash, pontos: []});
        return;
      }
      await ref.set({hash, polyline: rota.codificada, atualizadoEm: FieldValue.serverTimestamp()});
      res.json({hash, pontos: rota.pontos});
    } catch (error) {
      responderErro(res, error);
    }
  },
);
