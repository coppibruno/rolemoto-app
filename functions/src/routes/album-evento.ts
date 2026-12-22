import {Router, Request, Response} from "express";
import {apelidoExibicao} from "../lib/apelido";
import {
  autorFicouSemAlbum,
  foraDaJanela,
  fraseAlbum,
  podePublicarAlbum,
  podeRemoverAlbum,
  primeiroDoAutor,
  validarUrlAlbum,
} from "../lib/album-evento";
import {ehFotografo} from "../lib/organizador";
import {registrarAtividade, removerAtividade} from "../lib/atividade-gancho";
import {gravarIndiceAlbum, removerIndiceAlbum} from "../lib/album-indice";
import {erroDe, log} from "../lib/log";
import {notificarAlbumEvento} from "../lib/notificacoes";
import {param} from "../lib/params";
import {responderErro} from "../middleware/errors";
import {
  eventoRepository,
  usuarioEventoRepository,
  usuarioRepository,
} from "../repositories";
import type {AlbumEventoPublico} from "../types/evento";

/**
 * POST /eventos/:id/albuns
 * DELETE /eventos/:id/albuns/:albumId
 */
export const albumEventoRouter = Router();

const uidAutenticado = (req: Request, res: Response): string | null => {
  const uid = req.usuario?.uid;
  if (!uid) {
    res.status(401).json({erro: "Não autenticado"});
    return null;
  }
  return uid;
};

const albumPublico = (album: {
  id: string;
  url: string;
  createdAt: string;
}): Pick<AlbumEventoPublico, "id" | "url" | "createdAt"> => ({
  id: album.id,
  url: album.url,
  createdAt: album.createdAt,
});

albumEventoRouter.post("/:id/albuns", async (req: Request, res: Response) => {
  try {
    const uid = uidAutenticado(req, res);
    if (!uid) {
      return;
    }

    const urlValidada = validarUrlAlbum(
      req.body && typeof req.body === "object" ?
        (req.body as {url?: unknown}).url :
        null,
    );
    if (!urlValidada.ok) {
      res.status(400).json({erro: urlValidada.erro});
      return;
    }

    const evento = await eventoRepository.buscarPorId(param(req, "id"));
    if (!evento) {
      res.status(404).json({erro: "Evento não encontrado"});
      return;
    }

    const perfil = await usuarioRepository.buscarPorId(uid);
    const admin = perfil?.admin === true;
    const fotografo = ehFotografo(perfil);
    if (
      !podePublicarAlbum({
        uid,
        admin,
        fotografo,
        dataEvento: evento.dataHoraAbertura,
        agora: new Date(),
      })
    ) {
      const janela = foraDaJanela({admin, fotografo});
      res.status(403).json({
        erro: janela ? "evento fora da janela de publicação" : "sem permissão para o álbum",
      });
      return;
    }

    const resultado = await eventoRepository.adicionarAlbum(
      evento.id,
      urlValidada.url,
      uid,
    );
    if (!resultado) {
      res.status(404).json({erro: "Evento não encontrado"});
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

    await gravarIndiceAlbum({
      id: resultado.album.id,
      autorId: uid,
      tipo: "evento",
      alvoId: evento.id,
      url: resultado.album.url,
      createdAt: resultado.album.createdAt,
    });

    const antes = resultado.evento.albuns.filter((a) => a.id !== resultado.album.id);
    if (primeiroDoAutor(antes, uid)) {
      await registrarAtividade({
        tipo: "album_evento",
        autorId: uid,
        alvoTipo: "evento",
        alvoId: evento.id,
        refId: evento.id,
        createdAt: resultado.album.createdAt,
        partes: [evento.id, uid],
      });
    }

    if (resultado.notificou) {
      const vinculos = await usuarioEventoRepository.listarPorEvento(evento.id);
      const destinatarios = vinculos
        .map((v) => v.usuarioId)
        .filter((id) => id && id !== uid);
      const body = fraseAlbum(apelidoExibicao(perfil), evento.titulo);
      try {
        await notificarAlbumEvento(destinatarios, {tipo: "evento", id: evento.id}, body);
      } catch (error) {
        log.warn("Evento", "Falha ao notificar álbum", {
          eventoId: evento.id,
          ...erroDe(error),
        });
      }
    }

    res.status(201).json({
      album: albumPublico(resultado.album),
      notificou: resultado.notificou,
    });
  } catch (error) {
    responderErro(res, error);
  }
});

albumEventoRouter.delete(
  "/:id/albuns/:albumId",
  async (req: Request, res: Response) => {
    try {
      const uid = uidAutenticado(req, res);
      if (!uid) {
        return;
      }

      const evento = await eventoRepository.buscarPorId(param(req, "id"));
      if (!evento) {
        res.status(404).json({erro: "Evento não encontrado"});
        return;
      }

      const perfil = await usuarioRepository.buscarPorId(uid);
      const admin = perfil?.admin === true;
      const albumAlvo = evento.albuns.find((a) => a.id === param(req, "albumId"));
      if (!albumAlvo) {
        res.status(404).json({erro: "álbum não encontrado"});
        return;
      }
      if (
        !podeRemoverAlbum({
          uid,
          album: albumAlvo,
          admin,
        })
      ) {
        res.status(403).json({erro: "sem permissão para o álbum"});
        return;
      }

      const resultado = await eventoRepository.removerAlbum(
        evento.id,
        albumAlvo.id,
      );
      if (!resultado) {
        res.status(404).json({erro: "Evento não encontrado"});
        return;
      }
      if (resultado.tipo === "ausente") {
        res.status(404).json({erro: "álbum não encontrado"});
        return;
      }

      await removerIndiceAlbum(albumAlvo.id);

      if (autorFicouSemAlbum(resultado.evento.albuns, resultado.album.criadoPor)) {
        await removerAtividade("album_evento", [evento.id, resultado.album.criadoPor]);
      }
      if (resultado.zerou) {
        await removerAtividade("album_evento", [evento.id]);
      }

      res.status(204).send();
    } catch (error) {
      responderErro(res, error);
    }
  },
);
