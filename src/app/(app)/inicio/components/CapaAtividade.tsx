import type { ReactNode } from "react";
import { Foto } from "@/components/fotos/Foto";
import { classeFundoCapa, estiloFundoCapa } from "@/components/capa/capa-inteira";
import styles from "../inicio.module.css";

type Props = {
  fotoUrl: string | null | undefined;
  /** Selos sobre a foto (ritmo, realizado). */
  children?: ReactNode;
};

/** Capa dos cards de rolê e evento no feed: a foto aparece inteira, deitada ou em pé. */
export const CapaAtividade = ({ fotoUrl, children }: Props) => (
  <div
    className={`${styles.capaRole} ${fotoUrl ? classeFundoCapa : ""}`}
    style={fotoUrl ? estiloFundoCapa(fotoUrl) : undefined}
  >
    {fotoUrl ? <Foto src={fotoUrl} tamanho="media" alt="" /> : null}
    {children}
  </div>
);
