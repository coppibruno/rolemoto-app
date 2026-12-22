import {Router, Request, Response} from "express";
import {
  autorFicouSemAlbum,
  deveNotificarAlbum,
  foraDaJanela,
  fraseAlbum,
  podePublicarAlbum,
  podeRemoverAlbum,
  roleAceitaAlbum,
  validarUrlAlbum,
} from "../lib/album-evento";
import {gravarIndiceAlbum, removerIndiceAlbum} from "../lib/album-indice";
import {apelidoExibicao} from "../lib/apelido";
import {registrarAtividade, removerAtividade} from "../lib/atividade-gancho";
import {erroDe, log} from "../lib/log";
import {notificarAlbumEvento} from "../lib/notificacoes";
import {ehFotografo} from "../lib/organizador";
import {param} from "../lib/params";
import {responderErro} from "../middleware/errors";
import {
  roleRepository,
  usuarioRepository,
  usuarioRoleRepository,
} from "../repositories";

/**
 * POST   /roles/:id/albuns
 * DELETE /roles/:id/albuns/:albumId
 * Álbum externo no rolê (SPEC 087 estendida). SPEC 092 AM16: card no Início e aviso
 * aos confirmados a cada novo autor, como no evento.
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
      uid, admin, fotografo, dataEvento: role.dataHoraSaida, agora: new Date(),
    })) {
      const janela = foraDaJanela({admin, fotografo});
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
    await gravarIndiceAlbum({
      id,
      autorId: uid,
      tipo: "role",
      alvoId: role.id,
      url,
      createdAt,
    });
    const antes = (resultado.role.albuns ?? []).filter((a) => a.id !== id);
    const novoAutor = deveNotificarAlbum(antes, uid);
    if (novoAutor) {
      await registrarAtividade({
        tipo: "album_role",
        autorId: uid,
        alvoTipo: "role",
        alvoId: role.id,
        refId: role.id,
        createdAt,
        partes: [role.id, uid],
      });
      try {
        const vinculos = await usuarioRoleRepository.listarConfirmadosDoRole(role.id, 500);
        const destinatarios = vinculos.map((v) => v.usuarioId).filter((u) => u && u !== uid);
        await notificarAlbumEvento(
          destinatarios,
          {tipo: "role", id: role.id},
          fraseAlbum(apelidoExibicao(perfil), role.titulo),
        );
      } catch (error) {
        log.warn("Role", "Falha ao notificar álbum", {roleId: role.id, ...erroDe(error)});
      }
    }
    res.status(201).json({album: {id, url, createdAt}, notificou: novoAutor});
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
    })) {
      res.status(403).json({erro: "sem permissão para o álbum"});
      return;
    }
    const resultado = await roleRepository.removerAlbum(role.id, alvo.id);
    if (!resultado || resultado.tipo === "ausente") {
      res.status(404).json({erro: "álbum não encontrado"});
      return;
    }
    await removerIndiceAlbum(alvo.id);
    if (autorFicouSemAlbum(resultado.role.albuns ?? [], resultado.album.criadoPor)) {
      await removerAtividade("album_role", [role.id, resultado.album.criadoPor]);
    }
    res.status(204).send();
  } catch (error) {
    responderErro(res, error);
  }
});
