import {Router, Request, Response} from "express";
import {autenticar} from "../middleware/auth";
import {responderErro} from "../middleware/errors";
import {rateLimitAutenticado} from "../middleware/rate-limit";
import {exigirMarketplaceLiberado} from "../middleware/marketplace-liberado";
import {exigirAdmin} from "../middleware/exigir-admin";
import {param} from "../lib/params";
import {erroDe, log} from "../lib/log";
import {cronSecretConfere} from "../lib/cron-secret";
import {ERRO_MENSAGEM_BLOQUEADO, estaNoParBloqueado} from "../lib/moderacao";
import {notificarMensagemMarketplace} from "../lib/notificacoes";
import {CATEGORIAS, categoriaPorId} from "../lib/marketplace/categorias";
import {carregarConfigMarketplace} from "../lib/marketplace/config";
import {
  DIA_MS,
  ESTADOS_VITRINE,
  LIMITE_MENSAGEM,
  TEXTO_INTERESSE_PADRAO,
  camposDerivados,
  distanciaKm,
  idConversa,
  lerFiltrosVitrine,
  mudouConteudoModerado,
  normalizar,
  ordenarVitrine,
  passaFiltros,
  termosBusca,
  transicaoPermitida,
  trechoMensagem,
  validarDadosAnuncio,
  visivelPeloLink,
} from "../lib/marketplace/regras";
import {
  camposDeEstado,
  camposSolicitarAnalise,
  decidirComoAdmin,
  expirarAnuncios,
  importarFipe,
  limparMarketplace,
  nomeExibicao,
  ordenarMarcas,
  paraCliente,
  podeVerAnuncio,
  reprocessarModeracao,
  resumoConversa,
  resumoVendedor,
  sincronizarConversas,
  type DecisaoAdmin,
} from "../lib/marketplace/servico";
import {
  bloqueioRepository,
  marketplaceRepository,
  usuarioRepository,
} from "../repositories";
import {
  ESTADOS_ANUNCIO,
  type Anuncio,
  type ConversaMarketplace,
  type EstadoAnuncio,
  type MensagemMarketplace,
} from "../types/marketplace";

/**
 * SPEC 084 — Marketplace (classificados com chat próprio).
 *
 * GET    /marketplace/categorias | /marcas | /marcas/:id/modelos?q=
 * GET    /marketplace/anuncios?…            vitrine (Ativo + Reservado)
 * POST   /marketplace/anuncios               cria em `em_analise`
 * GET    /marketplace/anuncios/:id           detalhe + vendedor + salvo + minhaConversaId
 * PATCH  /marketplace/anuncios/:id           edita (Q19)
 * POST   /marketplace/anuncios/:id/estado    reservado | ativo | pausado | vendido
 * POST   /marketplace/anuncios/:id/renovar
 * DELETE /marketplace/anuncios/:id
 * POST|DELETE /marketplace/anuncios/:id/salvar
 * POST   /marketplace/anuncios/:id/interesse (E2)
 * GET    /marketplace/meus-anuncios?estado= | /salvos | /nao-lidas
 * GET    /marketplace/conversas?aba=comprando|vendendo&cursor=
 * GET    /marketplace/conversas/:id
 * GET    /marketplace/conversas/:id/mensagens?cursor=&depois=
 * POST   /marketplace/conversas/:id/mensagens
 * DELETE /marketplace/conversas/:id
 * POST   /marketplace/conversas/:id/bloquear
 *
 * GET  /admin/marketplace/fila · POST /admin/marketplace/:id/decisao
 * GET  /publico/marketplace/:id (E3, sem login)
 * POST /interno/marketplace/{expirar,limpeza,importar-fipe,reprocessar-ia} (X-Cron-Secret)
 *
 * As fotos sobem pelo SDK do Storage (`marketplace/anuncios/{uid}/…` e
 * `marketplace/conversas/{conversaId}/{uid}/…`); a rota só aceita caminhos do próprio usuário.
 */
export const marketplaceRouter = Router();
marketplaceRouter.use(autenticar);
marketplaceRouter.use(rateLimitAutenticado);
marketplaceRouter.use(exigirMarketplaceLiberado);

export const adminMarketplaceRouter = Router();
adminMarketplaceRouter.use(autenticar);
adminMarketplaceRouter.use(rateLimitAutenticado);
adminMarketplaceRouter.use(exigirAdmin);

export const marketplacePublicoRouter = Router();
export const marketplaceInternoRouter = Router();

const PAGINA_VITRINE = 30;
const LIMITE_BUSCA_VITRINE = 500;

