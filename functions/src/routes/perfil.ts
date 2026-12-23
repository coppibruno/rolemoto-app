import {carregarConfigMarketplace} from "../lib/marketplace/config";
import {marketplaceLiberadoPara} from "../lib/marketplace/regras";
import {encerrarMotoclubeDoUsuario} from "../lib/motoclube-servico";
import {Router, Request, Response} from "express";
import {adminAuth} from "../lib/firebase-admin";
import {erroDe, log} from "../lib/log";
import {autenticar} from "../middleware/auth";
import {responderErro} from "../middleware/errors";
import {rateLimitAutenticado} from "../middleware/rate-limit";
import {camposBusca, camposBuscaIguais} from "../lib/busca-piloto";
import {hidratarSelosSeVazio} from "../lib/checkin-local";
import {conquistasDoPerfil, semFalhar} from "../lib/conquistas";
import {bandeirasPublicas} from "../lib/desbravado-servico";
import {soltarLocaisDoUsuario} from "../lib/dono-local";
import {apagarPostsDoUsuario} from "../lib/post-foto-publico";
import {apagarStoriesDoUsuario} from "../lib/story-local";
import {apagarAvataresDoUsuario, apagarAvatarTrocado} from "../lib/versoes-foto";
import {rolesFixadosDe} from "../lib/roles-fixados";
import {codigoAfiliado} from "../lib/afiliado";
import {ERRO_JA_ORGANIZADOR, validarPedidoOrganizador} from "../lib/organizador";
import {registrarPedidoOrganizador} from "../lib/organizador-servico";
import {apelidoExibicao} from "../lib/apelido";
import {
  ehTipoConta,
  papelEncerradoNaTroca,
  tipoContaDe,
} from "../lib/vinculo-mochilinha";
import {
  encerrarVinculosDoUsuario,
  vinculosPublicosDe,
} from "../lib/vinculo-mochilinha-publico";
import {
  afiliadoRepository,
  atividadeRepository,
  bloqueioRepository,
  comentarioCurtidaRepository,
  conquistaRepository,
  conversaRepository,
  conviteEventoRepository,
  denunciaRepository,
  relampagoRepository,
  marketplaceRepository,
  dispositivoRepository,
  localRepository,
  notificacaoInboxRepository,
  postFotoRepository,
  presencaComboioRepository,
  seguirRepository,
  sugestaoRepository,
  usuarioRepository,
} from "../repositories";
import {historicoRouter} from "./historico";
import type {
  PerfilCliente,
  Pilotagem,
  TipoConta,
  TipoMoto,
  Usuario,
  UsuarioEdicao,
  UsuarioPrimeiroAcesso,
} from "../types/usuario";

const sincronizarCamposBusca = async (perfil: Usuario): Promise<void> => {
  const proximo = camposBusca(perfil.nome, perfil.apelido);
  const atual = await usuarioRepository.lerCamposBusca(perfil.uid);
  if (!atual || camposBuscaIguais(atual, proximo)) {
    return;
  }
  await usuarioRepository.gravarCamposBusca(perfil.uid, proximo);
};

const locaisComoDono = async (uid: string): Promise<PerfilCliente["locaisComoDono"]> => {
  try {
    return await localRepository.listarPorDono(uid);
  } catch (error) {
    log.warn("Perfil", "Locais como dono indisponíveis", {uid, ...erroDe(error)});
    return [];
  }
};

const totalFotosDe = async (uid: string): Promise<number> => {
  try {
    return await postFotoRepository.contarPorUsuario(uid);
  } catch (error) {
    log.warn("Perfil", "Contagem de fotos indisponível", {uid, ...erroDe(error)});
    return 0;
  }
};

/** SPEC 095 PF7: nenhuma consulta depende da outra, então vão todas ao mesmo tempo. */
const paraPerfilCliente = async (usuario: Usuario): Promise<PerfilCliente> => {
  const {uid} = usuario;
  const [
    selos,
    conquistas,
    bandeiras,
    locais,
    rolesFixados,
    totalFotos,
    vinculos,
    configMarketplace,
  ] = await Promise.all([
    hidratarSelosSeVazio(uid, usuario.selos),
    semFalhar("Perfil", uid, () => conquistasDoPerfil(uid)),
    bandeirasPublicas(uid),
    locaisComoDono(uid),
    rolesFixadosDe(uid),
    totalFotosDe(uid),
    vinculosPublicosDe([uid]),
    carregarConfigMarketplace(),
  ]);
  return {
    ...usuario,
    selos,
    conquistas,
    bandeiras,
    locaisComoDono: locais,
    rolesFixados,
    totalFotos,
    tipoConta: tipoContaDe(usuario.tipoConta),
    vinculos: vinculos.get(uid) ?? [],
    motoclube: usuario.motoclube ?? null,
    grupos: usuario.grupos ?? [],
    mapaLiberado: true,
    marketplaceLiberado: marketplaceLiberadoPara(usuario, configMarketplace),
  };
};

