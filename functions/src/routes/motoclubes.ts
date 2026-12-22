import {Router, Request, Response} from "express";
import {autenticar} from "../middleware/auth";
import {responderErro} from "../middleware/errors";
import {rateLimitAutenticado} from "../middleware/rate-limit";
import {apelidoExibicao} from "../lib/apelido";
import {normalizarBusca, ordenarBuscaComSeguidos, termoBusca} from "../lib/busca-piloto";
import {cancelarEventosFuturosDoClube} from "../lib/cancelar-evento";
import {erroDe, log} from "../lib/log";
import {estaNoParBloqueado, omitirBloqueados} from "../lib/moderacao";
import {
  AMOSTRA_MEMBROS,
  clubeBateBusca,
  decidirSaida,
  ERRO_CLUBE_AUSENTE,
  ERRO_CONVITE_AUSENTE,
  ERRO_CONVITE_DECIDIDO,
  ERRO_CONVITE_EXPIRADO,
  ERRO_JA_MEMBRO_CLUBE,
  ERRO_JA_TEM_CLUBE,
  ERRO_LIMITE_GRUPOS,
  ERRO_SO_DIRETORIA,
  ERRO_SO_GRUPO,
  ERRO_SO_LIDER,
  ERRO_SOLICITACAO_AUSENTE,
  ERRO_SOLICITACAO_DECIDIDA,
  ERRO_SOLICITACAO_PENDENTE,
  LIMITE_GRUPOS_LIDER,
  liberaSolicitacaoEm,
  podeGerirMembros,
  statusSolicitacaoEfetivo,
  tipoValido,
  validarMensagemSolicitacao,
  baseSlug,
  erroJaMembro,
  slugLivre,
  validarCadastro,
  ehFalha,
  expiraEmDe,
  ordenarMembros,
  ordenarPorDistancia,
  PAGINA_CLUBES,
  PAGINA_FOTOS,
  PAGINA_MEMBROS,
  paraCard,
  statusEfetivo,
  transicaoConvite,
  validarCargo,
  validarConvite,
  validarEdicao,
  validarTransferencia,
  type Falha,
} from "../lib/motoclube";
import {
  aposEntrada,
  aposSaida,
  avisarMotoclube,
  nomeAtor,
  registrarEntrada,
  registrarSistemaClube,
} from "../lib/motoclube-servico";
import {textoSistema} from "../lib/clube-chat";
import {notificarSolicitacaoClube} from "../lib/notificacoes";
import {temPermissao} from "../lib/organizador";
import {
  avisarClubeCriadoPorOrganizador,
  sincronizarLiderOrganizador,
} from "../lib/organizador-servico";
import {paraItemGrade} from "../lib/post-foto-publico";
import {ehParticipanteAceito} from "../lib/participante-role";
import {TEXTO_LOCAL_OCULTO, diaDaSaida, saidaReservada} from "../lib/sigilo-saida";
import {tipoContaDe} from "../lib/vinculo-mochilinha";
import {
  bloqueioRepository,
  motoclubeRepository,
  postFotoRepository,
  roleRepository,
  seguirRepository,
  solicitacaoClubeRepository,
  usuarioRepository,
  usuarioRoleRepository,
} from "../repositories";
import type {
  PapelMotoclube,
  ConviteMotoclubeItem,
  ConvitePendenteLider,
  MembroMotoclube,
  MembroPublico,
  Motoclube,
  PaginaMotoclube,
  RoleMotoclubeResumo,
  TipoClube,
} from "../types/motoclube";
import type {Role} from "../types/role";
import type {Usuario} from "../types/usuario";

/**
 * SPEC 078 — motoclube. Uid só do token. Clube arquivado = 404.
 *
 * GET    /motoclubes?busca=&lat=&lng=&cursor=
 * GET    /motoclubes/:slug
 * GET    /motoclubes/:slug/membros?busca=&filtro=todos|sigo|nao_sigo&cursor=
 * GET    /motoclubes/:slug/roles?tipo=proximos|realizados
 * GET    /motoclubes/:slug/fotos?cursor=
 * PATCH  /motoclubes/:slug                    (líder)
 * POST   /motoclubes/:slug/convites           (líder)
 * GET    /motoclubes/:slug/convites           (líder)
 * DELETE /motoclubes/:slug/convites/:id       (líder)
 * GET    /motoclubes/:slug/convidaveis?busca= (líder)
 * PATCH  /motoclubes/:slug/membros/:uid       (líder) {cargo?, papel?: admin|membro}
 * DELETE /motoclubes/:slug/membros/:uid       (líder/admin removem / o próprio sai)
 * POST   /motoclubes/:slug/solicitacoes       SPEC 086 (Grupo) {mensagem?}
 * GET    /motoclubes/:slug/solicitacoes       (líder, admin)
 * PATCH  /motoclubes/:slug/solicitacoes/:uid  (líder, admin) {acao: aprovar|recusar}
 * DELETE /meu-motoclube/solicitacoes/:clubeId o solicitante cancela
 * POST   /motoclubes/:slug/lideranca          (líder) {usuarioId}
 *
 * GET    /motoclube/convites                  meus convites pendentes
 * PATCH  /motoclube/convites/:id              {acao: aceitar|recusar}
 */
export const motoclubesRouter = Router();
export const meuMotoclubeRouter = Router();

motoclubesRouter.use(autenticar);
motoclubesRouter.use(rateLimitAutenticado);
meuMotoclubeRouter.use(autenticar);
meuMotoclubeRouter.use(rateLimitAutenticado);

const corpo = (req: Request): Record<string, unknown> =>
  req.body && typeof req.body === "object" ? req.body as Record<string, unknown> : {};

const lerParam = (req: Request, nome: string): string => {
  const v = req.params[nome];
  return typeof v === "string" ? v.trim() : "";
};

const lerQuery = (req: Request, nome: string): string => {
  const v = req.query[nome];
  return typeof v === "string" ? v.trim() : "";
};

const offsetDoCursor = (req: Request): number => {
  const n = Number(lerQuery(req, "cursor"));
  return Number.isInteger(n) && n > 0 ? n : 0;
};

