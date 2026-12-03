import type { StatusRole } from "@/types/role";
import styles from "./selo-ao-vivo.module.css";

type Props = {
  status: StatusRole | undefined;
  /** Mostra "Encerrado" em tom neutro. Padrão: true. */
  mostrarEncerrado?: boolean;
  className?: string;
};

/** SPEC 071 — "AO VIVO" pulsando dentro da janela; nada quando agendado. */
export const SeloAoVivo = ({ status, mostrarEncerrado = true, className }: Props) => {
  if (status === "ao_vivo") {
    return (
      <span className={`${styles.selo} ${styles.aoVivo} ${className ?? ""}`}>
        <span className={styles.ponto} aria-hidden />
        Ao vivo
      </span>
    );
  }
  if (status === "encerrado" && mostrarEncerrado) {
    return (
      <span className={`${styles.selo} ${styles.encerrado} ${className ?? ""}`}>
        Encerrado
      </span>
    );
  }
  return null;
};