/** Código desconhecido ou falha aqui não impedem o perfil. */
const vincularAfiliado = async (uid: string, bruto: unknown): Promise<void> => {
  const codigo = codigoAfiliado(bruto);
  if (!codigo) {
    return;
  }
  try {
    const vinculou = await afiliadoRepository.vincularConta(uid, codigo);
    log.info("Perfil", vinculou ? "Conta de afiliado" : "Código de afiliado ignorado", {
      uid,
      codigo,
    });
  } catch (error) {
    log.warn("Perfil", "Falha ao vincular afiliado", {uid, codigo, ...erroDe(error)});
  }
};

const PILOTAGENS_VALIDAS: Pilotagem[] = ["agressiva", "moderada", "tranquila"];
const TIPOS_MOTO_VALIDOS: TipoMoto[] = ["trail", "speed", "custom", "naked"];
const ERRO_CAMPOS_OBRIGATORIOS = "nome, moto e pilotagem são obrigatórios";

type ResultadoEdicao =
  | {ok: true; dados: UsuarioEdicao}
  | {ok: false; erro: string};

type ResultadoPrimeiroAcesso =
  | {ok: true; dados: UsuarioPrimeiroAcesso}
  | {ok: false; erro: string};

type Validado<T> = {ok: true; valor: T} | {ok: false; erro: string};

const validarTipoMoto = (bruto: Record<string, unknown>): Validado<TipoMoto | null> => {
  if (bruto.tipoMoto === undefined || bruto.tipoMoto === null || bruto.tipoMoto === "") {
    return {ok: true, valor: null};
  }
  if (
    typeof bruto.tipoMoto !== "string" ||
    !TIPOS_MOTO_VALIDOS.includes(bruto.tipoMoto as TipoMoto)
  ) {
    return {ok: false, erro: "tipoMoto inválido"};
  }
  return {ok: true, valor: bruto.tipoMoto as TipoMoto};
};

const validarApelido = (bruto: Record<string, unknown>): Validado<string> => {
  if (bruto.apelido === undefined || bruto.apelido === null) {
    return {ok: true, valor: ""};
  }
  if (typeof bruto.apelido !== "string") {
    return {ok: false, erro: "apelido inválido"};
  }
  const apelido = bruto.apelido.trim().replace(/^@+/, "");
  if (apelido.length === 1) {
    return {ok: false, erro: "apelido deve ter ao menos 2 caracteres"};
  }
  return {ok: true, valor: apelido};
};

const validarGarupa = (bruto: Record<string, unknown>): Validado<boolean> => {
  if (bruto.garupaFrequente === undefined || bruto.garupaFrequente === null) {
    return {ok: true, valor: false};
  }
  if (typeof bruto.garupaFrequente !== "boolean") {
    return {ok: false, erro: "garupaFrequente inválido"};
  }
  return {ok: true, valor: bruto.garupaFrequente};
};

const validarCidade = (bruto: Record<string, unknown>): Validado<string> => {
  let cidadeBruta = "";
  if (bruto.cidade !== undefined && bruto.cidade !== null) {
    if (typeof bruto.cidade !== "string") {
      return {ok: false, erro: "cidade inválida"};
    }
    cidadeBruta = bruto.cidade.trim();
  }
  if (cidadeBruta.length > 0 && (cidadeBruta.length < 2 || cidadeBruta.length > 80)) {
    return {ok: false, erro: "cidade deve ter entre 2 e 80 caracteres"};
  }
  return {ok: true, valor: cidadeBruta};
};

/** SPEC 070 — ausente no body vale `padrao`. */
const validarTipoConta = (
  bruto: Record<string, unknown>,
  padrao: TipoConta,
): Validado<TipoConta> => {
  if (bruto.tipoConta === undefined || bruto.tipoConta === null) {
    return {ok: true, valor: padrao};
  }
  if (!ehTipoConta(bruto.tipoConta)) {
    return {ok: false, erro: "tipoConta inválido"};
  }
  return {ok: true, valor: bruto.tipoConta};
};

