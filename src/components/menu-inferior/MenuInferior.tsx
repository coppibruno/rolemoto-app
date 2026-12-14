"use client";

import { useAuth } from "@/hooks/useAuth";
import { ehLiderDeClube } from "@/lib/permissao-evento";
import { ItemMenu } from "./ItemMenu";
import { BotaoIncluir } from "./BotaoIncluir";
import { ITEM_MENU_MAPA, ITENS_MENU } from "./itens-menu";
import { useItemMenuAtivo } from "./hooks/useItemMenuAtivo";
import styles from "./menu-inferior.module.css";

export const MenuInferior = () => {
  const { estaAtivo } = useItemMenuAtivo();
  const { usuario } = useAuth();
  const [inicio, explorar, incluir, meusRoles, perfil] = ITENS_MENU;
  // Liberação parcial do Mapa: ele toma o lugar do Explorar, e as telas do Explorar acendem o Mapa.
  const comMapa = usuario?.mapaLiberado === true;
  const segundo = comMapa ? ITEM_MENU_MAPA : explorar;
  const segundoAtivo = comMapa ?
    estaAtivo(ITEM_MENU_MAPA.href) || estaAtivo(explorar.href) :
    estaAtivo(explorar.href);

  return (
    <nav className={styles.nav} aria-label="Navegação principal">
      <div className={styles.inner}>
        <div className={styles.grupo}>
          <ItemMenu item={inicio} ativo={estaAtivo(inicio.href)} />
          <ItemMenu item={segundo} ativo={segundoAtivo} />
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
          <ItemMenu item={meusRoles} ativo={estaAtivo(meusRoles.href)} />
          <ItemMenu item={perfil} ativo={estaAtivo(perfil.href)} />
        </div>
      </div>
    </nav>
  );
};
