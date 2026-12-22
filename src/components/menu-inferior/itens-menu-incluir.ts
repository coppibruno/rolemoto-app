import type { PermissaoOrganizador } from "@/types/organizador";

/** SPEC 093 AB5 — blocos do menu Atalhos, na ordem em que aparecem. */
export type BlocoMenuAtalhos = "topo" | "postar" | "sair" | "publicar" | "admin";

export const TITULO_BLOCO: Record<BlocoMenuAtalhos, string | null> = {
  topo: null,
  postar: "Postar",
  sair: "Sair de moto",
  publicar: "Publicar",
  admin: "Administração",
};

export const ORDEM_BLOCOS: readonly BlocoMenuAtalhos[] = [
  "topo",
  "postar",
  "sair",
  "publicar",
  "admin",
];

export type ItemMenuIncluirConfig = {
  id:
    | "marketplace-abrir"
    | "foto"
    | "story"
    | "marketplace"
    | "role"
    | "telemetria"
    | "relampago"
    | "grupo-novo"
    | "album"
    | "evento"
    | "encontro-semanal"
    | "local"
    | "servico"
    | "motoclube-novo"
    | "conquista"
    | "metricas"
    | "motoclube"
    | "marketplace-fila"
    | "afiliados"
    | "organizadores"
    | "liberacoes";
  bloco: BlocoMenuAtalhos;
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
  /** SPEC 083 — o rolê relâmpago exige conta com pelo menos 24 h. */
  contaMinima24h?: boolean;
};

export const ITENS_MENU_INCLUIR: ItemMenuIncluirConfig[] = [
  {
    id: "marketplace-abrir",
    bloco: "topo",
    href: "/marketplace",
    icone: "storefront",
    titulo: "Marketplace",
    subtitulo: "Motos, capacetes, jaquetas e peças",
    soMarketplace: true,
  },
  {
    id: "foto",
    bloco: "postar",
    href: "/perfil/fotos/nova",
    icone: "photo_camera",
    titulo: "Foto",
    subtitulo: "Poste uma foto no seu perfil",
  },
  {
    id: "story",
    bloco: "postar",
    href: "/?story=1",
    icone: "auto_stories",
    titulo: "Story",
    subtitulo: "Abre a câmera do story",
  },
  {
    id: "marketplace",
    bloco: "postar",
    href: "/marketplace/novo",
    icone: "sell",
    titulo: "Vender um item",
    subtitulo: "Moto, capacete, jaqueta, peça…",
    soMarketplace: true,
  },
  {
    id: "role",
    bloco: "sair",
    href: "/criar-role",
    icone: "two_wheeler",
    titulo: "Organizar rolê",
    subtitulo: "Comboio com partida e rota",
  },
  {
    id: "telemetria",
    bloco: "sair",
    href: "/gravar-role",
    icone: "speed",
    titulo: "Gravar meu rolê",
    subtitulo: "Grave seu passeio pelo GPS",
  },
  {
    id: "relampago",
    bloco: "sair",
    href: "/mapa?criar=relampago",
    icone: "bolt",
    titulo: "Rolê relâmpago",
    subtitulo: "Chame quem está perto, agora",
    contaMinima24h: true,
  },
  {
    id: "grupo-novo",
    bloco: "sair",
    href: "/motoclubes/novo?tipo=grupo",
    icone: "groups",
    titulo: "Grupo",
    subtitulo: "Crie um grupo com chat e avisos",
  },
  {
    id: "album",
    bloco: "publicar",
    href: "/fotos/publicar",
    icone: "photo_library",
    titulo: "Publicar álbum",
    subtitulo: "Link do álbum de um evento ou rolê",
    soAdmin: true,
    permissao: "fotografo",
  },
  {
    id: "evento",
    bloco: "publicar",
    href: "/criar-evento",
    icone: "flag",
    titulo: "Evento",
    subtitulo: "Encontro no destino fixo",
    soAdmin: true,
    tambemLider: true,
    permissao: "criarEvento",
  },
  {
    id: "encontro-semanal",
    bloco: "publicar",
    href: "/criar-evento?semanal=1",
    icone: "event_repeat",
    titulo: "Encontro semanal",
    subtitulo: "Moto point que se repete toda semana",
    soAdmin: true,
    tambemLider: true,
    permissao: "criarEvento",
  },
  {
    id: "local",
    bloco: "publicar",
    href: "/criar-local",
    icone: "location_on",
    titulo: "Local",
    subtitulo: "Café, posto, restaurante…",
    soAdmin: true,
    permissao: "criarLocal",
  },
  {
    id: "servico",
    bloco: "publicar",
    href: "/criar-servico",
    icone: "build",
    titulo: "Serviço",
    subtitulo: "Oficinas, peças, pneus e afins",
    soAdmin: true,
    permissao: "criarServico",
  },
  {
    id: "motoclube-novo",
    bloco: "publicar",
    href: "/motoclubes/novo?tipo=motoclube",
    icone: "shield",
    titulo: "Motoclube",
    subtitulo: "Cadastre o seu clube",
    soAdmin: true,
    permissao: "criarMotoclube",
    naoParaAdmin: true,
  },
  {
    id: "conquista",
    bloco: "admin",
    href: "/conquistas",
    icone: "military_tech",
    titulo: "Conquistas",
    subtitulo: "Pontos que carimbam o perfil",
    soAdmin: true,
  },
  {
    id: "metricas",
    bloco: "admin",
    href: "/metricas",
    icone: "monitoring",
    titulo: "Métricas",
    subtitulo: "Usuários e uso ao longo do tempo",
    soAdmin: true,
  },
  {
    id: "motoclube",
    bloco: "admin",
    href: "/admin/motoclubes",
    icone: "shield",
    titulo: "Motoclubes",
    subtitulo: "Cadastrar clube e definir o líder",
    soAdmin: true,
  },
  {
    id: "marketplace-fila",
    bloco: "admin",
    href: "/moderacao/marketplace",
    icone: "storefront",
    titulo: "Fila do Marketplace",
    subtitulo: "Anúncios para analisar e denúncias",
    soAdmin: true,
  },
  {
    id: "afiliados",
    bloco: "admin",
    href: "/afiliados",
    icone: "link",
    titulo: "Afiliados",
    subtitulo: "Links de convite e indicações",
    soAdmin: true,
  },
  {
    id: "organizadores",
    bloco: "admin",
    href: "/admin/organizadores",
    icone: "badge",
    titulo: "Organizadores",
    subtitulo: "Quem pode publicar e quem é dono",
    soAdmin: true,
  },
  {
    id: "liberacoes",
    bloco: "admin",
    href: "/admin/liberacoes",
    icone: "lock_open",
    titulo: "Painel completo",
    subtitulo: "Liberar números extras a donos e organizadores",
    soAdmin: true,
  },
];