const responderFalha = (res: Response, falha: Falha): void => {
  res.status(falha.status).json({erro: falha.erro});
};

const pontoDaQuery = (req: Request): {lat: number; lng: number} | null => {
  const lat = Number(lerQuery(req, "lat"));
  const lng = Number(lerQuery(req, "lng"));
  if (!lerQuery(req, "lat") || !lerQuery(req, "lng")) return null;
  if (!Number.isFinite(lat) || !Number.isFinite(lng)) return null;
  if (Math.abs(lat) > 90 || Math.abs(lng) > 180) return null;
  return {lat, lng};
};

type Carregado = {uid: string; eu: Usuario | null; clube: Motoclube};

/** Clube ativo pelo slug. Arquivado ou ausente responde 404. */
const carregarClube = async (req: Request, res: Response): Promise<Carregado | null> => {
  const uid = req.usuario?.uid;
  if (!uid) {
    res.status(401).json({erro: "Não autenticado"});
    return null;
  }
  const [clube, eu] = await Promise.all([
    motoclubeRepository.buscarPorSlug(lerParam(req, "slug")),
    usuarioRepository.buscarPorId(uid),
  ]);
  if (!clube || clube.status !== "ativo") {
    res.status(404).json({erro: ERRO_CLUBE_AUSENTE});
    return null;
  }
  return {uid, eu, clube};
};

/** Igual a `carregarClube`, e exige que o uid seja o líder (403). */
const carregarComoLider = async (req: Request, res: Response): Promise<Carregado | null> => {
  const c = await carregarClube(req, res);
  if (!c) return null;
  if (c.clube.liderId !== c.uid) {
    res.status(403).json({erro: ERRO_SO_LIDER});
    return null;
  }
  return c;
};

type CarregadoMembro = Carregado & {meuPapel: PapelMotoclube | null};

/** Clube ativo + meu papel nele (`null` se não sou membro ativo). */
const carregarComPapel = async (req: Request, res: Response): Promise<CarregadoMembro | null> => {
  const c = await carregarClube(req, res);
  if (!c) return null;
  const m = await motoclubeRepository.membro(c.clube.id, c.uid);
  return {...c, meuPapel: m && m.status === "ativo" ? m.papel : null};
};

/** Como `carregarComPapel`, mas exige líder ou admin do clube (403). */
const carregarComoDiretoria = async (
  req: Request,
  res: Response,
): Promise<CarregadoMembro | null> => {
  const c = await carregarComPapel(req, res);
  if (!c) return null;
  if (!podeGerirMembros(c.meuPapel)) {
    res.status(403).json({erro: ERRO_SO_DIRETORIA});
    return null;
  }
  return c;
};

const paraMembroPublico = (
  membro: MembroMotoclube,
  usuario: Usuario | undefined,
  seguidos: Set<string>,
): MembroPublico => ({
  uid: membro.usuarioId,
  nome: usuario?.nome ?? "",
  apelido: apelidoExibicao(usuario),
  fotoUrl: usuario?.fotoUrl ?? "",
  moto: usuario?.moto ?? "",
  tipoConta: tipoContaDe(usuario?.tipoConta),
  papel: membro.papel,
  cargo: membro.cargo,
  entrouEm: membro.entrouEm,
  seguidoPorMim: seguidos.has(membro.usuarioId),
});

/** Hidrata membros com usuário e "sigo". Remove quem está no par bloqueado. */
const hidratarMembros = async (
  membros: MembroMotoclube[],
  tokenUid: string,
): Promise<MembroPublico[]> => {
  const bloqueados = await bloqueioRepository.setDoPar(tokenUid);
  const visiveis = omitirBloqueados(membros, bloqueados, (m) => m.usuarioId);
  const uids = visiveis.map((m) => m.usuarioId);
  const [usuarios, vinculos] = await Promise.all([
    usuarioRepository.buscarPorIds(uids),
    seguirRepository.vinculosCom(tokenUid, uids),
  ]);
  const porUid = new Map(usuarios.map((u) => [u.uid, u]));
  const seguidos = new Set(
    [...vinculos.entries()].filter(([, v]) => v.seguidoPorMim).map(([uid]) => uid),
  );
  return visiveis
    .filter((m) => porUid.has(m.usuarioId))
    .map((m) => paraMembroPublico(m, porUid.get(m.usuarioId), seguidos));
};

/** Rolê fechado: quem lê e não foi aceito vê só o dia, sem hora nem saída. */
const resumoRole = (uid: string) => async (role: Role): Promise<RoleMotoclubeResumo> => {
  const reservada = role.acesso === "fechado" &&
    saidaReservada(role, uid, await ehParticipanteAceito(role, uid));
  return {
    id: role.id,
    titulo: role.titulo,
    fotoCapaUrl: role.fotoCapaUrl,
    dataHoraSaida: reservada ? diaDaSaida(role.dataHoraSaida) : role.dataHoraSaida,
    saidaNome: reservada ?
      TEXTO_LOCAL_OCULTO :
      role.localSaida.nome || role.localSaida.endereco,
    destinoNome: role.destinoFinal.nome || role.destinoFinal.endereco,
    soMembros: role.soMembros === true,
    confirmados: (await usuarioRoleRepository.contarConfirmados(role.id)) + 1,
    ...(reservada ? {saidaOculta: true as const} : {}),
  };
};

const ehProximo = (role: Role, agora: number): boolean =>
  !role.encerradoEm && Date.parse(role.dataHoraSaida) > agora;

/** Rolês do clube que o leitor pode ver (`soMembros` só para membros). */
const ehMembroDe = (eu: Usuario | null, clubeId: string): boolean =>
  eu?.motoclube?.id === clubeId || (eu?.grupos ?? []).some((g) => g.id === clubeId);

const rolesVisiveis = async (clube: Motoclube, eu: Usuario | null): Promise<Role[]> => {
  const membro = ehMembroDe(eu, clube.id);
  const roles = await roleRepository.listarPorMotoclube(clube.id);
  return roles.filter((r) => membro || r.soMembros !== true);
};

