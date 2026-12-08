import {apelidoExibicao} from "./apelido";
import {registrarAtividade, removerAtividade} from "./atividade-gancho";
import {erroDe, log} from "./log";
import {distanciaViagemKm} from "./mapa-viagem";
import {calcularEstatisticas, type RoleParaEstatistica} from "./motoclube";
import {
  notificarEventoMotoclube,
  notificarMotoclube,
  notificarRoleMotoclube,
} from "./notificacoes";
import {
  motoclubeRepository,
  roleRepository,
  usuarioRepository,
  usuarioRoleRepository,
} from "../repositories";
import type {Motoclube, SubtipoNotificacaoMotoclube} from "../types/motoclube";
import type {Evento} from "../types/evento";
import type {Role} from "../types/role";

/**
 * SPEC 078 — orquestração do motoclube que fala com vários repositórios
 * (atividade, rolês, push). As regras puras ficam em `./motoclube`.
 */

/** MC9 — push + inbox `convite_motoclube`. Nunca derruba a rota. */
export const avisarMotoclube = async (
  destinatario: string,
  subtipo: SubtipoNotificacaoMotoclube,
  clube: Pick<Motoclube, "nome" | "sigla" | "slug">,
  ator: {uid: string; nome: string},
): Promise<void> => {
  const frases: Record<SubtipoNotificacaoMotoclube, {title: string; body: string; url: string}> = {
    convite: {
      title: `Convite do ${clube.sigla}`,
      body: `${ator.nome} convidou você para o ${clube.nome}`,
      url: "/perfil/motoclube",
    },
    aceito: {
      title: `Novo membro no ${clube.sigla}`,
      body: `${ator.nome} aceitou o convite e entrou no ${clube.nome}`,
      url: `/motoclubes/${clube.slug}/membros`,
    },
    lideranca: {
      title: `Você é o líder do ${clube.sigla}`,
      body: `${ator.nome} passou a liderança do ${clube.nome} para você`,
      url: `/motoclubes/${clube.slug}`,
    },
  };
  try {
    await notificarMotoclube(destinatario, {
      tipo: "convite_motoclube",
      ...frases[subtipo],
      atorUid: ator.uid,
    });
  } catch (error) {
    log.warn("Motoclube", "Falha ao avisar", {destinatario, subtipo, ...erroDe(error)});
  }
};

/** MC13 — "Fulano entrou no {nome}" no feed dos seguidores. */
export const registrarEntrada = async (uid: string, clubeId: string): Promise<void> => {
  await registrarAtividade({
    tipo: "entrada_motoclube",
    partes: [uid, clubeId],
    autorId: uid,
    alvoTipo: "motoclube",
    alvoId: clubeId,
    refId: `${clubeId}_${uid}`,
    createdAt: new Date().toISOString(),
  });
};

export const removerEntrada = async (uid: string, clubeId: string): Promise<void> => {
  await removerAtividade("entrada_motoclube", [uid, clubeId]);
};

const saidaFutura = (role: Role, agora: Date): boolean =>
  !role.encerradoEm && Date.parse(role.dataHoraSaida) > agora.getTime();

/**
 * §4.2 / MC18 — quem sai (ou é removido) perde a confirmação nos rolês
 * `soMembros` do clube com saída futura.
 */
export const removerDosRolesExclusivos = async (
  clubeId: string,
  uid: string,
): Promise<number> => {
  const agora = new Date();
  const roles = (await roleRepository.listarPorMotoclube(clubeId))
    .filter((r) => r.soMembros === true && saidaFutura(r, agora) && r.criadorId !== uid);
  let removidos = 0;
  for (const role of roles) {
    const vinculo = await usuarioRoleRepository.buscarPorUsuarioERole(uid, role.id);
    if (vinculo && (await usuarioRoleRepository.remover(vinculo.id))) removidos += 1;
  }
  return removidos;
};

/** Efeitos de quem deixou o clube (saiu, removido, conta apagada). */
export const aposSaida = async (clubeId: string, uid: string): Promise<void> => {
  try {
    await Promise.all([
      removerEntrada(uid, clubeId),
      removerDosRolesExclusivos(clubeId, uid),
    ]);
  } catch (error) {
    log.warn("Motoclube", "Falha nos efeitos da saída", {clubeId, uid, ...erroDe(error)});
  }
};

/**
 * MC19 — recalcula rolês realizados e km juntos do clube varrendo os rolês
 * dele (poucos). Idempotente: sem incremento cego.
 */