const doBody = (req: Request): Record<string, unknown> =>
  (req.body && typeof req.body === "object" ? req.body : {}) as Record<string, unknown>;

const uidDe = (req: Request, res: Response): string | null => {
  const uid = req.usuario?.uid;
  if (!uid) {
    res.status(401).json({erro: "Não autenticado"});
    return null;
  }
  return uid;
};

const textoQuery = (v: unknown): string | null =>
  typeof v === "string" && v ? v : null;

const indisponivel = (res: Response): void => {
  res.status(404).json({erro: "Anúncio indisponível"});
};

const fotosDoUsuario = (fotos: {path: string}[], uid: string): boolean =>
  fotos.every((f) => f.path.startsWith(`marketplace/anuncios/${uid}/`));

/** Carrega o anúncio do próprio vendedor; responde 404/403 quando não serve. */
const anuncioDoVendedor = async (
  req: Request,
  res: Response,
  uid: string,
): Promise<Anuncio | null> => {
  const anuncio = await marketplaceRepository.buscarAnuncio(param(req, "id"));
  if (!anuncio) {
    indisponivel(res);
    return null;
  }
  if (anuncio.vendedorId !== uid) {
    res.status(403).json({erro: "Só o vendedor pode alterar este anúncio"});
    return null;
  }
  return anuncio;
};

// ---------- Catálogo ----------

marketplaceRouter.get("/categorias", (_req: Request, res: Response) => {
  res.json({categorias: CATEGORIAS});
});

marketplaceRouter.get("/marcas", async (_req: Request, res: Response) => {
  try {
    res.json({marcas: ordenarMarcas(await marketplaceRepository.listarMarcas())});
  } catch (error) {
    responderErro(res, error);
  }
});

marketplaceRouter.get("/marcas/:id/modelos", async (req: Request, res: Response) => {
  try {
    const q = typeof req.query.q === "string" ? normalizar(req.query.q).slice(0, 40) : "";
    const modelos = await marketplaceRepository.listarModelos(param(req, "id"), q);
    res.json({modelos: modelos.map((m) => ({id: m.id, nome: m.nome}))});
  } catch (error) {
    responderErro(res, error);
  }
});

// ---------- Vitrine ----------

marketplaceRouter.get("/anuncios", async (req: Request, res: Response) => {
  try {
    const uid = uidDe(req, res);
    if (!uid) return;
    const filtros = lerFiltrosVitrine(req.query as Record<string, unknown>);
    const termos = termosBusca(filtros.q);
    const [brutos, bloqueados] = await Promise.all([
      marketplaceRepository.listarVitrine({
        categoria: filtros.categoria,
        termo: termos[0],
        limite: LIMITE_BUSCA_VITRINE,
      }),
      bloqueioRepository.setDoPar(uid),
    ]);
    const filtrados = brutos.filter((a) =>
      passaFiltros(a, filtros, termos) && !estaNoParBloqueado(bloqueados, a.vendedorId));
    const ordenados = ordenarVitrine(filtrados, filtros);
    const pagina = ordenados.slice(filtros.cursor, filtros.cursor + PAGINA_VITRINE);
    const proximo = filtros.cursor + PAGINA_VITRINE;
    res.json({
      anuncios: pagina.map((a) => paraCliente(a, false, distanciaKm(a, filtros))),
      proximoCursor: proximo < ordenados.length ? String(proximo) : null,
      total: ordenados.length,
    });
  } catch (error) {
    responderErro(res, error);
  }
});

// ---------- Criar e editar ----------

marketplaceRouter.post("/anuncios", async (req: Request, res: Response) => {
  try {
    const uid = uidDe(req, res);
    if (!uid) return;
    const body = doBody(req);
    if (body.aceiteTermo !== true) {
      res.status(400).json({erro: "Aceite o termo de anúncio para publicar"});
      return;
    }
    const dados = validarDadosAnuncio(body);
    if ("erro" in dados) {
      res.status(400).json({erro: dados.erro});
      return;
    }
    if (!fotosDoUsuario(dados.fotos, uid)) {
      res.status(400).json({erro: "Foto inválida"});
      return;
    }
    const config = await carregarConfigMarketplace();
    const agora = Date.now();
    const agoraIso = new Date(agora).toISOString();
    const anuncio: Anuncio = {
      ...dados,
      ...camposDerivados(dados),
      id: marketplaceRepository.novoIdAnuncio(),
      vendedorId: uid,
      estado: "em_analise",
      moderacao: {
        origem: "ia",
        veredito: "pendente",
        pendenteAdmin: false,
        pendenteIa: false,
      },
      qtdSalvos: 0,
      qtdConversas: 0,
      criadoEm: agoraIso,
      atualizadoEm: agoraIso,
    };
    const resultado = await marketplaceRepository.criarAnuncio(anuncio, config, agora);
    if (!resultado.ok) {
      res.status(429).json({erro: resultado.erro});
      return;
    }
    await marketplaceRepository.atualizarAnuncio(
      anuncio.id,
      camposSolicitarAnalise("criacao", agoraIso),
    );
    log.info("Marketplace", "Anúncio criado", {
      uid,
      anuncioId: anuncio.id,
      categoria: anuncio.categoria,
    });
    const criado = await marketplaceRepository.buscarAnuncio(anuncio.id);
    res.status(201).json({anuncio: paraCliente(criado ?? anuncio, false)});
  } catch (error) {
    responderErro(res, error);
  }
});