/* ---------------------------------------------------------------------------
 * Descoberta (MC14)
 * ------------------------------------------------------------------------ */

/**
 * SPEC 080 — organizador com `criarMotoclube` cadastra o clube e vira o líder.
 * Mesmo cadastro do admin, sem escolher o líder. Entra no ar na hora; os
 * admins são avisados. Quem já está em um clube recebe 409.
 */
motoclubesRouter.post("/", async (req: Request, res: Response) => {
  try {
    const uid = req.usuario?.uid as string;
    const tipo: TipoClube = corpo(req).tipo === "grupo" ? "grupo" : "motoclube";
    const eu = await usuarioRepository.buscarPorId(uid);
    if (tipo === "motoclube" && !temPermissao(eu, "criarMotoclube")) {
      res.status(403).json({erro: "Você não tem permissão para criar um motoclube"});
      return;
    }
    if (tipo === "grupo") {
      const lidera = await gruposLiderados(uid);
      if (lidera >= LIMITE_GRUPOS_LIDER) {
        res.status(409).json({erro: ERRO_LIMITE_GRUPOS});
        return;
      }
    }
    const v = validarCadastro({...corpo(req), liderId: uid}, new Date(), {
      brasaoOpcional: tipo === "grupo",
    });
    if (!v.ok) {
      res.status(v.status).json({erro: v.erro});
      return;
    }
    const base = baseSlug(v.dados.sigla, v.dados.nome);
    for (let tentativa = 0; tentativa < 2; tentativa += 1) {
      const slug = slugLivre(base, await motoclubeRepository.slugsComPrefixo(base));
      const r = await motoclubeRepository.criar({...v.dados, tipo, slug, criadoPor: uid});
      if (r.ok) {
        await registrarEntrada(uid, r.clube.id);
        if (tipo === "motoclube") {
          await sincronizarLiderOrganizador(uid, null, r.clube.nome);
          await avisarClubeCriadoPorOrganizador(uid, r.clube);
        }
        log.info("Motoclube", "Clube criado", {uid, clubeId: r.clube.id, slug, tipo});
        res.status(201).json({
          id: r.clube.id,
          slug: r.clube.slug,
          nome: r.clube.nome,
          sigla: r.clube.sigla,
          tipo,
        });
        return;
      }
      if (r.motivo === "lider_com_clube") {
        res.status(409).json({erro: erroJaMembro(r.clubeDoLider ?? "outro clube")});
        return;
      }
      if (r.motivo === "lider_ausente") {
        res.status(404).json({erro: "Perfil não encontrado"});
        return;
      }
    }
    res.status(409).json({erro: "slug em uso; tente de novo"});
  } catch (error) {
    responderErro(res, error);
  }
});

/** Quantos Grupos a pessoa lidera hoje. */
const gruposLiderados = async (uid: string): Promise<number> => {
  const lidera = (await motoclubeRepository.membrosAtivosDoUsuario(uid))
    .filter((m) => m.papel === "lider");
  if (lidera.length === 0) return 0;
  const clubes = await motoclubeRepository.buscarPorIds(lidera.map((m) => m.motoclubeId));
  return clubes.filter((c) => c.tipo === "grupo" && c.status === "ativo").length;
};

motoclubesRouter.get("/", async (req: Request, res: Response) => {
  try {
    const busca = lerQuery(req, "busca");
    const ponto = pontoDaQuery(req);
    const offset = offsetDoCursor(req);
    const tipoPedido = lerQuery(req, "tipo");
    const clubes = (await motoclubeRepository.listar({
      status: "ativo",
      ...(tipoValido(tipoPedido) ? {tipo: tipoPedido} : {}),
    })).filter((c) => clubeBateBusca(c, busca));
    const ordenados = ordenarPorDistancia(clubes.map((c) => paraCard(c, ponto)));
    const pagina = ordenados.slice(offset, offset + PAGINA_CLUBES);
    const proximo = offset + PAGINA_CLUBES < ordenados.length ?
      String(offset + PAGINA_CLUBES) : null;
    res.json({itens: pagina, proximoCursor: proximo});
  } catch (error) {
    responderErro(res, error);
  }
});

/** Resolve o slug pelo id (chip da foto com marca do clube). */
motoclubesRouter.get("/id/:id", async (req: Request, res: Response) => {
  try {
    const clube = await motoclubeRepository.buscarPorId(lerParam(req, "id"));
    if (!clube || clube.status !== "ativo") {
      res.status(404).json({erro: ERRO_CLUBE_AUSENTE});
      return;
    }
    res.json({slug: clube.slug});
  } catch (error) {
    responderErro(res, error);
  }
});

/* ---------------------------------------------------------------------------
 * Página (MC4)
 * ------------------------------------------------------------------------ */

