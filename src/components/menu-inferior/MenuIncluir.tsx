"use client";

import type { RefObject } from "react";
import type { PermissaoOrganizador } from "@/types/organizador";
import { ItemMenuIncluir } from "./ItemMenuIncluir";
import { itensMenuIncluirPara } from "./itens-menu-incluir";
import styles from "./menu-inferior.module.css";

type Props = {
  id: string;
  aberto: boolean;
  menuRef: RefObject<HTMLDivElement | null>;
  admin?: boolean;
  lider?: boolean;
  /** SPEC 080 — permissões do organizador aprovado. */
  permissoes?: readonly PermissaoOrganizador[];
  onFechar: () => void;
};

export const MenuIncluir = ({
  id,
  aberto,
  menuRef,
  admin,
  lider,
  permissoes,
  onFechar,
}: Props) => {
  if (!aberto) return null;

  return (
    <div
      id={id}
      ref={menuRef}
      className={styles.menuIncluir}
      role="menu"
      aria-label="Incluir"
    >
      {itensMenuIncluirPara(admin === true, lider === true, permissoes).map((item) => (
        <ItemMenuIncluir
          key={item.id}
          href={item.href ?? undefined}
          icone={item.icone}
          titulo={item.titulo}
          subtitulo={item.subtitulo}
          desabilitado={item.emBreve}
          selo={item.emBreve ? "Em breve" : undefined}
          onNavigate={onFechar}
        />
      ))}
    </div>
  );
};