marketplaceRouter.patch("/anuncios/:id", async (req: Request, res: Response) => {
  try {
    const uid = uidDe(req, res);
    if (!uid) return;
    const anuncio = await anuncioDoVendedor(req, res, uid);
    if (!anuncio) return;
    if (anuncio.estado === "vendido" || anuncio.estado === "expirado") {
      res.status(409).json({erro: "Este anúncio não pode mais ser editado"});
      return;
    }
    const dados = validarDadosAnuncio(doBody(req));
    if ("erro" in dados) {
      res.status(400).json({erro: dados.erro});
      return;
    }
    const fotosNovas = dados.fotos.filter((f) => !anuncio.fotos.some((a) => a.path === f.path));
    if (!fotosDoUsuario(fotosNovas, uid)) {
      res.status(400).json({erro: "Foto inválida"});
      return;
    }
    const agora = Date.now();
    const agoraIso = new Date(agora).toISOString();
    const removidas = anuncio.fotos
      .filter((f) => !dados.fotos.some((n) => n.path === f.path))
      .map((f) => f.path);
    const campos: Record<string, unknown> = {
      ...dados,
      ...camposDerivados(dados),
      // Campos opcionais apagados na edição.
      descricao: dados.descricao,
      condicao: dados.condicao,
      tamanho: dados.tamanho,
      marcaItem: dados.marcaItem,
      moto: dados.moto,
      atualizadoEm: agoraIso,
    };
    if (anuncio.estado === "recusado") {
      // Editar e reenviar: volta a Em análise sem contar no limite diário (Q21).
      Object.assign(campos, {
        estado: "em_analise",
        motivoRecusa: undefined,
        apagarEm: undefined,
        reenvio: true,
        "moderacao.pendenteAdmin": false,
        "moderacao.motivoFila": undefined,
        "moderacao.veredito": "pendente",
      }, camposSolicitarAnalise("criacao", agoraIso));
    } else if (anuncio.estado === "em_analise") {
      Object.assign(campos, camposSolicitarAnalise("criacao", agoraIso));
    } else if (mudouConteudoModerado(anuncio, dados)) {
      // Q19: publica na hora e a IA reavalia em segundo plano.
      Object.assign(campos, camposSolicitarAnalise("edicao", agoraIso));
    }
    await marketplaceRepository.atualizarAnuncio(anuncio.id, campos);
    if (removidas.length > 0) await marketplaceRepository.apagarArquivos(removidas);
    const atualizado = await marketplaceRepository.buscarAnuncio(anuncio.id);
    if (atualizado && (anuncio.preco !== atualizado.preco || anuncio.titulo !== atualizado.titulo ||
      anuncio.fotos[0]?.url !== atualizado.fotos[0]?.url)) {
      await sincronizarConversas(atualizado, "");
    }
    res.json({anuncio: atualizado ? paraCliente(atualizado, false) : null});
  } catch (error) {
    responderErro(res, error);
  }
});

marketplaceRouter.post("/anuncios/:id/estado", async (req: Request, res: Response) => {
  try {
    const uid = uidDe(req, res);
    if (!uid) return;
    const anuncio = await anuncioDoVendedor(req, res, uid);
    if (!anuncio) return;
    const body = doBody(req);
    const para = body.estado as EstadoAnuncio;
    if (!ESTADOS_ANUNCIO.includes(para) || !transicaoPermitida(anuncio.estado, para)) {
      res.status(409).json({erro: "Não dá para mudar o anúncio para esse estado agora"});
      return;
    }
    let vendidoPara: string | undefined;
    if (para === "vendido" && typeof body.vendidoPara === "string" && body.vendidoPara) {
      const conversa = await marketplaceRepository.buscarConversa(
        idConversa(anuncio.id, body.vendidoPara),
      );
      if (!conversa) {
        res.status(400).json({erro: "Escolha uma das pessoas que conversaram com você"});
        return;
      }
      vendidoPara = body.vendidoPara;
    }
    await marketplaceRepository.atualizarAnuncio(
      anuncio.id,
      camposDeEstado(para, Date.now(), vendidoPara),
    );
    const atualizado = await marketplaceRepository.buscarAnuncio(anuncio.id);
    if (atualizado) await sincronizarConversas(atualizado, undefined);
    res.json({anuncio: atualizado ? paraCliente(atualizado, false) : null});
  } catch (error) {
    responderErro(res, error);
  }
});