export const recalcularEstatisticas = async (clubeId: string | null | undefined): Promise<void> => {
  if (!clubeId) return;
  try {
    const [roles, membros] = await Promise.all([
      roleRepository.listarPorMotoclube(clubeId),
      motoclubeRepository.uidsQueJaForamMembros(clubeId),
    ]);
    const entradas: RoleParaEstatistica[] = [];
    for (const role of roles) {
      const aceitos = await usuarioRoleRepository.listarConfirmadosDoRole(role.id, 500);
      entradas.push({
        id: role.id,
        dataHoraSaida: role.dataHoraSaida,
        encerrado: Boolean(role.encerradoEm),
        distanciaKm: distanciaViagemKm(role),
        participantesAceitos: [role.criadorId, ...aceitos.map((v) => v.usuarioId)],
      });
    }
    const valores = calcularEstatisticas(entradas, new Set(membros), new Date());
    await motoclubeRepository.atualizarEstatisticas(clubeId, valores);
  } catch (error) {
    log.warn("Motoclube", "Falha ao recalcular estatísticas", {clubeId, ...erroDe(error)});
  }
};

/** MC19 — push "novo rolê do clube" para os membros, menos o líder. */
export const avisarNovoRoleDoClube = async (role: Role): Promise<void> => {
  if (!role.motoclubeId) return;
  try {
    const clube = await motoclubeRepository.buscarPorId(role.motoclubeId);
    if (!clube || clube.status !== "ativo") return;
    const membros = await motoclubeRepository.listarMembrosAtivos(clube.id);
    const destinatarios = membros.map((m) => m.usuarioId).filter((uid) => uid !== role.criadorId);
    await notificarRoleMotoclube(destinatarios, {
      roleId: role.id,
      title: `Novo rolê do ${clube.sigla}`,
      body: role.soMembros ? `${role.titulo} · exclusivo para membros` : role.titulo,
      atorUid: role.criadorId,
    });
  } catch (error) {
    log.warn("Motoclube", "Falha ao avisar novo rolê", {roleId: role.id, ...erroDe(error)});
  }
};

/** Push "novo evento do clube" para os membros, menos quem criou. */
export const avisarNovoEventoDoClube = async (evento: Evento): Promise<void> => {
  if (!evento.motoclubeId) return;
  try {
    const clube = await motoclubeRepository.buscarPorId(evento.motoclubeId);
    if (!clube || clube.status !== "ativo") return;
    const membros = await motoclubeRepository.listarMembrosAtivos(clube.id);
    const destinatarios = membros
      .map((m) => m.usuarioId)
      .filter((uid) => uid !== evento.criadorId);
    await notificarEventoMotoclube(destinatarios, {
      eventoId: evento.id,
      title: `Novo evento do ${clube.sigla}`,
      body: evento.titulo,
      atorUid: evento.criadorId,
    });
  } catch (error) {
    log.warn("Motoclube", "Falha ao avisar novo evento", {eventoId: evento.id, ...erroDe(error)});
  }
};

/** MC11 — apagar conta: encerra o vínculo e os convites. */
export const encerrarMotoclubeDoUsuario = async (uid: string): Promise<void> => {
  const agora = new Date().toISOString();
  await motoclubeRepository.cancelarConvitesDe(uid, agora);
  const membro = await motoclubeRepository.membroAtivoDoUsuario(uid);
  if (!membro) return;
  const r = await motoclubeRepository.encerrarMembro(
    membro.motoclubeId,
    uid,
    "conta_apagada",
    agora,
  );
  if (r.ok) {
    await aposSaida(membro.motoclubeId, uid);
    log.info("Motoclube", "Vínculo encerrado por conta apagada", {
      uid,
      clubeId: membro.motoclubeId,
      eraLider: r.eraLider,
    });
  }
};

export const nomeAtor = (usuario: {nome?: string; apelido?: string} | null | undefined): string =>
  apelidoExibicao(usuario as never) || usuario?.nome || "Alguém";

/**
 * MC15 — curtir, comentar e mandar para o story uma foto com marca do clube
 * exige vínculo ativo com o clube. Foto sem marca de clube: livre.
 */
export const podeInteragirComPost = async (
  post: {marcaTipo: string | null; marcaId: string | null},
  uid: string,
): Promise<boolean> => {
  if (post.marcaTipo !== "motoclube" || !post.marcaId) return true;
  const eu = await usuarioRepository.buscarPorId(uid);
  return eu?.motoclube?.id === post.marcaId;
};

/** O líder do clube apaga qualquer foto com a marca do clube. */
export const ehLiderDaMarca = async (
  post: {marcaTipo: string | null; marcaId: string | null},
  uid: string,
): Promise<boolean> => {
  if (post.marcaTipo !== "motoclube" || !post.marcaId) return false;
  const clube = await motoclubeRepository.buscarPorId(post.marcaId);
  return Boolean(clube && clube.status === "ativo" && clube.liderId === uid);
};