/** Quem está olhando o menu. */
export type ContextoMenuAtalhos = {
  admin: boolean;
  lider?: boolean;
  /** Permissões do organizador aprovado. */
  permissoes?: readonly PermissaoOrganizador[];
  /** Permissões pedidas e ainda não decididas (SPEC 091 AP5, item 9). */
  pendentes?: readonly PermissaoOrganizador[];
  marketplace?: boolean;
  /** A conta já passou das 24 h exigidas pelo rolê relâmpago. */
  contaComMaisDe24h?: boolean;
};

/** Item pronto para desenhar: `motivoBloqueio` desabilita e explica. */
export type ItemMenuAtalhos = ItemMenuIncluirConfig & {
  motivoBloqueio?: string;
  selo?: string;
};

export const MOTIVO_AGUARDANDO = "aguardando aprovação";
export const MOTIVO_CONTA_NOVA = "Disponível 24 h depois do cadastro";

export const itensMenuIncluirPara = (ctx: ContextoMenuAtalhos): ItemMenuAtalhos[] => {
  const permissoes = ctx.permissoes ?? [];
  const pendentes = ctx.pendentes ?? [];
  const resultado: ItemMenuAtalhos[] = [];
  for (const item of ITENS_MENU_INCLUIR) {
    if (ctx.admin && item.naoParaAdmin) continue;
    if (item.soMarketplace && !ctx.marketplace) continue;
    const libera =
      ctx.admin ||
      !item.soAdmin ||
      (ctx.lider === true && item.tambemLider === true) ||
      (item.permissao !== undefined && permissoes.includes(item.permissao));
    if (libera) {
      if (item.contaMinima24h && ctx.contaComMaisDe24h === false) {
        resultado.push({ ...item, motivoBloqueio: MOTIVO_CONTA_NOVA, selo: "em 24 h" });
      } else {
        resultado.push(item);
      }
      continue;
    }
    // Pediu e ainda não foi aprovado: o item aparece apagado, com o motivo.
    if (item.bloco === "publicar" && item.permissao !== undefined && pendentes.includes(item.permissao)) {
      resultado.push({ ...item, motivoBloqueio: MOTIVO_AGUARDANDO, selo: MOTIVO_AGUARDANDO });
    }
  }
  return resultado;
};

/** Agrupa na ordem dos blocos, sem blocos vazios (Publicar some para quem não tem papel). */
export const blocosMenuAtalhos = (
  itens: readonly ItemMenuAtalhos[],
): { bloco: BlocoMenuAtalhos; titulo: string | null; itens: ItemMenuAtalhos[] }[] =>
  ORDEM_BLOCOS.map((bloco) => ({
    bloco,
    titulo: TITULO_BLOCO[bloco],
    itens: itens.filter((i) => i.bloco === bloco),
  })).filter((b) => b.itens.length > 0);

/** Permissões ainda pedidas, para os itens desabilitados (pendente legado = evento). */
export const permissoesPendentesDe = (
  org:
    | { status: string; permissoes: readonly PermissaoOrganizador[]; pedePermissoes?: readonly PermissaoOrganizador[] }
    | null
    | undefined,
): PermissaoOrganizador[] => {
  if (!org) return [];
  if (org.status === "pendente") {
    return org.pedePermissoes && org.pedePermissoes.length > 0 ? [...org.pedePermissoes] : ["criarEvento"];
  }
  if (org.status === "aprovado") {
    return (org.pedePermissoes ?? []).filter((p) => !org.permissoes.includes(p));
  }
  return [];
};
