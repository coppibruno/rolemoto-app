"use client";

import type { RefObject } from "react";
import { PRAZO_APROVACAO } from "@/lib/organizador";
import { usePendenciasAdmin } from "./hooks/usePendenciasAdmin";
import { ItemMenuIncluir } from "./ItemMenuIncluir";
import {
  blocosMenuAtalhos,
  itensMenuIncluirPara,
  MOTIVO_AGUARDANDO,
  type ContextoMenuAtalhos,
} from "./itens-menu-incluir";
import styles from "./menu-inferior.module.css";

type Props = {
  id: string;
  aberto: boolean;
  menuRef: RefObject<HTMLDivElement | null>;
  contexto: ContextoMenuAtalhos;
  onFechar: () => void;
};

/** SPEC 093 AB5 — menu Atalhos, dividido por intenção. */
export const MenuIncluir = ({ id, aberto, menuRef, contexto, onFechar }: Props) => {
  const pendencias = usePendenciasAdmin(aberto && contexto.admin);
  if (!aberto) return null;
  const blocos = blocosMenuAtalhos(itensMenuIncluirPara(contexto));

  return (
    <div
      id={id}
      ref={menuRef}
      className={styles.menuIncluir}
      role="menu"
      aria-label="Atalhos"
    >
      <div className={styles.menuCorpo}>
        {blocos.map((bloco) => (
          <div key={bloco.bloco} role="group" aria-label={bloco.titulo ?? "Marketplace"}>
            {bloco.titulo ? <p className={styles.menuBlocoTitulo}>{bloco.titulo}</p> : null}
            {bloco.itens.map((item) => (
              <ItemMenuIncluir
                key={item.id}
                href={item.href ?? undefined}
                icone={item.icone}
                titulo={item.titulo}
                subtitulo={
                  item.motivoBloqueio === MOTIVO_AGUARDANDO ? PRAZO_APROVACAO : item.motivoBloqueio ?? item.subtitulo
                }
                desabilitado={item.emBreve || Boolean(item.motivoBloqueio)}
                selo={
                  item.selo ??
                  (pendencias[item.id]
                    ? `${pendencias[item.id]} pendente${pendencias[item.id] > 1 ? "s" : ""}`
                    : item.emBreve
                      ? "Em breve"
                      : undefined)
                }
                onNavigate={onFechar}
              />
            ))}
          </div>
        ))}
      </div>
    </div>
  );
};
