import { ROTULO_ESTADO, type EstadoAnuncio } from "@/types/marketplace";
import styles from "../marketplace.module.css";

const CLASSE: Partial<Record<EstadoAnuncio, string>> = {
  reservado: "",
  vendido: styles.tarjaVendido,
  em_analise: styles.tarjaAnalise,
  recusado: styles.tarjaRecusado,
  pausado: styles.tarjaNeutra,
  expirado: styles.tarjaNeutra,
};

/** Tarja sobre a capa. Ativo não tem tarja. */
export const TarjaEstado = ({ estado }: { estado: EstadoAnuncio | "removido" }) => {
  if (estado === "ativo") return null;
  if (estado === "removido") {
    return <span className={`${styles.tarja} ${styles.tarjaNeutra}`}>Removido</span>;
  }
  return <span className={`${styles.tarja} ${CLASSE[estado] ?? ""}`}>{ROTULO_ESTADO[estado]}</span>;
};