/** Mochilinha não informa pilotagem; sem valor, fica `tranquila`. */
const PILOTAGEM_MOCHILINHA: Pilotagem = "tranquila";

/**
 * Mochilinha não tem moto: moto, tipo e garupa ficam vazios e
 * pilotagem só é validada quando vier.
 */
const dadosMochilinha = (
  bruto: Record<string, unknown>,
): Validado<{pilotagem: Pilotagem}> => {
  const pilotagem = bruto.pilotagem;
  if (pilotagem === undefined || pilotagem === null || pilotagem === "") {
    return {ok: true, valor: {pilotagem: PILOTAGEM_MOCHILINHA}};
  }
  if (!PILOTAGENS_VALIDAS.includes(pilotagem as Pilotagem)) {
    return {ok: false, erro: "pilotagem inválida"};
  }
  return {ok: true, valor: {pilotagem: pilotagem as Pilotagem}};
};

const validarUsuarioEdicao = (
  body: unknown,
  tipoAtual: TipoConta,
): ResultadoEdicao => {
  if (!body || typeof body !== "object") {
    return {ok: false, erro: ERRO_CAMPOS_OBRIGATORIOS};
  }

  const bruto = body as Record<string, unknown>;
  const nome = typeof bruto.nome === "string" ? bruto.nome.trim() : "";
  const fotoUrl = typeof bruto.fotoUrl === "string" ? bruto.fotoUrl.trim() : "";
  const moto = typeof bruto.moto === "string" ? bruto.moto.trim() : "";
  const pilotagem = bruto.pilotagem;

  if (nome.length < 2) {
    return {ok: false, erro: ERRO_CAMPOS_OBRIGATORIOS};
  }

  const tipoConta = validarTipoConta(bruto, tipoAtual);
  if (!tipoConta.ok) {
    return {ok: false, erro: tipoConta.erro};
  }

  if (tipoConta.valor === "mochilinha") {
    const apelidoM = validarApelido(bruto);
    if (!apelidoM.ok) {
      return {ok: false, erro: apelidoM.erro};
    }
    const extra = dadosMochilinha(bruto);
    if (!extra.ok) {
      return {ok: false, erro: extra.erro};
    }
    const cidadeM = validarCidade(bruto);
    if (!cidadeM.ok) {
      return {ok: false, erro: cidadeM.erro};
    }
    return {
      ok: true,
      dados: {
        nome,
        apelido: apelidoM.valor,
        fotoUrl,
        pilotagem: extra.valor.pilotagem,
        moto: "",
        tipoMoto: null,
        garupaFrequente: false,
        cidade: cidadeM.valor,
        tipoConta: "mochilinha",
      },
    };
  }

  // SPEC 080 — organizador sem moto fica como a mochilinha; com moto, valida como piloto.
  if (tipoConta.valor === "organizador" && moto.length === 0) {
    const apelidoO = validarApelido(bruto);
    if (!apelidoO.ok) {
      return {ok: false, erro: apelidoO.erro};
    }
    const extraO = dadosMochilinha(bruto);
    if (!extraO.ok) {
      return {ok: false, erro: extraO.erro};
    }
    const cidadeO = validarCidade(bruto);
    if (!cidadeO.ok) {
      return {ok: false, erro: cidadeO.erro};
    }
    return {
      ok: true,
      dados: {
        nome,
        apelido: apelidoO.valor,
        fotoUrl,
        pilotagem: extraO.valor.pilotagem,
        moto: "",
        tipoMoto: null,
        garupaFrequente: false,
        cidade: cidadeO.valor,
        tipoConta: "organizador",
      },
    };
  }

  if (moto.length < 2) {
    return {ok: false, erro: "moto é obrigatório"};
  }

  const apelido = validarApelido(bruto);
  if (!apelido.ok) {
    return {ok: false, erro: apelido.erro};
  }

  const tipoMoto = validarTipoMoto(bruto);
  if (!tipoMoto.ok) {
    return {ok: false, erro: tipoMoto.erro};
  }

  const garupa = validarGarupa(bruto);
  if (!garupa.ok) {
    return {ok: false, erro: garupa.erro};
  }

  if (typeof pilotagem !== "string" || !pilotagem) {
    return {ok: false, erro: ERRO_CAMPOS_OBRIGATORIOS};
  }

  if (!PILOTAGENS_VALIDAS.includes(pilotagem as Pilotagem)) {
    return {ok: false, erro: "pilotagem inválida"};
  }

  const cidade = validarCidade(bruto);
  if (!cidade.ok) {
    return {ok: false, erro: cidade.erro};
  }

  return {
    ok: true,
    dados: {
      nome,
      apelido: apelido.valor,
      fotoUrl,
      pilotagem: pilotagem as Pilotagem,
      moto,
      tipoMoto: tipoMoto.valor,
      garupaFrequente: garupa.valor,
      cidade: cidade.valor,
      tipoConta: tipoConta.valor === "organizador" ? "organizador" : "piloto",
    },
  };
};

