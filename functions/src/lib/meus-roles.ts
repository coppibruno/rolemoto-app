import {apelidoExibicao} from "./apelido";
import {
  cadeiaViagem,
  distanciaViagemKm,
  hashPontosViagem,
} from "./mapa-viagem";
import {ePedidoAceito, ePedidoPendente, ePedidoRecusado} from "./historico";
import {
  CONFIG_ROLE_AO_VIVO_PADRAO,
  statusRole,
  type ConfigRoleAoVivo,
} from "./status-role";
import type {Role} from "../types/role";
import type {Usuario} from "../types/usuario";
import type {UsuarioRole} from "../types/usuario-role";
import type {
  ContagensMeusRoles,
  ContagensTipoGaragem,
  CriadorMeuRole,
  DestaqueParticipante,
  MeuRoleItem,
  MeusRolesPayload,
  PapelMeuRole,
  StatusMeuRole,
  TelemetriaMeusRoles,
} from "../types/meus-roles";
import {TEXTO_LOCAL_OCULTO, diaDaSaida} from "./sigilo-saida";

export const TETO_MEUS_ROLES = 80;

export type ItemClassificado = {
  role: Role;
  status: StatusMeuRole;
  papel: PapelMeuRole;
  pedidoCriadoEm: string | null;
  recusadoEm: string | null;
};

const saidaPassou = (iso: string, agora: number): boolean =>
  Date.parse(iso) <= agora;

/** O rolê só conclui quando acaba: ao vivo ele ainda é de hoje, não histórico. */
const terminou = (role: Role, config: ConfigRoleAoVivo, agora: number): boolean =>
  statusRole(role, agora, config) === "encerrado";

export const iniciaisDe = (nome: string, apelido: string): string => {
  const fonte = nome.trim() || apelido.trim() || "P";
  const tokens = fonte.split(/\s+/).filter(Boolean);
  if (tokens.length >= 2) {
    return `${tokens[0][0]}${tokens[1][0]}`.toUpperCase();
  }
  const unico = tokens[0];
  if (unico.length >= 2) {
    return unico.slice(0, 2).toUpperCase();
  }
  return `${unico[0]}${unico[0]}`.toUpperCase();
};

export const classificarMeusRoles = (
  uid: string,
  pedidos: UsuarioRole[],
  rolesPorId: Map<string, Role>,
  config: ConfigRoleAoVivo = CONFIG_ROLE_AO_VIVO_PADRAO,
  agora: number = Date.now(),
): Map<string, ItemClassificado> => {
  const porId = new Map<string, ItemClassificado>();

  for (const pedido of pedidos) {
    const role = rolesPorId.get(pedido.roleId);
    if (!role || role.criadorId === uid) {
      continue;
    }
    if (ePedidoPendente(pedido) && !saidaPassou(role.dataHoraSaida, agora)) {
      porId.set(role.id, {
        role,
        status: "pendente",
        papel: "participante",
        pedidoCriadoEm: pedido.createdAt,
        recusadoEm: null,
      });
    } else if (ePedidoAceito(pedido)) {
      porId.set(role.id, {
        role,
        status: terminou(role, config, agora) ? "concluido" : "confirmado",
        papel: "participante",
        pedidoCriadoEm: pedido.createdAt,
        recusadoEm: null,
      });
    } else if (ePedidoRecusado(pedido)) {
      porId.set(role.id, {
        role,
        status: "recusado",
        papel: "participante",
        pedidoCriadoEm: pedido.createdAt,
        recusadoEm: pedido.recusadoEm,
      });
    }
  }

  return porId;
};

/** Criador vence se existir pedido e publicação do mesmo rolê. */
export const unirComCriados = (
  porId: Map<string, ItemClassificado>,
  criados: Role[],
  config: ConfigRoleAoVivo = CONFIG_ROLE_AO_VIVO_PADRAO,
  agora: number = Date.now(),
): ItemClassificado[] => {
  for (const role of criados) {
    porId.set(role.id, {
      role,
      status: terminou(role, config, agora) ? "concluido" : "lider",
      papel: "organizador",
      pedidoCriadoEm: null,
      recusadoEm: null,
    });
  }
  return [...porId.values()];
};

export const montarTelemetria = (
  rolesFeitos: number,
  eventosParticipados: number,
  locaisFavoritos: number,
  gravados: number,
): TelemetriaMeusRoles => ({
  rolesFeitos,
  eventosParticipados,
  locaisFavoritos,
  gravados,
});

