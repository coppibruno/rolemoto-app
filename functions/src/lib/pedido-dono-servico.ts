import {apelidoExibicao} from "./apelido";
import {soltarDono, soltarEventosDoUsuario} from "./dono-local";
import {erroDe, log} from "./log";
import {notificarOrganizador} from "./notificacoes";
import {
  ERRO_ENDERECO_INVALIDO,
  ERRO_EVENTO_NAO_ADOTAVEL,
  ERRO_JA_TEM_DONO,
  ERRO_PEDIDO_PENDENTE,
  ERRO_PEDIDO_SEM_PERMISSAO,
  ERRO_TIPO_PEDIDO,
  ehTipoPedidoDono,
  eventoAceitaPedidoDono,
  permissaoDoPedido,
  validarDadosEndereco,
} from "./pedido-dono";
import {temPermissao} from "./organizador";
import {ehLocal, ehServico} from "./tipo-local";
import {
  eventoRepository,
  localRepository,
  pedidoDonoRepository,
  usuarioRepository,
} from "../repositories";
import type {PedidoDono, TipoPedidoDono} from "../types/pedido-dono";
import type {Usuario} from "../types/usuario";

/** Efeitos do pedido de dono (SPEC 091 AP6/AP7). */

export const URL_ADMIN_PEDIDOS_DONO = "/admin/organizadores";

type Falha = {ok: false; status: 400 | 403 | 404 | 409; erro: string};
export type ResultadoPedido = {ok: true; pedido: PedidoDono} | Falha;

const falha = (status: Falha["status"], erro: string): Falha => ({ok: false, status, erro});

const nomeDe = (u: Pick<Usuario, "nome" | "apelido">): string =>
  u.nome?.trim() || (u.apelido ? `@${u.apelido}` : "Alguém");

/** Nome do item para a fila e os avisos. `null` = item não existe ou é do tipo errado. */
export const nomeDoItem = async (
  tipo: TipoPedidoDono,
  itemId: string,
): Promise<string | null> => {
  if (tipo === "evento") {
    return (await eventoRepository.buscarPorId(itemId))?.titulo ?? null;
  }
  const local = await localRepository.buscarPorId(itemId);
  if (!local) return null;
  if (tipo === "servico" && !ehServico(local)) return null;
  if (tipo === "local" && !ehLocal(local)) return null;
  return local.nome;
};

const avisarAdmins = async (pedinte: Usuario, tipo: TipoPedidoDono, nome: string) => {
  try {
    const admins = (await usuarioRepository.listarAdmins()).filter((uid) => uid !== pedinte.uid);
    const oque = tipo === "endereco" ?
      `mudar o endereço de ${nome}` :
      tipo === "evento" ? `ser o dono do evento ${nome}` : `ser o dono de ${nome}`;
    await notificarOrganizador(admins, {
      title: "Novo pedido de dono",
      body: `${nomeDe(pedinte)} quer ${oque}.`,
      url: URL_ADMIN_PEDIDOS_DONO,
      atorUid: pedinte.uid,
    });
  } catch (error) {
    log.warn("PedidoDono", "Falha ao avisar admins", {uid: pedinte.uid, ...erroDe(error)});
  }
};

/** `POST /pedidos-dono`. Valida item, permissão (Q6) e dono único (Q5). */
export const criarPedidoDono = async (
  uid: string,
  body: unknown,
): Promise<ResultadoPedido> => {
  const bruto = body && typeof body === "object" ? body as Record<string, unknown> : {};
  const tipo = bruto.tipo;
  if (!ehTipoPedidoDono(tipo)) return falha(400, ERRO_TIPO_PEDIDO);
  const itemId = typeof bruto.itemId === "string" ? bruto.itemId.trim() : "";
  if (!itemId || itemId.length > 128) return falha(400, "Informe o item");

  const usuario = await usuarioRepository.buscarPorId(uid);
  if (!usuario) return falha(404, "Perfil não encontrado");

  const nome = await nomeDoItem(tipo, itemId);
  if (nome === null) return falha(404, "Item não encontrado");

  let dados = null;
  if (tipo === "endereco") {
    const achado = await localRepository.buscarComDono(itemId);
    if (!achado || (achado.donoId !== uid && usuario.admin !== true)) {
      return falha(403, "Só o dono do negócio pede para mudar o endereço");
    }
    const validado = validarDadosEndereco(bruto.dados);
    if (!validado.ok) return falha(400, validado.erro || ERRO_ENDERECO_INVALIDO);
    dados = validado.valor;
  } else {
    const permissao = permissaoDoPedido(tipo);
    if (permissao && !temPermissao(usuario, permissao)) {
      return falha(403, ERRO_PEDIDO_SEM_PERMISSAO);
    }
    if (tipo === "evento") {
      const evento = await eventoRepository.buscarPorId(itemId);
      if (!evento) return falha(404, "Item não encontrado");
      if (evento.organizadorId) return falha(409, ERRO_JA_TEM_DONO);
      if (!eventoAceitaPedidoDono(evento)) return falha(409, ERRO_EVENTO_NAO_ADOTAVEL);
    } else {
      const achado = await localRepository.buscarComDono(itemId);
      if (!achado) return falha(404, "Item não encontrado");
      if (achado.donoId) return falha(409, ERRO_JA_TEM_DONO);
    }
  }

  if (await pedidoDonoRepository.buscarPendente(uid, tipo, itemId)) {
    return falha(409, ERRO_PEDIDO_PENDENTE);
  }
  const pedido = await pedidoDonoRepository.criar({tipo, itemId, usuarioId: uid, dados});
  log.info("PedidoDono", "Pedido criado", {pedidoId: pedido.id, tipo, itemId, uid});
  await avisarAdmins(usuario, tipo, nome);
  return {ok: true, pedido};
};

