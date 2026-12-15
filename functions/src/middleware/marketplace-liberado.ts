import type {NextFunction, Request, Response} from "express";
import {usuarioRepository} from "../repositories";
import {carregarConfigMarketplace} from "../lib/marketplace/config";
import {marketplaceLiberadoPara} from "../lib/marketplace/regras";
import {responderErro} from "./errors";

/** SPEC 084 — `config/marketplace.ativo` ou admin. Usar depois de `autenticar`. */
export const exigirMarketplaceLiberado = async (
  req: Request,
  res: Response,
  next: NextFunction,
): Promise<void> => {
  try {
    const uid = req.usuario?.uid;
    const [perfil, config] = await Promise.all([
      uid ? usuarioRepository.buscarPorId(uid) : Promise.resolve(null),
      carregarConfigMarketplace(),
    ]);
    if (!marketplaceLiberadoPara(perfil, config)) {
      res.status(403).json({erro: "O Marketplace ainda não está liberado"});
      return;
    }
    next();
  } catch (error) {
    responderErro(res, error);
  }
};