const validarUsuarioPrimeiroAcesso = (
  body: unknown,
): ResultadoPrimeiroAcesso => {
  if (!body || typeof body !== "object") {
    return {ok: false, erro: "nome é obrigatório"};
  }

  const bruto = body as Record<string, unknown>;
  const nome = typeof bruto.nome === "string" ? bruto.nome.trim() : "";
  const moto = typeof bruto.moto === "string" ? bruto.moto.trim() : "";
  const fotoUrl = typeof bruto.fotoUrl === "string" ? bruto.fotoUrl : "";
  const pilotagem = bruto.pilotagem;

  if (nome.length < 2) {
    return {ok: false, erro: "nome é obrigatório"};
  }
  const tipoConta = validarTipoConta(bruto, "piloto");
  if (!tipoConta.ok) {
    return {ok: false, erro: tipoConta.erro};
  }
  const apelido = validarApelido(bruto);
  if (!apelido.ok) {
    return {ok: false, erro: apelido.erro};
  }
  if (bruto.fotoUrl !== undefined && typeof bruto.fotoUrl !== "string") {
    return {ok: false, erro: "fotoUrl inválido"};
  }
  if (tipoConta.valor === "mochilinha" || tipoConta.valor === "organizador") {
    const extra = dadosMochilinha(bruto);
    if (!extra.ok) {
      return {ok: false, erro: extra.erro};
    }
    let pedidoOrganizador: UsuarioPrimeiroAcesso["pedidoOrganizador"] = null;
    if (tipoConta.valor === "organizador") {
      const pedido = validarPedidoOrganizador(bruto);
      if (!pedido.ok) {
        return {ok: false, erro: pedido.erro};
      }
      pedidoOrganizador = pedido.valor;
    }
    return {
      ok: true,
      dados: {
        nome,
        apelido: apelido.valor,
        moto: "",
        tipoMoto: null,
        fotoUrl,
        pilotagem: extra.valor.pilotagem,
        garupaFrequente: false,
        tipoConta: tipoConta.valor,
        pedidoOrganizador,
      },
    };
  }
  if (moto.length < 2) {
    return {ok: false, erro: "moto é obrigatório"};
  }
  const tipoMoto = validarTipoMoto(bruto);
  if (!tipoMoto.ok) {
    return {ok: false, erro: tipoMoto.erro};
  }
  const garupa = validarGarupa(bruto);
  if (!garupa.ok) {
    return {ok: false, erro: garupa.erro};
  }
  if (typeof pilotagem !== "string" || !pilotagem) {
    return {ok: false, erro: "pilotagem é obrigatória"};
  }
  if (!PILOTAGENS_VALIDAS.includes(pilotagem as Pilotagem)) {
    return {ok: false, erro: "pilotagem inválida"};
  }

  return {
    ok: true,
    dados: {
      nome,
      apelido: apelido.valor,
      moto,
      tipoMoto: tipoMoto.valor,
      fotoUrl,
      pilotagem: pilotagem as Pilotagem,
      garupaFrequente: garupa.valor,
      tipoConta: "piloto",
      pedidoOrganizador: null,
    },
  };
};

/**
 * REST de perfil do usuário autenticado (sempre o próprio uid).
 *
 * GET    /perfil
 * GET    /perfil/historico
 * POST   /perfil/historico/ocultar
 * POST   /perfil
 * POST   /perfil/organizador
 * PUT    /perfil
 * PATCH  /perfil/preferencias
 * DELETE /perfil
 */
export const perfilRouter = Router();

perfilRouter.use(autenticar);
perfilRouter.use(rateLimitAutenticado);
perfilRouter.use(historicoRouter);