motoclubesRouter.get("/:slug", async (req: Request, res: Response) => {
  try {
    const c = await carregarClube(req, res);
    if (!c) return;
    const {uid, eu, clube} = c;
    const membros = ordenarMembros(await motoclubeRepository.listarMembrosAtivos(clube.id));
    const lider = membros.find((m) => m.papel === "lider" && m.usuarioId === clube.liderId);
    const amostra = membros.filter((m) => m !== lider).slice(0, AMOSTRA_MEMBROS + 4);
    const hidratados = await hidratarMembros(lider ? [lider, ...amostra] : amostra, uid);
    const liderPublico = lider ? hidratados.find((m) => m.uid === lider.usuarioId) ?? null : null;
    const agora = Date.now();
    const proximos = (await rolesVisiveis(clube, eu))
      .filter((r) => ehProximo(r, agora))
      .slice(0, 3);
    const meuMembro = await motoclubeRepository.membro(clube.id, uid);
    const meuPapel = meuMembro && meuMembro.status === "ativo" ? meuMembro.papel : null;
    const diretoria = podeGerirMembros(meuPapel);
    const [solicitacao, pendentes] = await Promise.all([
      clube.tipo === "grupo" && !meuPapel ?
        solicitacaoClubeRepository.buscar(clube.id, uid) : Promise.resolve(null),
      clube.tipo === "grupo" && diretoria ?
        solicitacaoClubeRepository.listarPendentes(clube.id, new Date()) : Promise.resolve([]),
    ]);
    const agoraSolic = new Date();
    const efetiva = solicitacao ? statusSolicitacaoEfetivo(solicitacao, agoraSolic) : null;
    const libera = liberaSolicitacaoEm(solicitacao, agoraSolic);
    const pagina: PaginaMotoclube = {
      id: clube.id,
      slug: clube.slug,
      nome: clube.nome,
      sigla: clube.sigla,
      brasaoUrl: clube.brasaoUrl,
      capaUrl: clube.capaUrl,
      cidade: clube.cidade,
      uf: clube.uf,
      anoFundacao: clube.anoFundacao,
      descricao: clube.descricao,
      instagram: clube.instagram,
      semLider: clube.semLider || !clube.liderId,
      totalMembros: clube.totalMembros,
      totalRolesRealizados: clube.totalRolesRealizados,
      kmJuntos: clube.kmJuntos,
      lider: liderPublico,
      membrosAmostra: hidratados
        .filter((m) => m.uid !== liderPublico?.uid)
        .slice(0, AMOSTRA_MEMBROS),
      proximosRoles: await Promise.all(proximos.map(resumoRole(uid))),
      meuPapel,
      tenhoClube: Boolean(eu?.motoclube),
      admin: eu?.admin === true,
      tipo: clube.tipo,
      chatAberto: clube.chatAberto,
      minhaSolicitacao: solicitacao && (efetiva === "pendente" || libera) ?
        {
          status: efetiva === "pendente" ? "pendente" : "recusada",
          ...(libera ? {podeSolicitarEm: libera} : {}),
        } :
        null,
      solicitacoesPendentes: pendentes.length,
    };
    res.json(pagina);
  } catch (error) {
    responderErro(res, error);
  }
});

motoclubesRouter.get("/:slug/membros", async (req: Request, res: Response) => {
  try {
    const c = await carregarClube(req, res);
    if (!c) return;
    const filtro = lerQuery(req, "filtro") || "todos";
    if (!["todos", "sigo", "nao_sigo"].includes(filtro)) {
      res.status(400).json({erro: "filtro inválido"});
      return;
    }
    const busca = normalizarBusca(lerQuery(req, "busca"));
    const offset = offsetDoCursor(req);
    let membros = ordenarMembros(await motoclubeRepository.listarMembrosAtivos(c.clube.id));
    if (busca) {
      membros = membros.filter((m) => m.nomeBusca.split(" ").some((p) => p.startsWith(busca)) ||
        m.nomeBusca.startsWith(busca));
    }
    let hidratados = await hidratarMembros(membros, c.uid);
    if (filtro === "sigo") hidratados = hidratados.filter((m) => m.seguidoPorMim);
    if (filtro === "nao_sigo") {
      hidratados = hidratados.filter((m) => !m.seguidoPorMim && m.uid !== c.uid);
    }
    const itens = hidratados.slice(offset, offset + PAGINA_MEMBROS);
    res.json({
      itens,
      total: hidratados.length,
      proximoCursor: offset + PAGINA_MEMBROS < hidratados.length ?
        String(offset + PAGINA_MEMBROS) : null,
      souLider: c.clube.liderId === c.uid,
      meuPapel: (await motoclubeRepository.membro(c.clube.id, c.uid))?.papel ?? null,
    });
  } catch (error) {
    responderErro(res, error);
  }
});

motoclubesRouter.get("/:slug/roles", async (req: Request, res: Response) => {
  try {
    const c = await carregarClube(req, res);
    if (!c) return;
    const tipo = lerQuery(req, "tipo") || "proximos";
    const agora = Date.now();
    const roles = await rolesVisiveis(c.clube, c.eu);
    const filtrados = tipo === "realizados" ?
      roles.filter((r) => !ehProximo(r, agora)).reverse() :
      roles.filter((r) => ehProximo(r, agora));
    res.json({itens: await Promise.all(filtrados.slice(0, 30).map(resumoRole(c.uid)))});
  } catch (error) {
    responderErro(res, error);
  }
});

motoclubesRouter.get("/:slug/fotos", async (req: Request, res: Response) => {
  try {
    const c = await carregarClube(req, res);
    if (!c) return;
    const pagina = await postFotoRepository.listarPorMarca(
      "motoclube",
      c.clube.id,
      lerQuery(req, "cursor") || null,
      PAGINA_FOTOS,
    );
    if (!pagina.ok) {
      res.status(400).json({erro: "cursor inválido"});
      return;
    }
    res.json({
      itens: pagina.itens.map((p) => ({...paraItemGrade(p), autorUid: p.usuarioId})),
      proximoCursor: pagina.proximoCursor,
      possoPublicar: ehMembroDe(c.eu, c.clube.id),
    });
  } catch (error) {
    responderErro(res, error);
  }
});

/* ---------------------------------------------------------------------------
 * Edição pelo líder (MC8)
 * ------------------------------------------------------------------------ */

