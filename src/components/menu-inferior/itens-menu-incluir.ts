import type { PermissaoOrganizador } from "@/types/organizador";

export type ItemMenuIncluirConfig = {
  id:
    | "role"
    | "evento"
    | "local"
    | "servico"
    | "conquista"
    | "telemetria"
    | "metricas"
    | "motoclube"
    | "motoclube-novo"
    | "grupo-novo"
    | "marketplace"
    | "marketplace-fila";
  href: string | null;
  icone: string;
  titulo: string;
  subtitulo: string;
  emBreve?: boolean;
  soAdmin?: boolean;
  /** Além do admin, o líder de motoclube também vê. */
  tambemLider?: boolean;
  /** SPEC 080 — além do admin, o organizador com esta permissão também vê. */
  permissao?: PermissaoOrganizador;
  /** Admin tem a própria entrada (`/admin/motoclubes`); esta é só do organizador. */
  naoParaAdmin?: boolean;
  /** SPEC 084 — só com o Marketplace liberado (`usuario.marketplaceLiberado`). */
  soMarketplace?: boolean;
};

export const ITENS_MENU_INCLUIR: ItemMenuIncluirConfig[] = [
  {
    id: "marketplace",
    href: "/marketplace/novo",
    icone: "sell",
    titulo: "Vender um item",
    subtitulo: "Moto, capacete, jaqueta, peça…",
    soMarketplace: true,
  },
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
    permissao: "criarEvento",
  },
  {
    id: "local",
    href: "/criar-local",
    icone: "location_on",
    titulo: "Local",
    subtitulo: "Pontos cadastrados",
    soAdmin: true,
    permissao: "criarLocal",
  },
  {
    id: "servico",
    href: "/criar-servico",
    icone: "build",
    titulo: "Serviço",
    subtitulo: "Oficinas, peças, pneus e afins",
    soAdmin: true,
    permissao: "criarServico",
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
  {
    id: "grupo-novo",
    href: "/motoclubes/novo?tipo=grupo",
    icone: "groups",
    titulo: "Grupo",
    subtitulo: "Crie um grupo com chat e avisos",
  },
  {
    id: "motoclube-novo",
    href: "/motoclubes/novo?tipo=motoclube",
    icone: "shield",
    titulo: "Motoclube",
    subtitulo: "Cadastre o seu clube",
    soAdmin: true,
    permissao: "criarMotoclube",
    naoParaAdmin: true,
  },
  {
    id: "marketplace-fila",
    href: "/moderacao/marketplace",
    icone: "storefront",
    titulo: "Fila do Marketplace",
    subtitulo: "Anúncios para analisar e denúncias",
    soAdmin: true,
  },
];

export const itensMenuIncluirPara = (
  admin: boolean,
  lider = false,
  permissoes: readonly PermissaoOrganizador[] = [],
  marketplace = false,
): ItemMenuIncluirConfig[] =>
  ITENS_MENU_INCLUIR.filter(
    (item) =>
      !(admin && item.naoParaAdmin) &&
      (!item.soMarketplace || marketplace) &&
      (admin ||
      !item.soAdmin ||
      (lider && item.tambemLider === true) ||
      (item.permissao !== undefined && permissoes.includes(item.permissao))),
  );