perfilRouter.get("/", async (req: Request, res: Response) => {
  try {
    const uid = req.usuario?.uid;
    if (!uid) {
      res.status(401).json({erro: "Não autenticado"});
      return;
    }

    const perfil = await usuarioRepository.buscarPorId(uid);
    if (!perfil) {
      res.status(404).json({erro: "Perfil não encontrado"});
      return;
    }
    const [cliente] = await Promise.all([
      paraPerfilCliente(perfil),
      sincronizarCamposBusca(perfil),
    ]);
    res.json(cliente);
  } catch (error) {
    responderErro(res, error);
  }
});

/** SPEC 079 (sirene) — preferências do próprio usuário. */
perfilRouter.patch("/preferencias", async (req: Request, res: Response) => {
  try {
    const uid = req.usuario?.uid;
    if (!uid) {
      res.status(401).json({erro: "Não autenticado"});
      return;
    }
    const body = (req.body ?? {}) as {
      sosSirene?: unknown;
      marketplaceMensagens?: unknown;
      fotosEventos?: unknown;
      aparecerNosRankings?: unknown;
    };
    const temSirene = body.sosSirene !== undefined;
    const temMarketplace = body.marketplaceMensagens !== undefined;
    const temFotos = body.fotosEventos !== undefined;
    const temRankings = body.aparecerNosRankings !== undefined;
    if (
      (!temSirene && !temMarketplace && !temFotos && !temRankings) ||
      (temSirene && typeof body.sosSirene !== "boolean") ||
      (temMarketplace && typeof body.marketplaceMensagens !== "boolean") ||
      (temFotos && typeof body.fotosEventos !== "boolean") ||
      (temRankings && typeof body.aparecerNosRankings !== "boolean")
    ) {
      res.status(400).json({
        erro: "sosSirene/marketplaceMensagens/fotosEventos/aparecerNosRankings " +
          "devem ser booleanos",
      });
      return;
    }
    let atualizado = temSirene ?
      await usuarioRepository.definirSosSirene(uid, body.sosSirene as boolean) :
      null;
    if (temMarketplace) {
      // SPEC 084 — interruptor "Mensagens do marketplace".
      atualizado = await usuarioRepository.definirMarketplaceMensagens(
        uid,
        body.marketplaceMensagens as boolean,
      );
    }
    if (temFotos) {
      // SPEC 092 AM16 — interruptor "Fotos dos meus eventos".
      atualizado = await usuarioRepository.definirFotosEventos(uid, body.fotosEventos as boolean);
    }
    if (temRankings) {
      atualizado = await usuarioRepository.definirAparecerNosRankings(
        uid,
        body.aparecerNosRankings as boolean,
      );
    }
    if (!atualizado) {
      res.status(404).json({erro: "Perfil não encontrado"});
      return;
    }
    res.json({
      aparecerNosRankings: atualizado.aparecerNosRankings !== false,
      sosSirene: atualizado.sosSirene !== false,
      marketplaceMensagens: atualizado.marketplaceMensagens !== false,
      fotosEventos: atualizado.fotosEventos !== false,
    });
  } catch (error) {
    responderErro(res, error);
  }
});

perfilRouter.post("/", async (req: Request, res: Response) => {
  try {
    const uid = req.usuario?.uid;
    if (!uid) {
      res.status(401).json({erro: "Não autenticado"});
      return;
    }

    const existente = await usuarioRepository.buscarPorId(uid);
    if (existente) {
      res.status(409).json({erro: "Perfil já existe"});
      return;
    }

    const resultado = validarUsuarioPrimeiroAcesso(req.body);
    if (!resultado.ok) {
      res.status(400).json({erro: resultado.erro});
      return;
    }

    const criado = await usuarioRepository.criar(uid, {
      nome: resultado.dados.nome,
      apelido: resultado.dados.apelido,
      moto: resultado.dados.moto,
      tipoMoto: resultado.dados.tipoMoto,
      pilotagem: resultado.dados.pilotagem,
      fotoUrl: resultado.dados.fotoUrl,
      cidade: "",
      garupaFrequente: resultado.dados.garupaFrequente,
      tipoConta: resultado.dados.tipoConta,
      admin: false,
    }, camposBusca(resultado.dados.nome, resultado.dados.apelido));
    log.info("Perfil", "Perfil criado", {uid, apelido: criado.apelido});
    await vincularAfiliado(uid, (req.body as Record<string, unknown>)?.codigoAfiliado);
    const comPedido = resultado.dados.pedidoOrganizador ?
      await registrarPedidoOrganizador(criado, resultado.dados.pedidoOrganizador) :
      null;
    res.status(201).json(await paraPerfilCliente(comPedido ?? criado));
  } catch (error) {
    responderErro(res, error);
  }
});