marketplaceRouter.post("/anuncios/:id/renovar", async (req: Request, res: Response) => {
  try {
    const uid = uidDe(req, res);
    if (!uid) return;
    const anuncio = await anuncioDoVendedor(req, res, uid);
    if (!anuncio) return;
    if (!["ativo", "reservado", "expirado"].includes(anuncio.estado)) {
      res.status(409).json({erro: "Só anúncios no ar ou expirados podem ser renovados"});
      return;
    }
    const config = await carregarConfigMarketplace();
    if (anuncio.estado === "expirado" &&
      await marketplaceRepository.contarAtivos(uid) >= config.limiteAtivos) {
      res.status(429).json({
        erro: `Você já tem ${config.limiteAtivos} anúncios ativos. ` +
          "Pause ou encerre algum para renovar.",
      });
      return;
    }
    const agora = Date.now();
    const agoraIso = new Date(agora).toISOString();
    await marketplaceRepository.atualizarAnuncio(anuncio.id, {
      expiraEm: new Date(agora + config.diasExpiracao * DIA_MS).toISOString(),
      avisoExpiracaoEm: undefined,
      atualizadoEm: agoraIso,
      ...(anuncio.estado === "expirado" ?
        {estado: "ativo", apagarEm: undefined, publicadoEm: agoraIso} :
        {}),
    });
    const atualizado = await marketplaceRepository.buscarAnuncio(anuncio.id);
    if (atualizado && anuncio.estado === "expirado") {
      await sincronizarConversas(atualizado, undefined);
    }
    res.json({anuncio: atualizado ? paraCliente(atualizado, false) : null});
  } catch (error) {
    responderErro(res, error);
  }
});

marketplaceRouter.delete("/anuncios/:id", async (req: Request, res: Response) => {
  try {
    const uid = uidDe(req, res);
    if (!uid) return;
    const anuncio = await anuncioDoVendedor(req, res, uid);
    if (!anuncio) return;
    await marketplaceRepository.apagarAnuncio(anuncio);
    await sincronizarConversas(
      {...anuncio, estado: "removido" as EstadoAnuncio},
      "Anúncio removido",
    );
    res.status(204).end();
  } catch (error) {
    responderErro(res, error);
  }
});

// ---------- Detalhe, meus anúncios e salvos ----------

marketplaceRouter.get("/anuncios/:id", async (req: Request, res: Response) => {
  try {
    const uid = uidDe(req, res);
    if (!uid) return;
    const [anuncio, perfil, bloqueados] = await Promise.all([
      marketplaceRepository.buscarAnuncio(param(req, "id")),
      usuarioRepository.buscarPorId(uid),
      bloqueioRepository.setDoPar(uid),
    ]);
    const admin = perfil?.admin === true;
    if (!anuncio || !podeVerAnuncio(anuncio, uid, admin, Date.now()) ||
      (!admin && estaNoParBloqueado(bloqueados, anuncio.vendedorId))) {
      indisponivel(res);
      return;
    }
    const souVendedor = anuncio.vendedorId === uid;
    const [vendedor, salvo, conversa, conversas] = await Promise.all([
      resumoVendedor(anuncio.vendedorId),
      marketplaceRepository.estaSalvo(uid, anuncio.id),
      souVendedor ? Promise.resolve(null) :
        marketplaceRepository.buscarConversa(idConversa(anuncio.id, uid)),
      souVendedor ?
        marketplaceRepository.listarConversasDoAnuncio(anuncio.id) :
        Promise.resolve([]),
    ]);
    const compradores = souVendedor && conversas.length > 0 ?
      await usuarioRepository.buscarPorIds(conversas.map((c) => c.compradorId)) :
      [];
    res.json({
      anuncio: paraCliente(anuncio, admin),
      vendedor,
      salvo,
      souVendedor,
      minhaConversaId: conversa?.id ?? null,
      // Para "vendi para…" (Q12), só o vendedor recebe.
      interessados: compradores.map((u) => ({
        uid: u.uid,
        nome: nomeExibicao(u),
        fotoUrl: u.fotoUrl,
      })),
    });
  } catch (error) {
    responderErro(res, error);
  }
});

