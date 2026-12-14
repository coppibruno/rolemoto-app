import type {NextFunction, Request, Response} from "express";
import {usuarioRepository} from "../repositories";
import {carregarConfigMapa, mapaLiberadoPara} from "../lib/mapa-acesso";
import {responderErro} from "./errors";

/** SPEC 082 — liberação parcial: o Mapa só responde a quem está liberado. */
export const exigirMapaLiberado = async (
  req: Request,
  res: Response,
  next: NextFunction,
): Promise<void> => {
  try {
    const uid = req.usuario?.uid;
    const [perfil, config] = await Promise.all([
      uid ? usuarioRepository.buscarPorId(uid) : Promise.resolve(null),
      carregarConfigMapa(),
    ]);
    if (!mapaLiberadoPara(perfil, config)) {
      res.status(403).json({erro: "O Mapa ainda não está liberado para a sua conta"});
      return;
    }
    next();
  } catch (error) {
    responderErro(res, error);
  }
};