perfilRouter.put("/", async (req: Request, res: Response) => {
  try {
    const uid = req.usuario?.uid;
    if (!uid) {
      res.status(401).json({erro: "Não autenticado"});
      return;
    }

    const atual = await usuarioRepository.buscarPorId(uid);
    if (!atual) {
      res.status(404).json({erro: "Perfil não encontrado"});
      return;
    }
    const tipoAtual = tipoContaDe(atual.tipoConta);

    const resultado = validarUsuarioEdicao(req.body, tipoAtual);
    if (!resultado.ok) {
      res.status(400).json({erro: resultado.erro});
      return;
    }

    const atualizado = await usuarioRepository.atualizar(
      uid,
      resultado.dados,
      camposBusca(resultado.dados.nome, resultado.dados.apelido),
    );
    if (!atualizado) {
      res.status(404).json({erro: "Perfil não encontrado"});
      return;
    }

    await apagarAvatarTrocado(uid, atual.fotoUrl, atualizado.fotoUrl);

    // SPEC 070 §2.3: trocar de tipo encerra os vínculos do papel antigo.
    const papelEncerrado = papelEncerradoNaTroca(
      tipoAtual,
      resultado.dados.tipoConta ?? tipoAtual,
    );
    if (papelEncerrado) {
      try {
        await encerrarVinculosDoUsuario(uid, apelidoExibicao(atualizado), papelEncerrado);
      } catch (error) {
        log.warn("Perfil", "Falha ao encerrar vínculos na troca de tipo", {
          uid,
          ...erroDe(error),
        });
      }
      log.info("Perfil", "Tipo de conta trocado", {
        uid,
        de: tipoAtual,
        para: resultado.dados.tipoConta,
      });
    }
    log.info("Perfil", "Perfil atualizado", {uid});
    res.json(await paraPerfilCliente(atualizado));
  } catch (error) {
    responderErro(res, error);
  }
});

/** SPEC 080 — conta existente pede para virar organizador (ou pede de novo). */
perfilRouter.post("/organizador", async (req: Request, res: Response) => {
  try {
    const uid = req.usuario?.uid;
    if (!uid) {
      res.status(401).json({erro: "Não autenticado"});
      return;
    }
    const atual = await usuarioRepository.buscarPorId(uid);
    if (!atual) {
      res.status(404).json({erro: "Perfil não encontrado"});
      return;
    }
    const pedido = validarPedidoOrganizador(req.body);
    if (!pedido.ok) {
      res.status(400).json({erro: pedido.erro});
      return;
    }
    const salvo = await registrarPedidoOrganizador(atual, pedido.valor);
    if (!salvo) {
      res.status(409).json({erro: ERRO_JA_ORGANIZADOR});
      return;
    }
    res.status(201).json(await paraPerfilCliente(salvo));
  } catch (error) {
    responderErro(res, error);
  }
});