marketplaceRouter.get("/meus-anuncios", async (req: Request, res: Response) => {
  try {
    const uid = uidDe(req, res);
    if (!uid) return;
    const estado = ESTADOS_ANUNCIO.includes(req.query.estado as EstadoAnuncio) ?
      req.query.estado as EstadoAnuncio :
      undefined;
    const anuncios = await marketplaceRepository.listarDoVendedor(uid, estado);
    res.json({anuncios: anuncios.map((a) => paraCliente(a, false))});
  } catch (error) {
    responderErro(res, error);
  }
});

marketplaceRouter.post("/anuncios/:id/salvar", async (req: Request, res: Response) => {
  try {
    const uid = uidDe(req, res);
    if (!uid) return;
    const anuncio = await marketplaceRepository.buscarAnuncio(param(req, "id"));
    if (!anuncio || !ESTADOS_VITRINE.includes(anuncio.estado)) {
      indisponivel(res);
      return;
    }
    await marketplaceRepository.salvar(uid, anuncio.id, new Date().toISOString());
    res.json({salvo: true});
  } catch (error) {
    responderErro(res, error);
  }
});

marketplaceRouter.delete("/anuncios/:id/salvar", async (req: Request, res: Response) => {
  try {
    const uid = uidDe(req, res);
    if (!uid) return;
    await marketplaceRepository.removerSalvo(uid, param(req, "id"));
    res.json({salvo: false});
  } catch (error) {
    responderErro(res, error);
  }
});

marketplaceRouter.get("/salvos", async (req: Request, res: Response) => {
  try {
    const uid = uidDe(req, res);
    if (!uid) return;
    const ids = await marketplaceRepository.listarSalvos(uid);
    const [anuncios, bloqueados] = await Promise.all([
      marketplaceRepository.buscarAnuncios(ids),
      bloqueioRepository.setDoPar(uid),
    ]);
    const porId = new Map(anuncios.map((a) => [a.id, a]));
    const agora = Date.now();
    const disponiveis = ids
      .map((id) => porId.get(id))
      .filter((a): a is Anuncio =>
        Boolean(a) && !estaNoParBloqueado(bloqueados, a?.vendedorId ?? ""));
    const visiveis = disponiveis.filter((a) => ESTADOS_VITRINE.includes(a.estado));
    res.json({
      anuncios: visiveis.map((a) => paraCliente(a, false)),
      // Q27/critério 13: o que saiu do ar some da lista, com o aviso.
      foraDoAr: ids.length - visiveis.length,
      vendidosRecentes: disponiveis
        .filter((a) => a.estado === "vendido" && visivelPeloLink(a, agora)).length,
    });
  } catch (error) {
    responderErro(res, error);
  }
});

// ---------- Chat (E2) ----------

type PessoaChat = {uid: string; nome: string; fotoUrl: string};

type UsuarioChat = {uid: string; apelido: string; nome: string; fotoUrl: string};

const pessoa = (u: UsuarioChat | undefined, uid: string): PessoaChat =>
  u ? {uid: u.uid, nome: nomeExibicao(u), fotoUrl: u.fotoUrl} : {uid, nome: "Piloto", fotoUrl: ""};

const paraConversaCliente = (c: ConversaMarketplace, uid: string, outro: PessoaChat) => ({
  id: c.id,
  anuncioId: c.anuncioId,
  souVendedor: c.vendedorId === uid,
  anuncio: c.anuncioResumo,
  outro,
  ultimaMensagemTexto: c.ultimaMensagemTexto,
  ultimaMensagemEm: c.ultimaMensagemEm,
  ultimaMensagemMinha: c.ultimaMensagemAutorId === uid,
  naoLida: c.naoLidaPara.includes(uid),
  bloqueada: c.bloqueada,
});

const outroDe = (c: ConversaMarketplace, uid: string): string =>
  c.vendedorId === uid ? c.compradorId : c.vendedorId;

