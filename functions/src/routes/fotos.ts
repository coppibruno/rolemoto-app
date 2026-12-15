import {Router, Request, Response} from "express";
import {autenticar} from "../middleware/auth";
import {responderErro} from "../middleware/errors";
import {rateLimitAutenticado} from "../middleware/rate-limit";
import {apelidoExibicao} from "../lib/apelido";
import {bateBuscaEvento} from "../lib/feed-filtros";
import {validarQueryGeoOpcional} from "../lib/feed-query";
import {
  LIMITE_EVENTOS_FOTOS,
  achatarAlbuns,
  paginarFotos,
} from "../lib/fotos";
import {JANELA_PUBLICACAO_DIAS} from "../lib/album-evento";
import {ehFotografo} from "../lib/organizador";
import {aplicarSigiloEventos, leitorDe} from "../lib/sigilo-evento";
import {omitirBloqueados} from "../lib/moderacao";
import {
  bloqueioRepository,
  eventoRepository,
  usuarioEventoRepository,
  usuarioRepository,
} from "../repositories";
import type {Evento} from "../types/evento";

/**
 * SPEC 087
 * GET /fotos
 * GET /fotos/eventos-publicaveis
 */
export const fotosRouter = Router();

fotosRouter.use(autenticar);
fotosRouter.use(rateLimitAutenticado);

const TETO_SECAO = 50;

/** Eventos com álbum que o leitor pode ver (sem bloqueados), já com sigilo. */
export const albunsVisiveis = async (
  uid: string,
  origem: {lat: number; lng: number; raioKm?: 25 | 50 | 100} | null,
  q?: string,
) => {
  const [eventos, bloqueados, inscricoes] = await Promise.all([
    eventoRepository.listarComAlbum(LIMITE_EVENTOS_FOTOS),
    bloqueioRepository.setDoPar(uid),
    usuarioEventoRepository.listarPorUsuario(uid),
  ]);
  const visiveis = omitirBloqueados(eventos, bloqueados, (e) => e.criadorId);
  const itens = achatarAlbuns(visiveis, origem, q).filter(
    (i) => !bloqueados.has(i.criadoPor),
  );
  const ids = [...new Set(itens.map((i) => i.evento.id))];
  const proprios = visiveis.filter((e) => ids.includes(e.id));
  const sigilosos = await aplicarSigiloEventos(
    proprios,
    await leitorDe(uid),
    new Set(inscricoes.map((i) => i.eventoId)),
  );
  const porId = new Map(sigilosos.map((e) => [e.id, e]));
  return itens.map((i) => ({...i, eventoLeitura: porId.get(i.evento.id) ?? i.evento}));
};

fotosRouter.get("/", async (req: Request, res: Response) => {
  try {
    const uid = req.usuario?.uid as string;
    const query = validarQueryGeoOpcional(req);
    if (query && "erro" in query) {
      res.status(query.status).json({erro: query.erro});
      return;
    }
    const origem = query ?
      {lat: query.lat, lng: query.lng, raioKm: query.raioKm} :
      null;
    const cursor = typeof req.query.cursor === "string" && req.query.cursor ?
      req.query.cursor :
      null;

    const itens = await albunsVisiveis(uid, origem, query?.q);
    const pagina = paginarFotos(itens, cursor);
    if (!pagina) {
      res.status(400).json({erro: "cursor inválido"});
      return;
    }

    const autores = await usuarioRepository.buscarPorIds(
      [...new Set(pagina.pagina.map((i) => i.criadoPor).filter(Boolean))],
    );
    const autorPor = new Map(autores.map((u) => [u.uid, u]));

    res.json({
      itens: pagina.pagina.map((i) => {
        const autor = autorPor.get(i.criadoPor);
        return {
          albumId: i.albumId,
          url: i.url,
          createdAt: i.createdAt,
          evento: {
            id: i.evento.id,
            titulo: i.evento.titulo,
            capaUrl: i.evento.fotoCapaUrl,
            dataInicio: i.eventoLeitura.dataHoraAbertura,
            cidade: i.eventoLeitura.local.nome,
            distanciaKm: i.distanciaKm,
          },
          fotografo: autor ?
            {uid: autor.uid, apelido: apelidoExibicao(autor), fotoUrl: autor.fotoUrl} :
            null,
        };
      }),
      proximoCursor: pagina.proximoCursor,
    });
  } catch (error) {
    responderErro(res, error);
  }
});

type EventoPublicavel = {
  id: string;
  titulo: string;
  capaUrl: string;
  dataInicio: string;
  cidade: string;
  meusAlbuns: number;
};

fotosRouter.get("/eventos-publicaveis", async (req: Request, res: Response) => {
  try {
    const uid = req.usuario?.uid as string;
    const perfil = await usuarioRepository.buscarPorId(uid);
    if (!ehFotografo(perfil) && perfil?.admin !== true) {
      res.status(403).json({erro: "sem permissão para o álbum"});
      return;
    }
    const busca = typeof req.query.busca === "string" ? req.query.busca.trim() : "";

    const agora = new Date();
    const desde = new Date(agora.getTime() - JANELA_PUBLICACAO_DIAS * 24 * 60 * 60 * 1000);
    const [passadosBrutos, proximosBrutos] = await Promise.all([
      eventoRepository.listarEncerradosRecentes(desde.toISOString(), agora.toISOString(), 100),
      eventoRepository.listarFuturos({dataInicioIso: agora.toISOString()}),
    ]);
    const filtrar = (lista: Evento[]) =>
      lista
        .filter((e) => !e.cancelada && (!busca || bateBuscaEvento(e, busca)))
        .slice(0, TETO_SECAO)
        .map((e): EventoPublicavel => ({
          id: e.id,
          titulo: e.titulo,
          capaUrl: e.fotoCapaUrl,
          dataInicio: e.dataHoraAbertura,
          cidade: e.local.nome,
          meusAlbuns: e.albuns.filter((a) => a.criadoPor === uid).length,
        }));
    res.json({
      passados: filtrar(passadosBrutos),
      proximos: filtrar(proximosBrutos),
    });
  } catch (error) {
    responderErro(res, error);
  }
});
