"use client";

import { useAuth } from "@/hooks/useAuth";
import { ehLiderDeClube } from "@/lib/permissao-evento";
import { ItemMenu } from "./ItemMenu";
import { ItemPerfilMenu } from "./ItemPerfilMenu";
import { BotaoIncluir } from "./BotaoIncluir";
import { ITEM_MENU_MARKETPLACE, ITENS_MENU } from "./itens-menu";
import { useItemMenuAtivo } from "./hooks/useItemMenuAtivo";
import styles from "./menu-inferior.module.css";

export const MenuInferior = () => {
  const { estaAtivo } = useItemMenuAtivo();
  const { usuario } = useAuth();
  const [inicio, explorar, incluir, meusRoles, perfil] = ITENS_MENU;
  // Com o Marketplace liberado ele ocupa o lugar de "Meus Rolês", que passa a abrir pelo Perfil.
  const comMarketplace = usuario?.marketplaceLiberado === true;

  return (
    <nav className={styles.nav} aria-label="Navegação principal">
      <div className={styles.inner}>
        <div className={styles.grupo}>
          <ItemMenu item={inicio} ativo={estaAtivo(inicio.href)} />
          <ItemMenu item={explorar} ativo={estaAtivo(explorar.href)} />
        </div>
        <BotaoIncluir
          item={incluir}
          destacado={estaAtivo(incluir.href)}
          admin={usuario?.admin === true}
          lider={ehLiderDeClube(usuario)}
          permissoes={
            usuario?.organizador?.status === "aprovado" ? usuario.organizador.permissoes : []
          }
        />
        <div className={styles.grupo}>
          {comMarketplace ? (
            <ItemMenu item={ITEM_MENU_MARKETPLACE} ativo={estaAtivo(ITEM_MENU_MARKETPLACE.href)} />
          ) : (
            <ItemMenu item={meusRoles} ativo={estaAtivo(meusRoles.href)} />
          )}
          <ItemPerfilMenu
            item={perfil}
            ativo={estaAtivo(perfil.href) || (comMarketplace && estaAtivo(meusRoles.href))}
          />
        </div>
      </div>
    </nav>
  );
};