/** Grava a mensagem, cria a conversa se preciso e avisa o outro lado. */
const enviarNaConversa = async (
  base: ConversaMarketplace,
  autorId: string,
  conteudo: {texto?: string; foto?: {url: string; path: string}},
): Promise<{nova: boolean; mensagem: MensagemMarketplace}> => {
  const destinatarioId = outroDe(base, autorId);
  const resultado = await marketplaceRepository.enviarMensagem(base, {
    autorId,
    ...(conteudo.texto ? {texto: conteudo.texto} : {}),
    ...(conteudo.foto ? {foto: conteudo.foto} : {}),
    tipo: conteudo.foto ? "foto" : "texto",
    criadoEm: new Date().toISOString(),
  }, destinatarioId);
  try {
    const autor = await usuarioRepository.buscarPorId(autorId);
    await notificarMensagemMarketplace(
      destinatarioId,
      autorId,
      base.id,
      nomeExibicao(autor),
      conteudo.foto ? "📷 Foto" : trechoMensagem(conteudo.texto ?? ""),
    );
  } catch (error) {
    log.warn("Marketplace", "Falha no push de mensagem", {conversaId: base.id, ...erroDe(error)});
  }
  return resultado;
};

const lerConteudo = (
  body: Record<string, unknown>,
  conversaId: string,
  uid: string,
): {texto?: string; foto?: {url: string; path: string}} | {erro: string} => {
  const texto = typeof body.texto === "string" ? body.texto.trim() : "";
  const foto = body.foto && typeof body.foto === "object" ?
    body.foto as Record<string, unknown> :
    null;
  if (foto) {
    const url = typeof foto.url === "string" ? foto.url : "";
    const path = typeof foto.path === "string" ? foto.path : "";
    const prefixo = `marketplace/conversas/${conversaId}/${uid}/`;
    if (!/^https?:\/\//.test(url) || !path.startsWith(prefixo)) {
      return {erro: "Foto inválida"};
    }
    return {foto: {url, path}};
  }
  if (!texto) return {erro: "Escreva uma mensagem"};
  if (texto.length > LIMITE_MENSAGEM) {
    return {erro: `A mensagem pode ter até ${LIMITE_MENSAGEM} caracteres`};
  }
  return {texto};
};

marketplaceRouter.post("/anuncios/:id/interesse", async (req: Request, res: Response) => {
  try {
    const uid = uidDe(req, res);
    if (!uid) return;
    const anuncio = await marketplaceRepository.buscarAnuncio(param(req, "id"));
    if (!anuncio) {
      indisponivel(res);
      return;
    }
    if (anuncio.vendedorId === uid) {
      res.status(400).json({erro: "Este anúncio é seu"});
      return;
    }
    if (!ESTADOS_VITRINE.includes(anuncio.estado)) {
      res.status(409).json({erro: "Este anúncio não está mais disponível"});
      return;
    }
    const bloqueados = await bloqueioRepository.setDoPar(uid);
    if (estaNoParBloqueado(bloqueados, anuncio.vendedorId)) {
      res.status(403).json({erro: ERRO_MENSAGEM_BLOQUEADO});
      return;
    }
    const id = idConversa(anuncio.id, uid);
    const conteudo = lerConteudo({texto: doBody(req).texto ?? TEXTO_INTERESSE_PADRAO}, id, uid);
    if ("erro" in conteudo) {
      res.status(400).json({erro: conteudo.erro});
      return;
    }
    const existente = await marketplaceRepository.buscarConversa(id);
    if (existente?.bloqueada) {
      res.status(403).json({erro: ERRO_MENSAGEM_BLOQUEADO});
      return;
    }
    const base: ConversaMarketplace = existente ?? {
      id,
      anuncioId: anuncio.id,
      vendedorId: anuncio.vendedorId,
      compradorId: uid,
      participantes: [anuncio.vendedorId, uid],
      anuncioResumo: resumoConversa(anuncio),
      ultimaMensagemTexto: "",
      ultimaMensagemEm: "",
      ultimaMensagemAutorId: "",
      naoLidaPara: [],
      apagadaPara: [],
      bloqueada: false,
      criadoEm: new Date().toISOString(),
    };
    const {nova} = await enviarNaConversa(base, uid, conteudo);
    res.status(nova ? 201 : 200).json({conversaId: id, nova});
  } catch (error) {
    responderErro(res, error);
  }
});

marketplaceRouter.get("/conversas", async (req: Request, res: Response) => {
  try {
    const uid = uidDe(req, res);
    if (!uid) return;
    const aba = req.query.aba === "vendendo" ? "vendendo" : "comprando";
    const cursor = textoQuery(req.query.cursor);
    const pagina = await marketplaceRepository.listarConversas(uid, aba, cursor);
    const outros = await usuarioRepository.buscarPorIds(
      [...new Set(pagina.itens.map((c) => outroDe(c, uid)))],
    );
    const porUid = new Map(outros.map((u) => [u.uid, u]));
    res.json({
      conversas: pagina.itens.map((c) => {
        const outroId = outroDe(c, uid);
        return paraConversaCliente(c, uid, pessoa(porUid.get(outroId), outroId));
      }),
      proximoCursor: pagina.proximoCursor,
    });
  } catch (error) {
    responderErro(res, error);
  }
});

