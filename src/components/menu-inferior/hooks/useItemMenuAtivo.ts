"use client";

import { usePathname } from "next/navigation";
import type { ItemMenuConfig } from "../itens-menu";

export const useItemMenuAtivo = () => {
  const pathname = usePathname();

  const estaAtivo = (href: ItemMenuConfig["href"]) => {
    if (href === "/") {
      return pathname === "/" || Boolean(pathname?.startsWith("/atividades"));
    }
    if (href === "/explorar") {
      return (
        pathname === "/explorar" ||
        Boolean(pathname?.startsWith("/explorar/")) ||
        Boolean(pathname?.startsWith("/roles")) ||
        Boolean(pathname?.startsWith("/eventos")) ||
        Boolean(pathname?.startsWith("/locais")) ||
        Boolean(pathname?.startsWith("/servicos")) ||
        Boolean(pathname?.startsWith("/sugestoes-locais")) ||
        Boolean(pathname?.startsWith("/sugestoes-eventos"))
      );
    }
    if (pathname === "/mapa") {
      return false; // o Mapa é uma sobreposição: nenhum item do menu acende
    }
    if (href === "/atalhos") {
      return (
        pathname === "/criar-role" ||
        Boolean(pathname?.startsWith("/criar-role/")) ||
        pathname === "/criar-evento" ||
        Boolean(pathname?.startsWith("/criar-evento/")) ||
        pathname === "/criar-local" ||
        Boolean(pathname?.startsWith("/criar-local/")) ||
        pathname === "/criar-servico" ||
        pathname === "/conquistas" ||
        pathname === "/gravar-role" ||
        pathname === "/fotos/publicar" ||
        pathname === "/marketplace/novo" ||
        Boolean(pathname?.startsWith("/telemetria"))
      );
    }
    // O ranking e as conquistas do piloto abrem pelo Perfil (SPEC 093 AB10).
    if (href === "/perfil" && (pathname === "/ranking" || pathname?.startsWith("/ranking/"))) {
      return true;
    }
    return pathname === href || Boolean(pathname?.startsWith(`${href}/`));
  };

  return { estaAtivo };
};
