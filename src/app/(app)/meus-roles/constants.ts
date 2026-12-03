import type {
  AbaMeusRoles,
  AbaTipoGaragem,
  MeuRoleItem,
  PapelMeuRole,
  PillAvaliacaoGaragem,
  RecorteLocaisGaragem,
} from "@/types/meus-roles";
import type { RitmoRole } from "@/types/role";

export const ERRO_MEUS_ROLES = "Não foi possível carregar seus rolês";
export const ERRO_MEUS_EVENTOS = "Não foi possível carregar seus eventos";
export const ERRO_MEUS_LOCAIS = "Não foi possível carregar seus locais";
export const ERRO_MEUS_GRAVADOS = "Não foi possível carregar seus passeios gravados";
export const ERRO_ACAO = "Não foi possível atualizar a participação.";
export const ERRO_ARQUIVO_GARAGEM = "Não foi possível remover";

export const VAZIO_GRAVADOS = {
  titulo: "Nenhum passeio gravado",
  corpo: "Toque no + e escolha Gravar meu rolê para registrar um trajeto com GPS.",
} as const;

export const confirmaRemoverDaLista = (titulo: string): string =>
  `Remover “${titulo}” da sua lista? O rolê/evento continua existindo.`;

export const confirmaApagarGravado = (titulo: string): string =>
  `Apagar o passeio “${titulo}”? Essa ação não pode ser desfeita.`;

export const HREF_GRAVADOS = "/meus-roles?tipo=gravados";

export const LABELS_RITMO: Record<RitmoRole, string> = {
  tranquila: "Tranquila (abaixo de 90 km/h)",
  moderada: "Moderada (90-120 km/h)",
  agressiva: "Agressiva (ritmo forte)",
};

export const ABAS_MEUS_ROLES: { id: Exclude<AbaMeusRoles, "proximos">; label: string }[] =
  [
    { id: "confirmados", label: "Confirmados" },
    { id: "aguardando", label: "Aguardando" },
    { id: "concluidos", label: "Concluídos" },
    { id: "recusados", label: "Recusados" },
  ];

export const ABAS_TIPO_GARAGEM: {
  id: AbaTipoGaragem;
  label: string;
  icone: string;
}[] = [
  { id: "roles", label: "Rolês", icone: "two_wheeler" },
  { id: "eventos", label: "Eventos", icone: "local_activity" },
  { id: "locais", label: "Locais", icone: "local_gas_station" },
  { id: "gravados", label: "Gravados", icone: "speed" },
];

export const TIPOS_GARAGEM = ABAS_TIPO_GARAGEM.map((item) => item.id);

export const PILLS_RECORTE_LOCAIS: {
  id: RecorteLocaisGaragem;
  label: string;
  icone: string;
}[] = [
  { id: "favoritos", label: "Favoritos", icone: "favorite" },
  { id: "visitados", label: "Visitados", icone: "where_to_vote" },
];

export const PILLS_AVALIACAO: {
  id: PillAvaliacaoGaragem;
  label: string;
  icone: string;
}[] = [
  { id: "todos", label: "Todos recentes", icone: "schedule" },
  { id: "aguardando_avaliacao", label: "Aguardando avaliação", icone: "rate_review" },
  { id: "avaliados", label: "Avaliados", icone: "check_circle" },
];

export const VAZIOS: Record<AbaMeusRoles | "tune", { titulo: string; corpo: string }> = {
  proximos: {
    titulo: "Nenhum comboio na garagem",
    corpo: "Peça vaga num rolê do feed ou toque no + para organizar o seu.",
  },
  confirmados: {
    titulo: "Nenhuma vaga assegurada",
    corpo: "Quando o líder aceitar (ou você publicar um rolê), o comboio aparece aqui.",
  },
  aguardando: {
    titulo: "Nada em análise",
    corpo: "Você não tem pedido aguardando o piloto líder.",
  },
  concluidos: {
    titulo: "Asfalto zerado",
    corpo: "Os rolês que você concluiu entram aqui com a quilometragem da rota.",
  },
  recusados: {
    titulo: "Nenhuma recusa",
    corpo: "Você não teve nenhum pedido recusado.",
  },
  tune: {
    titulo: "Nenhum rolê com esses filtros",
    corpo: "Limpe os filtros de ritmo ou papel.",
  },
};

export const VAZIOS_EVENTOS: Record<
  PillAvaliacaoGaragem,
  { titulo: string; corpo: string }
> = {
  todos: {
    titulo: "Nenhum evento inscrito",
    corpo: "Você ainda não se inscreveu em eventos. Explore a aba Eventos no feed.",
  },
  aguardando_avaliacao: {
    titulo: "Nada pendente",
    corpo: "Nenhum evento esperando sua avaliação.",
  },
  avaliados: {
    titulo: "Sem relatos ainda",
    corpo: "Você ainda não publicou relatos de eventos.",
  },
};

export const VAZIOS_LOCAIS: Record<
  PillAvaliacaoGaragem,
  { titulo: string; corpo: string }
