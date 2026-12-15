import {Router, Request, Response} from "express";
import {
  foraDaJanela,
  podePublicarAlbum,
  podeRemoverAlbum,
  roleAceitaAlbum,
  validarUrlAlbum,
} from "../lib/album-evento";
import {ehFotografo} from "../lib/organizador";
import {param} from "../lib/params";
import {responderErro} from "../middleware/errors";
import {roleRepository, usuarioRepository} from "../repositories";

/**
 * POST   /roles/:id/albuns
 * DELETE /roles/:id/albuns/:albumId
 * Álbum externo no rolê (SPEC 087 estendida). Sem push nem card no Início.
 */
export const albumRoleRouter = Router();

albumRoleRouter.post("/:id/albuns", async (req: Request, res: Response) => {
  try {
    const uid = req.usuario?.uid;
    if (!uid) {
      res.status(401).json({erro: "Não autenticado"});
      return;
    }
    const urlValidada = validarUrlAlbum(
      req.body && typeof req.body === "object" ? (req.body as {url?: unknown}).url : null,
    );
    if (!urlValidada.ok) {
      res.status(400).json({erro: urlValidada.erro});
      return;
    }
    const role = await roleRepository.buscarPorId(param(req, "id"));
    if (!role) {
      res.status(404).json({erro: "Rolê não encontrado"});
      return;
    }
    if (!roleAceitaAlbum(role)) {
      res.status(400).json({erro: "só rolê aberto recebe álbum"});
      return;
    }
    const perfil = await usuarioRepository.buscarPorId(uid);
    const admin = perfil?.admin === true;
    const fotografo = ehFotografo(perfil);
    if (!podePublicarAlbum({
      uid, fotografoId: null, admin, fotografo, dataEvento: role.dataHoraSaida, agora: new Date(),
    })) {
      const janela = foraDaJanela({uid, fotografoId: null, admin, fotografo});
      res.status(403).json({
        erro: janela ? "evento fora da janela de publicação" : "sem permissão para o álbum",
      });
      return;
    }
    const resultado = await roleRepository.adicionarAlbum(role.id, urlValidada.url, uid);
    if (!resultado) {
      res.status(404).json({erro: "Rolê não encontrado"});
      return;
    }
    if (resultado.tipo === "limite") {
      res.status(400).json({erro: "limite de 10 álbuns"});
      return;
    }
    if (resultado.tipo === "duplicado") {
      res.status(400).json({erro: "este link já está no evento"});
      return;
    }
    const {id, url, createdAt} = resultado.album;
    res.status(201).json({album: {id, url, createdAt}, notificou: false});
  } catch (error) {
    responderErro(res, error);
  }
});

albumRoleRouter.delete("/:id/albuns/:albumId", async (req: Request, res: Response) => {
  try {
    const uid = req.usuario?.uid;
    if (!uid) {
      res.status(401).json({erro: "Não autenticado"});
      return;
    }
    const role = await roleRepository.buscarPorId(param(req, "id"));
    if (!role) {
      res.status(404).json({erro: "Rolê não encontrado"});
      return;
    }
    const alvo = (role.albuns ?? []).find((a) => a.id === param(req, "albumId"));
    if (!alvo) {
      res.status(404).json({erro: "álbum não encontrado"});
      return;
    }
    const perfil = await usuarioRepository.buscarPorId(uid);
    if (!podeRemoverAlbum({
      uid,
      album: alvo,
      admin: perfil?.admin === true,
      fotografoAtivo: ehFotografo(perfil),
      fotografoId: null,
    })) {
      res.status(403).json({erro: "sem permissão para o álbum"});
      return;
    }
    const resultado = await roleRepository.removerAlbum(role.id, alvo.id);
    if (!resultado || resultado.tipo === "ausente") {
      res.status(404).json({erro: "álbum não encontrado"});
      return;
    }
    res.status(204).send();
  } catch (error) {
    responderErro(res, error);
  }
});