export const montarContagensTipo = (
  contagens: ContagensMeusRoles,
  eventosParticipados: number,
  locaisFavoritos: number,
  gravados: number,
): ContagensTipoGaragem => ({
  roles: contagens.confirmados + contagens.aguardando + contagens.concluidos,
  eventos: eventosParticipados,
  locais: locaisFavoritos,
  gravados,
});

/** Soft-hide do histórico: some da lista só quando já passou (concluído). */
export const filtrarRolesOcultosGaragem = (
  itens: ItemClassificado[],
  rolesOcultos: Set<string>,
): ItemClassificado[] =>
  itens.filter(
    (item) =>
      !(item.status === "concluido" && rolesOcultos.has(item.role.id)),
  );

export const montarContagens = (
  itens: ItemClassificado[],
): ContagensMeusRoles => {
  let confirmados = 0;
  let aguardando = 0;
  let concluidos = 0;
  let recusados = 0;
  for (const item of itens) {
    if (item.status === "confirmado" || item.status === "lider") {
      confirmados += 1;
    } else if (item.status === "pendente") {
      aguardando += 1;
    } else if (item.status === "recusado") {
      recusados += 1;
    } else {
      concluidos += 1;
    }
  }
  return {confirmados, aguardando, concluidos, recusados};
};

export const contarRolesFeitos = (itens: ItemClassificado[]): number =>
  itens.filter((item) => item.status === "concluido").length;

export const ordenarPayload = (
  itens: ItemClassificado[],
): ItemClassificado[] =>
  [...itens].sort(
    (a, b) => Date.parse(a.role.dataHoraSaida) - Date.parse(b.role.dataHoraSaida),
  );

const criadorDe = (
  criadorId: string,
  usuario: Usuario | undefined,
): CriadorMeuRole => ({
  uid: criadorId,
  nome: usuario?.nome ?? "",
  apelido: apelidoExibicao(usuario),
  fotoUrl: usuario?.fotoUrl ?? "",
});

export const destaquesDe = (
  vinculos: UsuarioRole[],
  usuariosPorId: Map<string, Usuario>,
): DestaqueParticipante[] => {
  const destaques: DestaqueParticipante[] = [];
  for (const vinculo of vinculos) {
    const usuario = usuariosPorId.get(vinculo.usuarioId);
    if (!usuario) {
      continue;
    }
    destaques.push({
      uid: usuario.uid,
      apelido: apelidoExibicao(usuario),
      fotoUrl: usuario.fotoUrl || "",
      iniciais: iniciaisDe(usuario.nome, usuario.apelido),
    });
  }
  return destaques;
};

export const paraMeuRoleItem = (
  item: ItemClassificado,
  confirmados: number,
  destaques: DestaqueParticipante[],
  usuariosPorId: Map<string, Usuario>,
  configAoVivo: ConfigRoleAoVivo = CONFIG_ROLE_AO_VIVO_PADRAO,
  agora: number = Date.now(),
): MeuRoleItem => {
  const {role} = item;
  // Rolê fechado: pedido pendente ou recusado ainda não vê hora nem saída.
  const reservada = role.acesso === "fechado" &&
    (item.status === "pendente" || item.status === "recusado");
  return {
    ...(reservada ? {saidaOculta: true as const} : {}),
    roleId: role.id,
    titulo: role.titulo,
    descricao: role.descricao,
    fotoCapaUrl: role.fotoCapaUrl,
    ritmo: role.ritmo,
    acesso: role.acesso,
    fixado: role.fixado,
    dataHoraSaida: reservada ? diaDaSaida(role.dataHoraSaida) : role.dataHoraSaida,
    localSaidaEndereco: reservada ? TEXTO_LOCAL_OCULTO : role.localSaida.endereco,
    localSaidaNome: reservada ? "" : role.localSaida.nome ?? "",
    destinoFinalEndereco: role.destinoFinal.endereco,
    destinoFinalNome: role.destinoFinal.nome ?? "",
    distanciaRotaKm: distanciaViagemKm(role),
    pontosHash: hashPontosViagem(
      cadeiaViagem(role.localSaida, role.paradas, role.destinoFinal),
    ),
    status: item.status,
    statusAoVivo: statusRole(role, agora, configAoVivo),
    papel: item.papel,
    criador: criadorDe(role.criadorId, usuariosPorId.get(role.criadorId)),
    participantes: {confirmados, destaques},
    pedidoCriadoEm: item.pedidoCriadoEm,
    recusadoEm: item.recusadoEm,
  };
};

export const montarPayloadMeusRoles = (
  itens: MeuRoleItem[],
  telemetria: TelemetriaMeusRoles,
  contagensTipo: ContagensTipoGaragem,
  contagens: ContagensMeusRoles,
): MeusRolesPayload => ({itens, telemetria, contagensTipo, contagens});
