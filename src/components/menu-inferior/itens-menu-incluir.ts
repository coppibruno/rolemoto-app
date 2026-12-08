export type ItemMenuIncluirConfig = {
  id:
    | "role"
    | "evento"
    | "local"
    | "servico"
    | "conquista"
    | "telemetria"
    | "metricas"
    | "motoclube";
  href: string | null;
  icone: string;
  titulo: string;
  subtitulo: string;
  emBreve?: boolean;
  soAdmin?: boolean;
  /** Além do admin, o líder de motoclube também vê. */
  tambemLider?: boolean;
};

export const ITENS_MENU_INCLUIR: ItemMenuIncluirConfig[] = [
  {
    id: "role",
    href: "/criar-role",
    icone: "two_wheeler",
    titulo: "Rolê",
    subtitulo: "Comboio com partida e rota",
  },
  {
    id: "telemetria",
    href: "/gravar-role",
    icone: "speed",
    titulo: "Gravar meu rolê",
    subtitulo: "Grave seu passeio pelo GPS",
  },
  {
    id: "evento",
    href: "/criar-evento",
    icone: "flag",
    titulo: "Evento",
    subtitulo: "Encontro no destino fixo",
    soAdmin: true,
    tambemLider: true,
  },
  {
    id: "local",
    href: "/criar-local",
    icone: "location_on",
    titulo: "Local",
    subtitulo: "Pontos cadastrados",
    soAdmin: true,
  },
  {
    id: "servico",
    href: "/criar-servico",
    icone: "build",
    titulo: "Serviço",
    subtitulo: "Oficinas, peças, pneus e afins",
    soAdmin: true,
  },
  {
    id: "conquista",
    href: "/conquistas",
    icone: "military_tech",
    titulo: "Cadastrar Conquistas",
    subtitulo: "Pontos que carimbam o perfil",
    soAdmin: true,
  },
  {
    id: "metricas",
    href: "/metricas",
    icone: "monitoring",
    titulo: "Métricas do app",
    subtitulo: "Usuários e uso ao longo do tempo",
    soAdmin: true,
  },
  {
    id: "motoclube",
    href: "/admin/motoclubes",
    icone: "shield",
    titulo: "Motoclubes",
    subtitulo: "Cadastrar clube e definir o líder",
    soAdmin: true,
  },
];

export const itensMenuIncluirPara = (
  admin: boolean,
  lider = false,
): ItemMenuIncluirConfig[] =>
  ITENS_MENU_INCLUIR.filter(
    (item) => admin || !item.soAdmin || (lider && item.tambemLider === true),
  );
