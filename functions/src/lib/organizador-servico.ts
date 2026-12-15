import {erroDe, log} from "./log";
import {notificarOrganizador} from "./notificacoes";
import {organizadorAoDeixarLider, organizadorAoVirarLider} from "./organizador";
import {usuarioRepository} from "../repositories";
import type {Organizador} from "../types/organizador";
import type {Usuario} from "../types/usuario";

/** Efeitos do papel de organizador (SPEC 080): gravar, avisar e liderança. */

export const URL_ADMIN_ORGANIZADORES = "/admin/organizadores";

const nomeDe = (u: Pick<Usuario, "nome" | "apelido">): string =>
  u.nome?.trim() || (u.apelido ? `@${u.apelido}` : "Alguém");

/** Avisar não pode derrubar o pedido. */
const avisarAdmins = async (pedinte: Usuario, empresa: string): Promise<void> => {
  try {
    const admins = (await usuarioRepository.listarAdmins()).filter((uid) => uid !== pedinte.uid);
    await notificarOrganizador(admins, {
      title: "Novo pedido de organizador",
      body: `${nomeDe(pedinte)} (${empresa}) quer publicar no Rolê Moto.`,
      url: URL_ADMIN_ORGANIZADORES,
      atorUid: pedinte.uid,
    });
  } catch (error) {
    log.warn("Organizador", "Falha ao avisar admins", {uid: pedinte.uid, ...erroDe(error)});
  }
};

/**
 * Novo pedido (ou de novo, depois de recusado). Aprovado não pede de novo:
 * devolve `null` para a rota responder 409.
 */
export const registrarPedidoOrganizador = async (
  usuario: Usuario,
  pedido: {empresa: string; instagram: string | null; fotografo?: boolean},
  agora: Date = new Date(),
): Promise<Usuario | null> => {
  const atualOrg = usuario.organizador;
  if (atualOrg?.status === "aprovado") {
    // SPEC 087: já organizador pode pedir só a permissão de fotógrafo.
    if (!pedido.fotografo || atualOrg.permissoes.includes("fotografo")) {
      return null;
    }
    if (atualOrg.pedeFotografo) {
      return usuario;
    }
    const salvoFoto = await usuarioRepository.definirOrganizador(usuario.uid, {
      ...atualOrg,
      pedeFotografo: true,
    });
    await avisarAdmins(usuario, atualOrg.empresa);
    return salvoFoto;
  }
  const org: Organizador = {
    status: "pendente",
    empresa: pedido.empresa,
    instagram: pedido.instagram,
    permissoes: [],
    motivo: null,
    pedidoEm: agora.toISOString(),
    decididoEm: null,
    decididoPor: null,
    origemLider: false,
    ...(pedido.fotografo ? {pedeFotografo: true} : {}),
  };
  const salvo = await usuarioRepository.definirOrganizador(usuario.uid, org);
  log.info("Organizador", "Pedido registrado", {uid: usuario.uid, empresa: pedido.empresa});
  if (usuario.organizador?.status !== "pendente") {
    await avisarAdmins(usuario, pedido.empresa);
  }
  return salvo;
};

/**
 * SPEC 080 — clube criado por organizador entra no ar na hora; os admins são
 * avisados (e podem arquivar). Avisar não pode derrubar a criação.
 */
export const avisarClubeCriadoPorOrganizador = async (
  criadorUid: string,
  clube: {id: string; nome: string; sigla: string},
): Promise<void> => {
  try {
    const criador = await usuarioRepository.buscarPorId(criadorUid);
    const admins = (await usuarioRepository.listarAdmins()).filter((uid) => uid !== criadorUid);
    await notificarOrganizador(admins, {
      title: "Novo motoclube cadastrado",
      body: `${criador ? nomeDe(criador) : "Um organizador"} criou ${clube.nome} (${clube.sigla}).`,
      url: "/admin/motoclubes",
      atorUid: criadorUid,
    });
  } catch (error) {
    log.warn("Organizador", "Falha ao avisar admins do clube novo", {
      clubeId: clube.id,
      ...erroDe(error),
    });
  }
};

/** Push para quem pediu, quando o status muda. */
export const avisarDecisaoOrganizador = async (
  uid: string,
  org: Organizador,
  adminUid: string,
): Promise<void> => {
  try {
    if (org.status === "aprovado") {
      await notificarOrganizador([uid], {
        title: "Você agora é organizador no Rolê Moto",
        body: "Seu perfil foi aprovado. Toque em + para começar a publicar.",
        url: "/perfil",
        atorUid: adminUid,
      });
    } else if (org.status === "recusado") {
      await notificarOrganizador([uid], {
        title: "Pedido de organizador não aprovado",
        body: org.motivo ?? "Fale com a gente no Instagram @rolemotobr.",
        url: "/perfil",
        atorUid: adminUid,
      });
    }
  } catch (error) {
    log.warn("Organizador", "Falha ao avisar decisão", {uid, ...erroDe(error)});
  }
};

/**
 * Troca de líder de motoclube (SPEC 080 Q18): o novo ganha `criarEvento`;
 * o antigo perde o que veio da liderança. Admin não muda nada. Nunca lança.
 */
export const sincronizarLiderOrganizador = async (
  novoLiderUid: string | null,
  antigoLiderUid: string | null,
  nomeClube: string,
): Promise<void> => {
  if (novoLiderUid === antigoLiderUid) return;
  try {
    if (antigoLiderUid) {
      const antigo = await usuarioRepository.buscarPorId(antigoLiderUid);
      const proximo = organizadorAoDeixarLider(antigo?.organizador ?? null);
      if (antigo && proximo !== undefined) {
        await usuarioRepository.definirOrganizador(antigo.uid, proximo);
        log.info("Organizador", "Saiu da liderança", {uid: antigo.uid});
      }
    }
    if (novoLiderUid) {
      const novo = await usuarioRepository.buscarPorId(novoLiderUid);
      if (novo && novo.admin !== true) {
        const proximo = organizadorAoVirarLider(
          novo.organizador ?? null,
          nomeClube,
          new Date().toISOString(),
        );
        if (proximo) {
          await usuarioRepository.definirOrganizador(novo.uid, proximo);
          log.info("Organizador", "Virou líder: criarEvento liberado", {uid: novo.uid});
        }
      }
    }
  } catch (error) {
    log.warn("Organizador", "Falha ao sincronizar liderança", {
      novoLiderUid,
      antigoLiderUid,
      ...erroDe(error),
    });
  }
};
