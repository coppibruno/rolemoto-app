import type {Request, Response} from "express";
import {papelNoLocal} from "../lib/dono-local";
import {avaliarEdicaoDoDono} from "../lib/edicao-negocio";
import {log} from "../lib/log";
import {ERRO_SEM_PERMISSAO} from "../lib/organizador";
import {param} from "../lib/params";
import {ehLocal, ehServico} from "../lib/tipo-local";
import {validarPublicacaoLocal} from "../lib/validar-local";
import {localRepository} from "../repositories";
import type {TipoLocal} from "../types/local";

/**
 * SPEC 091 AP7 — `PUT /locais/:id` e `PUT /servicos/:id`: o dono e o admin
 * editam. Dono: nome 1 vez por mês; endereço e coordenada só por pedido.
 */
export const editarNegocio = async (
  req: Request,
  res: Response,
  tipo: TipoLocal,
  naoEncontrado: string,
): Promise<void> => {
  const uid = req.usuario?.uid ?? "";
  const id = param(req, "id");
  const achado = await localRepository.buscarComDono(id);
  const confere = tipo === "servico" ? ehServico : ehLocal;
  if (!achado || !confere(achado.local)) {
    res.status(404).json({erro: naoEncontrado});
    return;
  }
  const papel = await papelNoLocal(uid, achado.donoId);
  if (!papel.dono && !papel.admin) {
    res.status(403).json({erro: ERRO_SEM_PERMISSAO});
    return;
  }
  const validado = validarPublicacaoLocal(req.body, tipo);
  if (!validado.ok) {
    res.status(400).json({erro: validado.erro});
    return;
  }
  const regra = avaliarEdicaoDoDono(achado.local, validado.dados, papel.admin, new Date());
  if (!regra.ok) {
    res.status(403).json({erro: regra.erro});
    return;
  }
  const salvo = await localRepository.atualizar(
    id,
    {...validado.dados, tipo},
    regra.nomeMudou && !papel.admin ? {nomeAlteradoPor: uid} : undefined,
  );
  if (!salvo) {
    res.status(404).json({erro: naoEncontrado});
    return;
  }
  log.info("Local", "Negócio editado", {localId: id, uid, nomeMudou: regra.nomeMudou});
  res.json(salvo);
};
