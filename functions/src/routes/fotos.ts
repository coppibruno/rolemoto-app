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
  type AlbumFoto,
  deEvento,
  deRole,
  paginarFotos,
} from "../lib/fotos";
import {JANELA_PUBLICACAO_DIAS, roleAceitaAlbum} from "../lib/album-evento";
import {ehFotografo} from "../lib/organizador";
import {aplicarSigiloEventos, leitorDe} from "../lib/sigilo-evento";
import {omitirBloqueados} from "../lib/moderacao";
import {
  bloqueioRepository,
  eventoRepository,
  roleRepository,
  usuarioEventoRepository,
  usuarioRepository,
} from "../repositories";
import type {Evento} from "../types/evento";
import type {Usuario} from "../types/usuario";

/**
 * SPEC 087
 * GET /fotos
 * GET /fotos/eventos-publicaveis
 */
export const fotosRouter = Router();

fotosRouter.use(autenticar);
fotosRouter.use(rateLimitAutenticado);

const TETO_SECAO = 50;

/** Eventos e rolês com álbum que o leitor pode ver (sem bloqueados), eventos com sigilo. */
export const albunsVisiveis = async (
  uid: string,
  origem: {lat: number; lng: number; raioKm?: 25 | 50 | 100} | null,
  q?: string,
) => {
  const [eventos, roles, bloqueados, inscricoes] = await Promise.all([
    eventoRepository.listarComAlbum(LIMITE_EVENTOS_FOTOS),
    roleRepository.listarComAlbum(LIMITE_EVENTOS_FOTOS),
    bloqueioRepository.setDoPar(uid),
    usuarioEventoRepository.listarPorUsuario(uid),
  ]);
  const eventosVisiveis = omitirBloqueados(eventos, bloqueados, (e) => e.criadorId);
  const rolesVisiveis = omitirBloqueados(roles, bloqueados, (r) => r.criadorId)
    .filter(roleAceitaAlbum);
  const sigilosos = await aplicarSigiloEventos(
    eventosVisiveis,
    await leitorDe(uid),
    new Set(inscricoes.map((i) => i.eventoId)),
  );
  const fontes = [
    ...sigilosos.map((e) => ({
      ...deEvento(eventosVisiveis.find((x) => x.id === e.id) as Evento),
      dataInicio: e.dataHoraAbertura,
      cidade: e.local.nome,
    })),
    ...rolesVisiveis.map(deRole),
  ];
  return achatarAlbuns(fontes, origem, q).filter((i) => !bloqueados.has(i.criadoPor));
};

/** Item da lista de álbuns (aba Fotos e aba Álbuns do perfil do fotógrafo). */
export const itemFotoJson = (i: AlbumFoto, autor: Usuario | undefined) => ({
  albumId: i.albumId,
  url: i.url,
  createdAt: i.createdAt,
  evento: {
    tipo: i.fonte.tipo,
    id: i.fonte.id,
    titulo: i.fonte.titulo,
    capaUrl: i.fonte.capaUrl,
    dataInicio: i.fonte.dataInicio,
    cidade: i.fonte.cidade,
    distanciaKm: i.distanciaKm,
  },
  fotografo: autor ?
    {uid: autor.uid, apelido: apelidoExibicao(autor), fotoUrl: autor.fotoUrl} :
    null,
});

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
      itens: pagina.pagina.map((i) => itemFotoJson(i, autorPor.get(i.criadoPor))),
      proximoCursor: pagina.proximoCursor,
    });
  } catch (error) {
    responderErro(res, error);
  }
});

type EventoPublicavel = {
  tipo: "evento" | "role";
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
    const [passadosBrutos, proximosBrutos, rolesBrutos] = await Promise.all([
      eventoRepository.listarEncerradosRecentes(desde.toISOString(), agora.toISOString(), 100),
      eventoRepository.listarFuturos({dataInicioIso: agora.toISOString()}),
      roleRepository.listar({dataInicioIso: desde.toISOString()}),
    ]);
    const doEvento = (e: Evento): EventoPublicavel => ({
      tipo: "evento",
      id: e.id,
      titulo: e.titulo,
      capaUrl: e.fotoCapaUrl,
      dataInicio: e.dataHoraAbertura,
      cidade: e.local.nome,
      meusAlbuns: e.albuns.filter((a) => a.criadoPor === uid).length,
    });
    const filtrar = (lista: Evento[]) =>
      lista
        .filter((e) => !e.cancelada && (!busca || bateBuscaEvento(e, busca)))
        .map(doEvento);
    const rolesAbertos = rolesBrutos
      .filter((r) => roleAceitaAlbum(r) &&
        (!busca || deRole(r).bate(busca)))
      .map((r): EventoPublicavel => ({
        tipo: "role",
        id: r.id,
        titulo: r.titulo,
        capaUrl: r.fotoCapaUrl,
        dataInicio: r.dataHoraSaida,
        cidade: r.localSaida.nome || r.localSaida.endereco,
        meusAlbuns: (r.albuns ?? []).filter((a) => a.criadoPor === uid).length,
      }));
    const agoraMs = agora.getTime();
    const passados = [
      ...filtrar(passadosBrutos),
      ...rolesAbertos.filter((r) => Date.parse(r.dataInicio) < agoraMs),
    ].sort((a, b) => b.dataInicio.localeCompare(a.dataInicio));
    const proximos = [
      ...filtrar(proximosBrutos),
      ...rolesAbertos.filter((r) => Date.parse(r.dataInicio) >= agoraMs),
    ].sort((a, b) => a.dataInicio.localeCompare(b.dataInicio));
    res.json({
      passados: passados.slice(0, TETO_SECAO),
      proximos: proximos.slice(0, TETO_SECAO),
    });
  } catch (error) {
    responderErro(res, error);
  }
});