marketplaceRouter.get("/nao-lidas", async (req: Request, res: Response) => {
  try {
    const uid = uidDe(req, res);
    if (!uid) return;
    res.json({total: await marketplaceRepository.contarNaoLidas(uid)});
  } catch (error) {
    responderErro(res, error);
  }
});

/** Carrega a conversa e confere a participação. */
const conversaDoParticipante = async (
  req: Request,
  res: Response,
  uid: string,
): Promise<ConversaMarketplace | null> => {
  const conversa = await marketplaceRepository.buscarConversa(param(req, "id"));
  if (!conversa || !conversa.participantes.includes(uid)) {
    res.status(404).json({erro: "Conversa não encontrada"});
    return null;
  }
  return conversa;
};

marketplaceRouter.get("/conversas/:id", async (req: Request, res: Response) => {
  try {
    const uid = uidDe(req, res);
    if (!uid) return;
    const conversa = await conversaDoParticipante(req, res, uid);
    if (!conversa) return;
    const outroId = outroDe(conversa, uid);
    const [outro, bloqueados] = await Promise.all([
      usuarioRepository.buscarPorId(outroId),
      bloqueioRepository.setDoPar(uid),
    ]);
    res.json({
      conversa: {
        ...paraConversaCliente(conversa, uid, pessoa(outro ?? undefined, outroId)),
        bloqueada: conversa.bloqueada || estaNoParBloqueado(bloqueados, outroId),
      },
    });
  } catch (error) {
    responderErro(res, error);
  }
});

marketplaceRouter.get("/conversas/:id/mensagens", async (req: Request, res: Response) => {
  try {
    const uid = uidDe(req, res);
    if (!uid) return;
    const conversa = await conversaDoParticipante(req, res, uid);
    if (!conversa) return;
    const cursor = textoQuery(req.query.cursor);
    const depois = textoQuery(req.query.depois);
    const mensagens = await marketplaceRepository.listarMensagens(
      conversa.id,
      {antes: cursor, depois},
    );
    if (conversa.naoLidaPara.includes(uid)) {
      await marketplaceRepository.marcarLida(conversa.id, uid);
    }
    res.json({
      mensagens,
      proximoCursor: !depois && mensagens.length >= 40 ? mensagens[0]?.criadoEm ?? null : null,
      anuncio: conversa.anuncioResumo,
    });
  } catch (error) {
    responderErro(res, error);
  }
});

marketplaceRouter.post("/conversas/:id/mensagens", async (req: Request, res: Response) => {
  try {
    const uid = uidDe(req, res);
    if (!uid) return;
    const conversa = await conversaDoParticipante(req, res, uid);
    if (!conversa) return;
    const bloqueados = await bloqueioRepository.setDoPar(uid);
    if (conversa.bloqueada || estaNoParBloqueado(bloqueados, outroDe(conversa, uid))) {
      res.status(403).json({erro: ERRO_MENSAGEM_BLOQUEADO});
      return;
    }
    const conteudo = lerConteudo(doBody(req), conversa.id, uid);
    if ("erro" in conteudo) {
      res.status(400).json({erro: conteudo.erro});
      return;
    }
    const {mensagem} = await enviarNaConversa(conversa, uid, conteudo);
    res.status(201).json({mensagem});
  } catch (error) {
    responderErro(res, error);
  }
});

marketplaceRouter.delete("/conversas/:id", async (req: Request, res: Response) => {
  try {
    const uid = uidDe(req, res);
    if (!uid) return;
    const conversa = await conversaDoParticipante(req, res, uid);
    if (!conversa) return;
    await marketplaceRepository.apagarParaMim(conversa.id, uid);
    res.status(204).end();
  } catch (error) {
    responderErro(res, error);
  }
});

marketplaceRouter.post("/conversas/:id/bloquear", async (req: Request, res: Response) => {
  try {
    const uid = uidDe(req, res);
    if (!uid) return;
    const conversa = await conversaDoParticipante(req, res, uid);
    if (!conversa) return;
    await bloqueioRepository.bloquear(uid, outroDe(conversa, uid));
    await marketplaceRepository.atualizarConversa(conversa.id, {bloqueada: true});
    res.json({bloqueada: true});
  } catch (error) {
    responderErro(res, error);
  }
});

// ---------- Admin ----------