motoclubesRouter.patch("/:slug", async (req: Request, res: Response) => {
  try {
    const c = await carregarComoLider(req, res);
    if (!c) return;
    const r = validarEdicao(corpo(req), false, new Date());
    if (!r.ok) {
      responderFalha(res, r);
      return;
    }
    const b = corpo(req);
    if (b.chatAberto !== undefined && typeof b.chatAberto !== "boolean") {
      res.status(400).json({erro: "chatAberto inválido"});
      return;
    }
    if (b.tipo !== undefined && !tipoValido(b.tipo)) {
      res.status(400).json({erro: "tipo inválido"});
      return;
    }
    if (b.tipo === "motoclube" && c.clube.tipo === "grupo" &&
      !temPermissao(c.eu, "criarMotoclube")) {
      res.status(403).json({erro: "Você não tem permissão para criar um motoclube"});
      return;
    }
    if (tipoValido(b.tipo) && b.tipo !== c.clube.tipo) {
      const t = await motoclubeRepository.trocarTipo(c.clube.id, b.tipo);
      if (!t.ok) {
        if (t.motivo === "impedidos") {
          res.status(409).json({
            erro: "Não dá para virar Motoclube: já estão em outro motoclube — " +
              t.impedidos.map((i) => i.nome || i.uid).join(", "),
            impedidos: t.impedidos,
          });
          return;
        }
        res.status(404).json({erro: ERRO_CLUBE_AUSENTE});
        return;
      }
      if (b.tipo === "motoclube") {
        await motoclubeRepository.cancelarSolicitacoesDoClube(
          c.clube.id, "recusada", new Date().toISOString());
      }
      log.info("Motoclube", "Tipo do clube trocado", {clubeId: c.clube.id, tipo: b.tipo});
    }
    const mudouChat = typeof b.chatAberto === "boolean" && b.chatAberto !== c.clube.chatAberto;
    const patch = {...r.patch, ...(mudouChat ? {chatAberto: b.chatAberto as boolean} : {})};
    const atualizado = await motoclubeRepository.atualizar(c.clube.id, patch);
    if (!atualizado || atualizado === "slug") {
      res.status(409).json({erro: "o clube mudou; atualize a tela"});
      return;
    }
    if (mudouChat) {
      const evento = b.chatAberto ? "chat_aberto" : "chat_fechado";
      await registrarSistemaClube(c.clube.id, evento, textoSistema(evento, ""));
    }
    log.info("Motoclube", "Clube editado pelo líder", {uid: c.uid, clubeId: c.clube.id});
    res.json({ok: true, slug: atualizado.slug});
  } catch (error) {
    responderErro(res, error);
  }
});

/* ---------------------------------------------------------------------------
 * Convites (MC7)
 * ------------------------------------------------------------------------ */

const pessoaMin = (u: Usuario | undefined, uid: string) => ({
  uid,
  nome: u?.nome ?? "",
  apelido: apelidoExibicao(u),
  fotoUrl: u?.fotoUrl ?? "",
});

motoclubesRouter.post("/:slug/convites", async (req: Request, res: Response) => {
  try {
    const c = await carregarComoDiretoria(req, res);
    if (!c) return;
    const alvoUid = typeof corpo(req).usuarioId === "string" ?
      (corpo(req).usuarioId as string).trim() : "";
    const valido = alvoUid && !alvoUid.includes("/");
    const [alvo, bloqueados, convites] = await Promise.all([
      valido ? usuarioRepository.buscarPorId(alvoUid) : Promise.resolve(null),
      bloqueioRepository.setDoPar(c.uid),
      motoclubeRepository.listarConvitesDoClube(c.clube.id, "pendente"),
    ]);
    const agora = new Date();
    const validacao = validarConvite({
      clube: c.clube,
      liderUid: c.uid,
      convidadoUid: alvoUid,
      convidadoExiste: Boolean(alvo),
      papelConvidante: c.meuPapel,
      clubeDoConvidado: c.clube.tipo === "motoclube" ?
        alvo?.motoclube?.nome ?? null :
        ((alvo?.grupos ?? []).some((g) => g.id === c.clube.id) ? c.clube.nome : null),
      bloqueado: estaNoParBloqueado(bloqueados, alvoUid),
      convitesDoClubeParaEle: convites.filter((x) => x.convidadoId === alvoUid),
      agora,
    });
    if (!validacao.ok) {
      responderFalha(res, validacao);
      return;
    }
    const convite = await motoclubeRepository.criarConvite({
      motoclubeId: c.clube.id,
      convidadoId: alvoUid,
      convidadoPor: c.uid,
      expiraEm: expiraEmDe(agora),
    });
    await avisarMotoclube(alvoUid, "convite", c.clube, {uid: c.uid, nome: nomeAtor(c.eu)});
    log.info("Motoclube", "Convite criado", {clubeId: c.clube.id, alvoUid, conviteId: convite.id});
    const item: ConvitePendenteLider = {
      id: convite.id,
      expiraEm: convite.expiraEm,
      createdAt: convite.createdAt,
      convidado: pessoaMin(alvo ?? undefined, alvoUid),
    };
    res.status(201).json(item);
  } catch (error) {
    responderErro(res, error);
  }
});

motoclubesRouter.get("/:slug/convites", async (req: Request, res: Response) => {
  try {
    const c = await carregarComoDiretoria(req, res);
    if (!c) return;
    const agora = new Date();
    const pendentes = (await motoclubeRepository.listarConvitesDoClube(c.clube.id, "pendente"))
      .filter((x) => statusEfetivo(x, agora) === "pendente");
    const usuarios = await usuarioRepository.buscarPorIds(pendentes.map((x) => x.convidadoId));
    const porUid = new Map(usuarios.map((u) => [u.uid, u]));
    const itens: ConvitePendenteLider[] = pendentes.map((x) => ({
      id: x.id,
      expiraEm: x.expiraEm,
      createdAt: x.createdAt,
      convidado: pessoaMin(porUid.get(x.convidadoId), x.convidadoId),
    }));
    res.json({itens});
  } catch (error) {
    responderErro(res, error);
  }
});

motoclubesRouter.delete("/:slug/convites/:id", async (req: Request, res: Response) => {
  try {
    const c = await carregarComoDiretoria(req, res);
    if (!c) return;
    const convite = await motoclubeRepository.buscarConvite(lerParam(req, "id"));
    if (!convite || convite.motoclubeId !== c.clube.id) {
      res.status(404).json({erro: ERRO_CONVITE_AUSENTE});
      return;
    }
    const t = transicaoConvite(convite, c.uid, "cancelar", new Date(), c.uid);
    if (!t.ok) {
      responderFalha(res, t);
      return;
    }
    await motoclubeRepository.responderConvite(convite.id, "cancelado", new Date().toISOString());
    res.status(204).send();
  } catch (error) {
    responderErro(res, error);
  }
});