> = {
  todos: {
    titulo: "Nenhum favorito",
    corpo: "Favorite um ponto no feed (aba Locais) para vê-lo aqui.",
  },
  aguardando_avaliacao: {
    titulo: "Nada pendente",
    corpo: "Seus favoritos já estão em dia — ou ainda sem avaliação.",
  },
  avaliados: {
    titulo: "Sem relatos ainda",
    corpo: "Nenhum favorito avaliado ainda.",
  },
};

export const VAZIO_LOCAIS_VISITADOS = {
  todos: {
    titulo: "Nenhum check-in ainda",
    corpo: "Chegue num ponto oficial e toque em Estou aqui.",
  },
  aguardando_avaliacao: {
    titulo: "Nada pendente",
    corpo: "Os pontos que você visitou já estão em dia — ou ainda sem avaliação.",
  },
  avaliados: {
    titulo: "Sem relatos ainda",
    corpo: "Nenhum ponto visitado avaliado ainda.",
  },
} as const;

export const OPCOES_RITMO: { id: RitmoRole | "todas"; label: string }[] = [
  { id: "todas", label: "Todas" },
  { id: "tranquila", label: "Tranquila" },
  { id: "moderada", label: "Moderada" },
  { id: "agressiva", label: "Agressiva" },
];

export const OPCOES_PAPEL: { id: PapelMeuRole | "todos"; label: string }[] = [
  { id: "todos", label: "Todos" },
  { id: "participante", label: "Participante" },
  { id: "organizador", label: "Organizador" },
];

export const LABELS_TELEMETRIA = {
  rolesFeitos: "Rolês feitos",
  eventosParticipados: "Eventos",
  locaisFavoritos: "Locais favoritos",
  gravados: "Gravados",
} as const;

export const hrefMeuRole = (item: MeuRoleItem): string => {
  // SPEC 071 — durante a janela ao vivo, líder e confirmados abrem a central.
  if (
    item.statusAoVivo === "ao_vivo" &&
    item.status !== "pendente" &&
    item.status !== "recusado"
  ) {
    return `/roles/${item.roleId}/ao-vivo`;
  }
  // SPEC 076 — rolê encerrado: líder e confirmados abrem o resumo.
  if (
    item.statusAoVivo === "encerrado" &&
    (item.status === "lider" || item.status === "concluido" || item.status === "confirmado")
  ) {
    return `/roles/${item.roleId}/resumo`;
  }
  // SPEC 035 Opção A — líder abre cockpit do rolê (ficha + aprovações).
  if (item.status === "lider" || item.papel === "organizador") {
    return `/roles/${item.roleId}/gerenciar`;
  }
  // Quem já pediu vaga ou já está no comboio abre a ficha, não a solicitação.
  if (item.status === "pendente" || item.status === "confirmado") {
    return `/r/${item.roleId}`;
  }
  return `/roles/${item.roleId}/feedback`;
};

export const hrefClonarRole = (roleId: string): string =>
  `/criar-role?origem=${encodeURIComponent(roleId)}`;

export const hrefEditarRole = (roleId: string): string =>
  `/criar-role?editar=${encodeURIComponent(roleId)}`;

export const hrefAvaliarEvento = (eventoId: string): string =>
  `/eventos/${eventoId}/avaliar`;

export const hrefAlbumEvento = (eventoId: string): string =>
  `/eventos/${encodeURIComponent(eventoId)}?album=1`;

export const hrefDetalheEvento = (eventoId: string): string =>
  `/eventos/${eventoId}`;

export const hrefAvaliarLocal = (localId: string): string =>
  `/locais/${localId}/avaliar`;

export const hrefDetalheLocal = (localId: string): string =>
  `/locais/${localId}`;

export const saidaFutura = (iso: string): boolean => Date.parse(iso) > Date.now();

export const confirmDesistir = (titulo: string): string =>
  `Deseja desistir da vaga em ${titulo}?`;

export const confirmCancelar = (titulo: string): string =>
  `Deseja cancelar a solicitação para o rolê ${titulo}?`;

export const confirmCancelarRole = (
  titulo: string,
  confirmados = 0,
): string => {
  if (confirmados > 0) {
    const n = confirmados;
    const quem =
      n === 1
        ? "1 piloto confirmado será notificado"
        : `${n} pilotos confirmados serão notificados`;
    return `Cancelar “${titulo}”? ${quem} e o rolê some do feed.`;
  }
  return `Cancelar “${titulo}”? O rolê some do feed. Não há pilotos confirmados para notificar.`;
};

export const ERRO_CANCELAR_ROLE = "Não foi possível cancelar o rolê.";

export const toastRoleCancelado = (confirmados = 0): string => {
  if (confirmados <= 0) return "Rolê cancelado.";
  if (confirmados === 1) {
    return "Rolê cancelado. 1 piloto confirmado será notificado.";
  }
  return `Rolê cancelado. ${confirmados} pilotos confirmados serão notificados.`;
};

export const TOAST_MEUS_ROLES_MS = 3500;