perfilRouter.delete("/", async (req: Request, res: Response) => {
  try {
    const uid = req.usuario?.uid;
    if (!uid) {
      res.status(401).json({erro: "Não autenticado"});
      return;
    }

    // Auth primeiro: invalida a sessão; se falhar, mantém Firestore intacto.
    try {
      await adminAuth.deleteUser(uid);
    } catch (error) {
      const codigo = (error as {code?: string}).code;
      if (codigo !== "auth/user-not-found") {
        log.error("Perfil", "Falha ao remover Auth", {uid, ...erroDe(error)});
        res.status(500).json({erro: "Erro interno"});
        return;
      }
      log.warn("Perfil", "Auth já inexistente ao excluir conta", {uid});
    }

    // SPEC 070: encerra vínculos de mochilinha e avisa a outra parte.
    try {
      const perfil = await usuarioRepository.buscarPorId(uid);
      await encerrarVinculosDoUsuario(uid, apelidoExibicao(perfil));
    } catch (error) {
      log.warn("Perfil", "Falha ao encerrar vínculos de mochilinha", {
        uid,
        ...erroDe(error),
      });
    }

    // SPEC 078 (MC11): encerra o vínculo com o motoclube e os convites.
    try {
      await encerrarMotoclubeDoUsuario(uid);
    } catch (error) {
      log.warn("Perfil", "Falha ao encerrar vínculo de motoclube", {uid, ...erroDe(error)});
    }

    try {
      await dispositivoRepository.removerPorUid(uid);
    } catch (error) {
      log.warn("Perfil", "Falha ao remover dispositivos", {uid, ...erroDe(error)});
    }

    try {
      await apagarStoriesDoUsuario(uid);
    } catch (error) {
      log.warn("Perfil", "Falha ao remover stories", {uid, ...erroDe(error)});
    }

    try {
      await comentarioCurtidaRepository.limparPorUsuario(uid);
    } catch (error) {
      log.warn("Perfil", "Falha ao remover curtidas de comentário", {uid, ...erroDe(error)});
    }

    try {
      await apagarPostsDoUsuario(uid);
    } catch (error) {
      log.warn("Perfil", "Falha ao remover fotos do perfil", {uid, ...erroDe(error)});
    }

    try {
      await apagarAvataresDoUsuario(uid);
    } catch (error) {
      log.warn("Perfil", "Falha ao remover fotos de perfil", {uid, ...erroDe(error)});
    }

    try {
      await atividadeRepository.limparPorUsuario(uid);
    } catch (error) {
      log.warn("Perfil", "Falha ao remover atividades do Início", {uid, ...erroDe(error)});
    }

    try {
      await seguirRepository.limparPorUsuario(uid);
    } catch (error) {
      log.warn("Perfil", "Falha ao remover vínculos de seguir", {
        uid,
        ...erroDe(error),
      });
    }

    try {
      await bloqueioRepository.limparPorUsuario(uid);
    } catch (error) {
      log.warn("Perfil", "Falha ao remover bloqueios", {
        uid,
        ...erroDe(error),
      });
    }

    try {
      await marketplaceRepository.limparPorUsuario(uid);
    } catch (error) {
      log.warn("Perfil", "Falha ao remover anúncios do marketplace", {uid, ...erroDe(error)});
    }

    try {
      await relampagoRepository.limparPorUsuario(uid);
    } catch (error) {
      log.warn("Perfil", "Falha ao remover rolê relâmpago", {
        uid,
        ...erroDe(error),
      });
    }

    try {
      await denunciaRepository.limparPorUsuario(uid);
    } catch (error) {
      log.warn("Perfil", "Falha ao remover denúncias", {
        uid,
        ...erroDe(error),
      });
    }

    try {
      await sugestaoRepository.limparPorUsuario(uid);
    } catch (error) {
      log.warn("Perfil", "Falha ao remover dispensas de sugestão", {
        uid,
        ...erroDe(error),
      });
    }

    try {
      await conviteEventoRepository.limparPorUsuario(uid);
    } catch (error) {
      log.warn("Perfil", "Falha ao remover convites de evento", {
        uid,
        ...erroDe(error),
      });
    }

    try {
      await conversaRepository.limparPorUsuario(uid);
    } catch (error) {
      log.warn("Perfil", "Falha ao remover conversas", {
        uid,
        ...erroDe(error),
      });
    }

    try {
      await notificacaoInboxRepository.limparPorUsuario(uid);
    } catch (error) {
      log.warn("Perfil", "Falha ao remover notificações da inbox", {
        uid,
        ...erroDe(error),
      });
    }

    try {
      await conquistaRepository.limparPorUsuario(uid);
    } catch (error) {
      log.warn("Perfil", "Falha ao remover conquistas", {
        uid,
        ...erroDe(error),
      });
    }

    try {
      await presencaComboioRepository.apagarPorUsuario(uid);
    } catch (error) {
      log.warn("Perfil", "Falha ao remover presenças do comboio", {
        uid,
        ...erroDe(error),
      });
    }

    try {
      await soltarLocaisDoUsuario(uid);
    } catch (error) {
      log.warn("Perfil", "Falha ao soltar locais do dono", {
        uid,
        ...erroDe(error),
      });
    }

    try {
      await usuarioRepository.remover(uid);
    } catch (error) {
      log.warn("Perfil", "Falha ao remover perfil Firestore", {uid, ...erroDe(error)});
    }

    log.info("Perfil", "Conta removida", {uid});
    res.status(204).send();
  } catch (error) {
    responderErro(res, error);
  }
});