motoclubesRouter.get("/:slug/convidaveis", async (req: Request, res: Response) => {
  try {
    const c = await carregarComoDiretoria(req, res);
    if (!c) return;
    const termo = termoBusca(lerQuery(req, "busca"));
    let candidatos: {uid: string}[];
    let seguidos = new Set<string>();
    const bloqueados = await bloqueioRepository.setDoPar(c.uid);
    if (termo) {
      const pessoas = omitirBloqueados(
        (await usuarioRepository.buscarPorPrefixo(termo)).filter((p) => p.uid !== c.uid),
        bloqueados,
        (p) => p.uid,
      );
      const vinculos = await seguirRepository.vinculosCom(c.uid, pessoas.map((p) => p.uid));
      seguidos = new Set(
        [...vinculos.entries()].filter(([, v]) => v.seguidoPorMim).map(([uid]) => uid),
      );
      candidatos = ordenarBuscaComSeguidos(termo, pessoas, seguidos).slice(0, 20);
    } else {
      // Sem busca: quem o líder segue, primeiro.
      const pagina = await seguirRepository.listarSeguindo(c.uid, null);
      const ids = pagina.ok ? pagina.vinculos.map((v) => v.seguidoId) : [];
      seguidos = new Set(ids);
      candidatos = omitirBloqueados(ids.map((uid) => ({uid})), bloqueados, (p) => p.uid)
        .slice(0, 20);
    }
    const [usuarios, pendentes] = await Promise.all([
      usuarioRepository.buscarPorIds(candidatos.map((p) => p.uid)),
      motoclubeRepository.listarConvitesDoClube(c.clube.id, "pendente"),
    ]);
    const agora = new Date();
    const convidados = new Set(
      pendentes.filter((x) => statusEfetivo(x, agora) === "pendente").map((x) => x.convidadoId),
    );
    const porUid = new Map(usuarios.map((u) => [u.uid, u]));
    const itens = candidatos
      .filter((p) => porUid.has(p.uid))
      .map((p) => {
        const u = porUid.get(p.uid) as Usuario;
        return {
          ...pessoaMin(u, p.uid),
          moto: u.moto,
          tipoConta: tipoContaDe(u.tipoConta),
          seguidoPorMim: seguidos.has(p.uid),
          membroDe: u.motoclube ? {sigla: u.motoclube.sigla, slug: u.motoclube.slug} : null,
          convidado: convidados.has(p.uid),
        };
      });
    res.json({itens});
  } catch (error) {
    responderErro(res, error);
  }
});

/* ---------------------------------------------------------------------------
 * Membros e liderança (MC8)
 * ------------------------------------------------------------------------ */

motoclubesRouter.patch("/:slug/membros/:uid", async (req: Request, res: Response) => {
  try {
    const c = await carregarComoLider(req, res);
    if (!c) return;
    const b = corpo(req);
    const alvoUid = lerParam(req, "uid");
    if (b.papel !== undefined) {
      if (b.papel !== "admin" && b.papel !== "membro") {
        res.status(400).json({erro: "papel inválido"});
        return;
      }
      if (alvoUid === c.uid) {
        res.status(400).json({erro: "O líder não pode mudar o próprio papel"});
        return;
      }
      if (!(await motoclubeRepository.definirPapel(c.clube.id, alvoUid, b.papel))) {
        res.status(404).json({erro: "Membro não encontrado"});
        return;
      }
      if (b.cargo === undefined) {
        res.json({papel: b.papel});
        return;
      }
    }
    const cargo = validarCargo(b.cargo);
    if (ehFalha(cargo)) {
      responderFalha(res, cargo);
      return;
    }
    const ok = await motoclubeRepository.atualizarCargo(c.clube.id, alvoUid, cargo);
    if (!ok) {
      res.status(404).json({erro: "Membro não encontrado"});
      return;
    }
    res.json({cargo});
  } catch (error) {
    responderErro(res, error);
  }
});

motoclubesRouter.delete("/:slug/membros/:uid", async (req: Request, res: Response) => {
  try {
    const c = await carregarClube(req, res);
    if (!c) return;
    const alvoUid = lerParam(req, "uid");
    const [alvo, eu] = await Promise.all([
      motoclubeRepository.membro(c.clube.id, alvoUid),
      motoclubeRepository.membro(c.clube.id, c.uid),
    ]);
    const decisao = decidirSaida(
      {uid: c.uid, papel: eu?.status === "ativo" ? eu.papel : null},
      alvo && alvo.status === "ativo" ? {uid: alvo.usuarioId, papel: alvo.papel} : null,
      c.clube.totalMembros,
    );
    if (!decisao.ok) {
      responderFalha(res, decisao);
      return;
    }
    const agora = new Date().toISOString();
    if (decisao.tipo === "arquivar") {
      await motoclubeRepository.arquivar(c.clube.id, agora);
      await aposSaida(c.clube.id, c.uid);
      // SPEC 093 AB4: sem clube ativo os eventos ficariam órfãos; os futuros são cancelados.
      try {
        await cancelarEventosFuturosDoClube(c.clube.id);
      } catch (error) {
        log.warn("Motoclube", "Cancelar eventos do clube arquivado falhou", {
          clubeId: c.clube.id,
          ...erroDe(error),
        });
      }
      if (c.clube.tipo === "motoclube") {
        await sincronizarLiderOrganizador(null, c.clube.liderId, c.clube.nome);
      }
      log.info("Motoclube", "Último membro saiu; clube arquivado", {clubeId: c.clube.id});
      res.json({arquivado: true});
      return;
    }
    const r = await motoclubeRepository.encerrarMembro(
      c.clube.id,
      alvoUid,
      decisao.tipo === "sair" ? "saiu" : "removido",
      agora,
    );
    if (!r.ok) {
      res.status(404).json({erro: "Membro não encontrado"});
      return;
    }
    await aposSaida(c.clube.id, alvoUid);
    if (alvoUid === c.clube.liderId && c.clube.tipo === "motoclube") {
      await sincronizarLiderOrganizador(null, alvoUid, c.clube.nome);
    }
    log.info("Motoclube", decisao.tipo === "sair" ? "Membro saiu" : "Membro removido", {
      clubeId: c.clube.id,
      alvoUid,
      por: c.uid,
    });
    res.json({arquivado: false});
  } catch (error) {
    responderErro(res, error);
  }
});