adminMarketplaceRouter.get("/fila", async (_req: Request, res: Response) => {
  try {
    const fila = await marketplaceRepository.listarFilaAdmin();
    const vendedores = await usuarioRepository.buscarPorIds(
      [...new Set(fila.map((a) => a.vendedorId))],
    );
    const porUid = new Map(vendedores.map((u) => [u.uid, u]));
    res.json({
      itens: fila.map((a) => ({
        anuncio: paraCliente(a, true),
        vendedor: pessoa(porUid.get(a.vendedorId), a.vendedorId),
      })),
    });
  } catch (error) {
    responderErro(res, error);
  }
});

const DECISOES: DecisaoAdmin[] = ["aprovar", "recusar", "manter", "tirar_do_ar"];

adminMarketplaceRouter.post("/:id/decisao", async (req: Request, res: Response) => {
  try {
    const uid = uidDe(req, res);
    if (!uid) return;
    const body = doBody(req);
    const decisao = body.decisao as DecisaoAdmin;
    if (!DECISOES.includes(decisao)) {
      res.status(400).json({erro: "Decisão inválida"});
      return;
    }
    const motivo = typeof body.motivo === "string" ? body.motivo.trim().slice(0, 300) : "";
    if ((decisao === "recusar" || decisao === "tirar_do_ar") && motivo.length < 3) {
      res.status(400).json({erro: "Informe o motivo da recusa"});
      return;
    }
    const categoria = typeof body.categoria === "string" && categoriaPorId(body.categoria) ?
      body.categoria :
      undefined;
    const anuncio = await marketplaceRepository.buscarAnuncio(param(req, "id"));
    if (!anuncio) {
      indisponivel(res);
      return;
    }
    const atualizado = await decidirComoAdmin(anuncio, uid, decisao, motivo, categoria);
    log.info("Marketplace", "Decisão de admin", {anuncioId: anuncio.id, decisao, adminId: uid});
    res.json({anuncio: atualizado ? paraCliente(atualizado, true) : null});
  } catch (error) {
    responderErro(res, error);
  }
});

// ---------- Público (E3) ----------

marketplacePublicoRouter.get("/:id", async (req: Request, res: Response) => {
  try {
    const anuncio = await marketplaceRepository.buscarAnuncio(param(req, "id"));
    if (!anuncio || !visivelPeloLink(anuncio, Date.now())) {
      res.json({indisponivel: true});
      return;
    }
    const vendedor = await usuarioRepository.buscarPorId(anuncio.vendedorId);
    res.json({
      indisponivel: false,
      anuncio: {
        id: anuncio.id,
        titulo: anuncio.titulo,
        preco: anuncio.preco,
        estado: anuncio.estado,
        categoria: anuncio.categoria,
        cidade: anuncio.cidade,
        uf: anuncio.uf,
        descricao: anuncio.descricao ?? "",
        fotos: anuncio.fotos.map((f) => ({url: f.url})),
        negociavel: anuncio.negociavel,
        aceitaTroca: anuncio.aceitaTroca,
        enviaBrasil: anuncio.enviaBrasil,
        condicao: anuncio.condicao ?? null,
        moto: anuncio.moto ? {
          marcaNome: anuncio.moto.marcaNome,
          modeloNome: anuncio.moto.modeloNome,
          ano: anuncio.moto.ano,
          km: anuncio.moto.km,
        } : null,
      },
      // Sem uid nem contato (§9).
      vendedor: {nome: nomeExibicao(vendedor), fotoUrl: vendedor?.fotoUrl ?? ""},
    });
  } catch (error) {
    responderErro(res, error);
  }
});

// ---------- Tarefas agendadas (Cloud Scheduler, X-Cron-Secret) ----------

const tarefa = (fn: () => Promise<unknown>) => async (req: Request, res: Response) => {
  if (!cronSecretConfere(req.get("x-cron-secret"))) {
    res.status(404).json({erro: "Não encontrado"});
    return;
  }
  try {
    res.json(await fn());
  } catch (error) {
    responderErro(res, error);
  }
};

/** A cada hora. */
marketplaceInternoRouter.post("/expirar", tarefa(() => expirarAnuncios()));
/** Diária. */
marketplaceInternoRouter.post("/limpeza", tarefa(() => limparMarketplace()));
/** Mensal. */
marketplaceInternoRouter.post("/importar-fipe", tarefa(() => importarFipe()));
/** A cada 15 min. */
marketplaceInternoRouter.post("/reprocessar-ia", tarefa(async () => ({
  reprocessados: await reprocessarModeracao(),
})));