const urlDoItem = (tipo: TipoPedidoDono, itemId: string): string => {
  if (tipo === "evento") return `/eventos/${itemId}`;
  if (tipo === "servico") return `/servicos/${itemId}`;
  return `/locais/${itemId}`;
};

const avisarUsuario = async (
  pedido: PedidoDono,
  aprovado: boolean,
  nome: string,
  adminUid: string,
  motivo: string | null,
) => {
  try {
    const eEndereco = pedido.tipo === "endereco";
    await notificarOrganizador([pedido.usuarioId], {
      title: aprovado ?
        eEndereco ? "Endereço atualizado" : "Agora é seu" :
        eEndereco ? "Pedido de endereço não aprovado" : "Pedido de dono não aprovado",
      body: aprovado ?
        eEndereco ? `O novo endereço de ${nome} já está no ar.` : `${nome} agora é seu no app.` :
        motivo ?? `Não foi possível aprovar o pedido para ${nome}.`,
      url: urlDoItem(pedido.tipo === "endereco" ? "local" : pedido.tipo, pedido.itemId),
      atorUid: adminUid,
    });
  } catch (error) {
    log.warn("PedidoDono", "Falha ao avisar decisão", {pedidoId: pedido.id, ...erroDe(error)});
  }
};

export type ResultadoDecisao = {ok: true; pedido: PedidoDono} | Falha;

/**
 * Admin decide. Aprovar um pedido de dono define o dono e recusa os outros
 * pendentes do mesmo item (Q5). Se o item já ganhou dono, responde 409.
 */
export const decidirPedidoDono = async (
  pedidoId: string,
  aprovar: boolean,
  adminUid: string,
  motivo: string | null,
): Promise<ResultadoDecisao> => {
  const pedido = await pedidoDonoRepository.buscarPorId(pedidoId);
  if (!pedido) return falha(404, "Pedido não encontrado");
  if (pedido.status !== "pendente") return falha(409, "Pedido já decidido");
  const nome = (await nomeDoItem(pedido.tipo, pedido.itemId)) ?? "o item";

  if (!aprovar) {
    await pedidoDonoRepository.decidir(pedido.id, "recusado", adminUid, motivo);
    await avisarUsuario(pedido, false, nome, adminUid, motivo);
    return {ok: true, pedido: {...pedido, status: "recusado", motivo}};
  }

  if (pedido.tipo === "endereco") {
    if (!pedido.dados) return falha(400, ERRO_ENDERECO_INVALIDO);
    await localRepository.atualizarEndereco(pedido.itemId, pedido.dados);
  } else if (pedido.tipo === "evento") {
    const evento = await eventoRepository.buscarPorId(pedido.itemId);
    if (!evento) return falha(404, "Item não encontrado");
    if (evento.organizadorId) return falha(409, ERRO_JA_TEM_DONO);
    await eventoRepository.definirOrganizador(evento.id, pedido.usuarioId);
  } else {
    const achado = await localRepository.buscarComDono(pedido.itemId);
    if (!achado) return falha(404, "Item não encontrado");
    if (achado.donoId) return falha(409, ERRO_JA_TEM_DONO);
    await localRepository.definirDono(pedido.itemId, pedido.usuarioId);
  }
  await pedidoDonoRepository.decidir(pedido.id, "aprovado", adminUid, null);
  await avisarUsuario(pedido, true, nome, adminUid, null);

  if (pedido.tipo !== "endereco") {
    const outros = (await pedidoDonoRepository.listarPendentesDoItem(pedido.tipo, pedido.itemId))
      .filter((p) => p.id !== pedido.id);
    for (const outro of outros) {
      const razao = "Outra pessoa foi aprovada como dona deste item.";
      await pedidoDonoRepository.decidir(outro.id, "recusado", adminUid, razao);
      await avisarUsuario(outro, false, nome, adminUid, razao);
    }
  }
  log.info("PedidoDono", "Pedido aprovado", {pedidoId: pedido.id, adminUid});
  return {ok: true, pedido: {...pedido, status: "aprovado"}};
};

/** Dono sumiu (conta apagada ou perdeu a permissão): o item volta a ficar sem dono (AP6 item 7). */
export const soltarItensDoUsuario = async (
  uid: string,
  quais: {locais?: boolean; servicos?: boolean; eventos?: boolean},
): Promise<void> => {
  try {
    if (quais.locais || quais.servicos) {
      for (const item of await localRepository.listarPorDono(uid)) {
        const quer = item.tipo === "servico" ? quais.servicos : quais.locais;
        if (quer) await soltarDono(item.id);
      }
    }
    if (quais.eventos) {
      await soltarEventosDoUsuario(uid);
    }
  } catch (error) {
    log.warn("PedidoDono", "Falha ao soltar itens", {uid, ...erroDe(error)});
  }
};

export const resumoUsuarioPedido = (u: Usuario | null) =>
  u ? {uid: u.uid, nome: u.nome, apelido: apelidoExibicao(u), fotoUrl: u.fotoUrl} : null;