motoclubesRouter.post("/:slug/lideranca", async (req: Request, res: Response) => {
  try {
    const c = await carregarClube(req, res);
    if (!c) return;
    const paraUid = typeof corpo(req).usuarioId === "string" ?
      (corpo(req).usuarioId as string).trim() : "";
    const [eu, alvo] = await Promise.all([
      motoclubeRepository.membro(c.clube.id, c.uid),
      paraUid ? motoclubeRepository.membro(c.clube.id, paraUid) : Promise.resolve(null),
    ]);
    const v = validarTransferencia(
      {uid: c.uid, papel: eu?.status === "ativo" && c.clube.liderId === c.uid ? eu.papel : null},
      alvo && alvo.status === "ativo" ? {uid: alvo.usuarioId, papel: alvo.papel} : null,
    );
    if (!v.ok) {
      responderFalha(res, v);
      return;
    }
    const ok = await motoclubeRepository.transferirLideranca(c.clube.id, c.uid, paraUid);
    if (!ok) {
      res.status(409).json({erro: "o clube mudou; atualize a tela"});
      return;
    }
    if (c.clube.tipo === "motoclube") {
      await sincronizarLiderOrganizador(paraUid, c.uid, c.clube.nome);
    }
    await avisarMotoclube(paraUid, "lideranca", c.clube, {uid: c.uid, nome: nomeAtor(c.eu)});
    log.info("Motoclube", "Liderança transferida", {clubeId: c.clube.id, de: c.uid, para: paraUid});
    res.json({liderId: paraUid});
  } catch (error) {
    responderErro(res, error);
  }
});

/* ---------------------------------------------------------------------------
 * Solicitações de entrada no Grupo (SPEC 086)
 * ------------------------------------------------------------------------ */

motoclubesRouter.post("/:slug/solicitacoes", async (req: Request, res: Response) => {
  try {
    const c = await carregarComPapel(req, res);
    if (!c) return;
    if (c.clube.tipo !== "grupo") {
      res.status(409).json({erro: ERRO_SO_GRUPO});
      return;
    }
    if (c.meuPapel) {
      res.status(409).json({erro: ERRO_JA_MEMBRO_CLUBE});
      return;
    }
    const mensagem = validarMensagemSolicitacao(corpo(req).mensagem);
    if (ehFalha(mensagem)) {
      responderFalha(res, mensagem);
      return;
    }
    const agora = new Date();
    const r = await solicitacaoClubeRepository.criar(
      c.clube.id,
      c.uid,
      mensagem,
      agora,
      (anterior) => liberaSolicitacaoEm(anterior, agora),
    );
    if (!r.ok) {
      res.status(409).json({
        erro: r.motivo === "pendente" ?
          ERRO_SOLICITACAO_PENDENTE :
          "Você poderá solicitar de novo mais tarde",
        ...(r.podeSolicitarEm ? {podeSolicitarEm: r.podeSolicitarEm} : {}),
      });
      return;
    }
    const diretoria = (await motoclubeRepository.listarMembrosAtivos(c.clube.id))
      .filter((m) => podeGerirMembros(m.papel))
      .map((m) => m.usuarioId);
    await notificarSolicitacaoClube(diretoria, {
      tipo: "clube_solicitacao",
      nomeClube: c.clube.nome,
      corpo: `${nomeAtor(c.eu)} quer entrar no grupo`,
      url: `/motoclubes/${c.clube.slug}/solicitacoes`,
      clubeId: c.clube.id,
      atorUid: c.uid,
    });
    log.info("Motoclube", "Solicitação criada", {clubeId: c.clube.id, uid: c.uid});
    res.status(201).json({status: "pendente", expiraEm: r.solicitacao.expiraEm});
  } catch (error) {
    responderErro(res, error);
  }
});

motoclubesRouter.get("/:slug/solicitacoes", async (req: Request, res: Response) => {
  try {
    const c = await carregarComoDiretoria(req, res);
    if (!c) return;
    const pendentes = await solicitacaoClubeRepository.listarPendentes(c.clube.id, new Date());
    const usuarios = await usuarioRepository.buscarPorIds(pendentes.map((p) => p.usuarioId));
    const porUid = new Map(usuarios.map((u) => [u.uid, u]));
    const itens = pendentes
      .filter((p) => porUid.has(p.usuarioId))
      .map((p) => {
        const u = porUid.get(p.usuarioId) as Usuario;
        return {
          ...pessoaMin(u, p.usuarioId),
          moto: u.moto,
          tipoConta: tipoContaDe(u.tipoConta),
          mensagem: p.mensagem,
          criadaEm: p.criadaEm,
          expiraEm: p.expiraEm,
        };
      });
    res.json({itens});
  } catch (error) {
    responderErro(res, error);
  }
});

