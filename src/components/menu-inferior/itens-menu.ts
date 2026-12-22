export type ItemMenuConfig = {
  href: "/" | "/explorar" | "/meus-roles" | "/atalhos" | "/perfil";
  label: string;
  icone: "home" | "explore" | "event" | "apps" | "account_circle";
  ariaLabel: string;
  tipo: "lateral" | "fab";
};

/** SPEC 093 AB5 — menu fixo para todos: Início · Explorar · Atalhos · Agenda · Perfil. */
export const ITENS_MENU: readonly [
  ItemMenuConfig,
  ItemMenuConfig,
  ItemMenuConfig,
  ItemMenuConfig,
  ItemMenuConfig,
] = [
  {
    href: "/",
    label: "Início",
    icone: "home",
    ariaLabel: "Início, feed dos amigos",
    tipo: "lateral",
  },
  {
    href: "/explorar",
    label: "Explorar",
    icone: "explore",
    ariaLabel: "Explorar rolês, eventos e locais",
    tipo: "lateral",
  },
  {
    href: "/atalhos",
    label: "Atalhos",
    icone: "apps",
    ariaLabel: "Atalhos",
    tipo: "fab",
  },
  {
    href: "/meus-roles",
    label: "Agenda",
    icone: "event",
    ariaLabel: "Agenda",
    tipo: "lateral",
  },
  {
    href: "/perfil",
    label: "Perfil",
    icone: "account_circle",
    ariaLabel: "Perfil",
    tipo: "lateral",
  },
];
