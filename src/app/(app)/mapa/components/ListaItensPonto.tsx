"use client";

import { COR_TIPO, ICONE_TIPO, ROTULO_TIPO, type PinoMapa } from "@/lib/mapa/tipos";
import styles from "../mapa.module.css";

type Props = {
  pinos: PinoMapa[];
  onEscolher: (pino: PinoMapa) => void;
  onFechar: () => void;
};

/** Itens no mesmo ponto (Q20): bottom sheet, cada item abre o próprio card. */
export const ListaItensPonto = ({ pinos, onEscolher, onFechar }: Props) => (
  <aside className={styles.lista} aria-label="Itens neste ponto" data-card-mapa>
    <div className={styles.listaCabeca}>
      <h2 className={styles.listaTitulo}>{pinos.length} itens neste ponto</h2>
      <button type="button" className={styles.cardFechar} onClick={onFechar} aria-label="Fechar lista">
        <span className="material-symbols-outlined" aria-hidden>close</span>
      </button>
    </div>
    <ul className={styles.listaItens}>
      {pinos.map((p) => (
        <li key={`${p.tipo}-${p.id}`}>
          <button type="button" className={styles.listaItem} onClick={() => onEscolher(p)}>
            <span className="material-symbols-outlined" style={{ color: COR_TIPO[p.tipo] }} aria-hidden>
              {ICONE_TIPO[p.tipo]}
            </span>
            <span className={styles.listaTexto}>
              <strong>{p.titulo}</strong>
              <small>{ROTULO_TIPO[p.tipo].replace(/s$/, "")}</small>
            </span>
          </button>
        </li>
      ))}
    </ul>
  </aside>
);
