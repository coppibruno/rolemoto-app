import {erroDe, log} from "./log";
import {notificarOrganizador} from "./notificacoes";
import {
  normalizarPermissoes,
  organizadorAoDeixarLider,
  organizadorAoVirarLider,
} from "./organizador";
import {usuarioRepository} from "../repositories";
import type {Organizador, PermissaoOrganizador} from "../types/organizador";
import type {Usuario} from "../types/usuario";

/** Efeitos do papel de organizador (SPEC 080): gravar, avisar e liderança. */

export const URL_ADMIN_ORGANIZADORES = "/admin/organizadores";

const nomeDe = (u: Pick<Usuario, "nome" | "apelido">): string =>
  u.nome?.trim() || (u.apelido ? `@${u.apelido}` : "Alguém");

/** Avisar não pode derrubar o pedido. */
const avisarAdmins = async (
  pedinte: Usuario,
  empresa: string,
  permissoes: PermissaoOrganizador[] = [],
): Promise<void> => {
  try {
    const admins = (await usuarioRepository.listarAdmins()).filter((uid) => uid !== pedinte.uid);
    const quer = permissoes.length > 0 ?
      ` Quer: ${permissoes.map((p) => ROTULO_PEDIDO[p]).join(", ")}.` :
      "";
    await notificarOrganizador(admins, {
      title: "Novo pedido para publicar no app",
      body: `${nomeDe(pedinte)} (${empresa}) quer publicar no Rolê Moto.${quer}`,
      url: URL_ADMIN_ORGANIZADORES,
      atorUid: pedinte.uid,
    });
  } catch (error) {
    log.warn("Organizador", "Falha ao avisar admins", {uid: pedinte.uid, ...erroDe(error)});
  }
};

export type PedidoPublicar = {
  empresa: string;
  instagram: string | null;
  instagramPublico?: boolean;
  permissoes?: PermissaoOrganizador[];
};

/**
 * Novo pedido (ou de novo, depois de recusado). Quem já é aprovado pede só o
 * que ainda não tem (SPEC 091 Q17); se nada falta, devolve `null` para a rota
 * responder 409.
 */
export const registrarPedidoOrganizador = async (
  usuario: Usuario,
  pedido: PedidoPublicar,
  agora: Date = new Date(),
): Promise<Usuario | null> => {
  const atualOrg = usuario.organizador;
  const pedidas = pedido.permissoes ?? [];
  if (atualOrg?.status === "aprovado") {
    const faltam = pedidas.filter((p) => !atualOrg.permissoes.includes(p));
    if (faltam.length === 0) {
      return null;
    }
    const jaPedidas = atualOrg.pedePermissoes ?? [];
    const todas = normalizarPermissoes([...jaPedidas, ...faltam]);
    if (todas.length === jaPedidas.length) {
      return usuario;
    }
    const salvoMais = await usuarioRepository.definirOrganizador(usuario.uid, {
      ...atualOrg,
      pedePermissoes: todas,
      ...(pedido.instagram ?
        {instagram: pedido.instagram, instagramPublico: pedido.instagramPublico !== false} :
        {}),
    });
    await avisarAdmins(usuario, atualOrg.empresa, faltam);
    return salvoMais;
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
    instagramPublico: pedido.instagramPublico !== false,
    ...(pedidas.length > 0 ? {pedePermissoes: pedidas} : {}),
  };
  const salvo = await usuarioRepository.definirOrganizador(usuario.uid, org);
  log.info("Organizador", "Pedido registrado", {uid: usuario.uid, empresa: pedido.empresa});
  if (usuario.organizador?.status !== "pendente") {
    await avisarAdmins(usuario, pedido.empresa, pedidas);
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

const ROTULO_PEDIDO: Record<PermissaoOrganizador, string> = {
  fotografo: "fotógrafo",
  criarLocal: "local",
  criarServico: "serviço",
  criarEvento: "evento",
  criarMotoclube: "motoclube",
};

type AvisoLiberacao = {title: string; body: string; url: string};

const AVISO_POR_PERMISSAO: Record<PermissaoOrganizador, AvisoLiberacao> = {
  fotografo: {
    title: "Você já pode publicar álbuns",
    body: "Escolha o evento e cole o link do seu álbum.",
    url: "/fotos/publicar",
  },
  criarLocal: {
    title: "Seu local já pode entrar no app",
    body: "Toque em Criar local, na aba Locais do Explorar.",
    url: "/explorar?aba=locais",
  },
  criarServico: {
    title: "Seu serviço já pode entrar no app",
    body: "Toque em Criar serviço, na aba Serviços do Explorar.",
    url: "/explorar?aba=servicos",
  },
  criarEvento: {
    title: "Você já pode criar eventos",
    body: "Toque aqui para criar o seu primeiro evento.",
    url: "/criar-evento",
  },
  criarMotoclube: {
    title: "Você já pode criar um motoclube",
    body: "Toque aqui para cadastrar o seu clube.",
    url: "/motoclubes/novo",
  },
};

/**
 * Texto do push de aprovação (SPEC 091 AP4): diz o que foi liberado e abre o
 * lugar certo. Mais de uma permissão: lista curta e a tela "Publicar no app".
 */
export const avisoDeLiberacao = (liberadas: PermissaoOrganizador[]): AvisoLiberacao | null => {
  if (liberadas.length === 0) return null;
  if (liberadas.length === 1) return AVISO_POR_PERMISSAO[liberadas[0]];
  return {
    title: "Você já pode publicar no Rolê Moto",
    body: `Liberado: ${liberadas.map((p) => ROTULO_PEDIDO[p]).join(", ")}. Toque para ver.`,
    url: "/perfil/organizador",
  };
};

/**
 * Push para quem pediu. `liberadas` = permissões que passaram a valer agora
 * (aprovação nova ou pedido de mais permissões depois de aprovado).
 */
export const avisarDecisaoOrganizador = async (
  uid: string,
  org: Organizador,
  adminUid: string,
  liberadas: PermissaoOrganizador[] = org.permissoes,
): Promise<void> => {
  try {
    if (org.status === "aprovado") {
      const aviso = avisoDeLiberacao(liberadas) ?? {
        title: "Seu pedido foi aprovado",
        body: "Abra o Publicar no app para ver o que está liberado.",
        url: "/perfil/organizador",
      };
      await notificarOrganizador([uid], {...aviso, atorUid: adminUid});
    } else if (org.status === "recusado") {
      await notificarOrganizador([uid], {
        title: "Pedido para publicar no app não aprovado",
        body: org.motivo ?? "Fale com a gente no Instagram @rolemotobr.",
        url: "/perfil/organizador",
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
