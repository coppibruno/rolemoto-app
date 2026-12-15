"use client";

import { useMenuIncluir } from "./hooks/useMenuIncluir";
import { ItemMenuIncluir } from "./ItemMenuIncluir";
import type { ItemMenuConfig } from "./itens-menu";
import styles from "./menu-inferior.module.css";

type Props = {
  item: ItemMenuConfig;
  ativo: boolean;
};

/** Perfil abre duas opções: Meu perfil e Meus rolês. */
export const ItemPerfilMenu = ({ item, ativo }: Props) => {
  const menu = useMenuIncluir();

  return (
    <>
      {menu.aberto ? (
        <button
          type="button"
          className={styles.menuBackdrop}
          aria-label="Fechar menu"
          onClick={menu.fechar}
        />
      ) : null}
      <div className={styles.perfilSlot}>
        {menu.aberto ? (
          <div
            id={menu.menuId}
            ref={menu.menuRef}
            className={`${styles.menuIncluir} ${styles.menuPerfil}`}
            role="menu"
            aria-label="Perfil"
          >
            <ItemMenuIncluir
              href="/perfil"
              icone="account_circle"
              titulo="Meu perfil"
              subtitulo="Seus dados, ajustes e conquistas"
              onNavigate={menu.fechar}
            />
            <ItemMenuIncluir
              href="/meus-roles"
              icone="sports_score"
              titulo="Meus rolês"
              subtitulo="Rolês em que você está dentro"
              onNavigate={menu.fechar}
            />
          </div>
        ) : null}
        <button
          type="button"
          ref={menu.botaoRef}
          className={`${styles.item} ${styles.itemBotao} ${ativo ? styles.itemAtivo : ""}`}
          aria-label="Perfil e meus rolês"
          aria-haspopup="menu"
          aria-expanded={menu.aberto}
          aria-controls={menu.menuId}
          onClick={menu.alternar}
        >
          <span className={`material-symbols-outlined ${styles.icone}`}>{item.icone}</span>
          <span className={styles.label}>{item.label}</span>
        </button>
      </div>
    </>
  );
};
