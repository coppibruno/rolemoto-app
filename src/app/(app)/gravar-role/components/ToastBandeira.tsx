"use client";

import { MiniaturaBandeira } from "@/components/bandeiras/MiniaturaBandeira";
import { fraseBandeirasNovas } from "@/lib/bandeiras/imagem";
import type { BandeiraNova } from "@/types/bandeira";
import styles from "./toast-conquista.module.css";

type Props = {
  bandeiras: BandeiraNova[];
};

const MAX_BANDEIRAS_NO_AVISO = 3;

/** SPEC 090 Q8 — "🎉 Nova bandeira: Santa Catarina!" depois de salvar a gravação. */
export const ToastBandeira = ({ bandeiras }: Props) => {
  if (bandeiras.length === 0) return null;
  const visiveis = [
    ...bandeiras.filter((b) => b.tipo === "estado"),
    ...bandeiras.filter((b) => b.tipo === "pais"),
  ].slice(0, MAX_BANDEIRAS_NO_AVISO);

  return (
    <div className={styles.toast} role="status" aria-live="polite">
      <span className={styles.bandeirasToast}>
        {visiveis.map((b) => (
          <MiniaturaBandeira key={`${b.tipo}:${b.codigo}`} codigo={b.codigo} nome={b.nome} altura={30} />
        ))}
      </span>
      <ul className={styles.frases}>
        <li>{fraseBandeirasNovas(bandeiras)}</li>
      </ul>
    </div>
  );
};