motoclubesRouter.patch("/:slug/solicitacoes/:uid", async (req: Request, res: Response) => {
  try {
    const c = await carregarComoDiretoria(req, res);
    if (!c) return;
    const acao = corpo(req).acao;
    if (acao !== "aprovar" && acao !== "recusar") {
      res.status(400).json({erro: "acao inválida"});
      return;
    }
    const alvoUid = lerParam(req, "uid");
    const solicitacao = await solicitacaoClubeRepository.buscar(c.clube.id, alvoUid);
    if (!solicitacao) {
      res.status(404).json({erro: ERRO_SOLICITACAO_AUSENTE});
      return;
    }
    const agora = new Date();
    if (statusSolicitacaoEfetivo(solicitacao, agora) !== "pendente") {
      res.status(409).json({erro: ERRO_SOLICITACAO_DECIDIDA});
      return;
    }
    if (acao === "recusar") {
      const ok = await solicitacaoClubeRepository.responder(
        c.clube.id, alvoUid, "recusada", c.uid, agora);
      if (!ok) {
        res.status(409).json({erro: ERRO_SOLICITACAO_DECIDIDA});
        return;
      }
      res.json({status: "recusada"});
      return;
    }
    const r = await motoclubeRepository.aprovarSolicitacao(c.clube.id, alvoUid, c.uid, agora);
    if (!r.ok) {
      const mapa = {
        ausente: [404, ERRO_SOLICITACAO_AUSENTE],
        status: [409, ERRO_SOLICITACAO_DECIDIDA],
        expirada: [409, "Essa solicitação expirou"],
        ja_membro: [409, ERRO_JA_MEMBRO_CLUBE],
        clube_inativo: [404, ERRO_CLUBE_AUSENTE],
      } as const;
      const [status, erro] = mapa[r.motivo];
      res.status(status).json({erro});
      return;
    }
    await registrarEntrada(alvoUid, c.clube.id);
    await aposEntrada(c.clube.id, alvoUid);
    await notificarSolicitacaoClube([alvoUid], {
      tipo: "clube_solicitacao_aprovada",
      nomeClube: c.clube.nome,
      corpo: "Sua entrada no grupo foi aprovada",
      url: `/motoclubes/${c.clube.slug}`,
      clubeId: c.clube.id,
      atorUid: c.uid,
    });
    log.info("Motoclube", "Solicitação aprovada", {clubeId: c.clube.id, alvoUid, por: c.uid});
    res.json({status: "aprovada"});
  } catch (error) {
    responderErro(res, error);
  }
});

meuMotoclubeRouter.delete("/solicitacoes/:clubeId", async (req: Request, res: Response) => {
  try {
    const uid = req.usuario?.uid as string;
    const ok = await solicitacaoClubeRepository.responder(
      lerParam(req, "clubeId"), uid, "cancelada", uid, new Date());
    if (!ok) {
      res.status(404).json({erro: ERRO_SOLICITACAO_AUSENTE});
      return;
    }
    res.status(204).send();
  } catch (error) {
    responderErro(res, error);
  }
});

/* ---------------------------------------------------------------------------
 * Meus convites (MC7)
 * ------------------------------------------------------------------------ */

meuMotoclubeRouter.get("/convites", async (req: Request, res: Response) => {
  try {
    const uid = req.usuario?.uid as string;
    const agora = new Date();
    const pendentes = (await motoclubeRepository.listarConvitesDoUsuario(uid, "pendente"))
      .filter((x) => statusEfetivo(x, agora) === "pendente");
    const [clubes, lideres] = await Promise.all([
      motoclubeRepository.buscarPorIds(pendentes.map((x) => x.motoclubeId)),
      usuarioRepository.buscarPorIds(pendentes.map((x) => x.convidadoPor)),
    ]);
    const clubePorId = new Map(clubes.map((cl) => [cl.id, cl]));
    const liderPorUid = new Map(lideres.map((u) => [u.uid, u]));
    const itens: ConviteMotoclubeItem[] = pendentes
      .filter((x) => clubePorId.get(x.motoclubeId)?.status === "ativo")
      .map((x) => ({
        id: x.id,
        status: "pendente",
        expiraEm: x.expiraEm,
        createdAt: x.createdAt,
        motoclube: paraCard(clubePorId.get(x.motoclubeId) as Motoclube, null),
        convidadoPor: liderPorUid.has(x.convidadoPor) ?
          pessoaMin(liderPorUid.get(x.convidadoPor), x.convidadoPor) : null,
      }));
    res.json({itens});
  } catch (error) {
    responderErro(res, error);
  }
});

meuMotoclubeRouter.patch("/convites/:id", async (req: Request, res: Response) => {
  try {
    const uid = req.usuario?.uid as string;
    const convite = await motoclubeRepository.buscarConvite(lerParam(req, "id"));
    if (!convite || convite.convidadoId !== uid) {
      res.status(404).json({erro: ERRO_CONVITE_AUSENTE});
      return;
    }
    const agora = new Date();
    const t = transicaoConvite(convite, uid, corpo(req).acao, agora, null);
    if (!t.ok) {
      responderFalha(res, t);
      return;
    }
    if (t.status === "recusado") {
      const ok = await motoclubeRepository.responderConvite(
        convite.id,
        "recusado",
        agora.toISOString(),
      );
      if (!ok) {
        res.status(409).json({erro: ERRO_CONVITE_DECIDIDO});
        return;
      }
      res.json({status: "recusado"});
      return;
    }
    const aceite = await motoclubeRepository.aceitarConvite(convite.id, agora);
    if (!aceite.ok) {
      const mapa = {
        ausente: [404, ERRO_CONVITE_AUSENTE],
        status: [409, ERRO_CONVITE_DECIDIDO],
        expirado: [409, ERRO_CONVITE_EXPIRADO],
        ja_tem_clube: [409, ERRO_JA_TEM_CLUBE],
        clube_inativo: [404, ERRO_CLUBE_AUSENTE],
      } as const;
      const [status, erro] = mapa[aceite.motivo];
      res.status(status).json({erro});
      return;
    }
    const eu = await usuarioRepository.buscarPorId(uid);
    await registrarEntrada(uid, aceite.clube.id);
    await aposEntrada(aceite.clube.id, uid);
    if (aceite.clube.liderId) {
      await avisarMotoclube(aceite.clube.liderId, "aceito", aceite.clube, {
        uid,
        nome: nomeAtor(eu),
      });
    }
    log.info("Motoclube", "Convite aceito", {
      uid,
      clubeId: aceite.clube.id,
      cancelados: aceite.cancelados.length,
    });
    res.json({status: "aceito", slug: aceite.clube.slug});
  } catch (error) {
    responderErro(res, error);
  }
});

/** `GET /motoclube` — meu clube atual (ou null). */
meuMotoclubeRouter.get("/", async (req: Request, res: Response) => {
  try {
    const uid = req.usuario?.uid as string;
    const eu = await usuarioRepository.buscarPorId(uid);
    res.json({motoclube: eu?.motoclube ?? null, grupos: eu?.grupos ?? []});
  } catch (error) {
    responderErro(res, error);
  }
});
