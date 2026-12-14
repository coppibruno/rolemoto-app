"use client";

import { useBuscaEndereco } from "../../feed/hooks/useBuscaEndereco";
import styles from "../mapa.module.css";

type Props = { onEscolher: (lat: number, lng: number) => void };

/** "Ir para…": cidade ou local. Reaproveita a busca do Explorar (Nominatim, restrita ao Sul). */
export const BuscaMunicipio = ({ onEscolher }: Props) => {
  const { texto, setTexto, sugestoes, buscando, concluida, buscarAgora, limpar } = useBuscaEndereco();
  return (
    <div className={styles.busca}>
      <span className="material-symbols-outlined" aria-hidden>search</span>
      <input
        type="search"
        value={texto}
        onChange={(e) => setTexto(e.target.value)}
        placeholder="Ir para…"
        aria-label="Ir para uma cidade"
        autoComplete="off"
        enterKeyHint="search"
        onKeyDown={(e) => {
          if (e.key === "Enter") {
            e.preventDefault();
            buscarAgora();
          }
        }}
      />
      {texto.trim().length >= 3 ? (
        <ul className={styles.sugestoes}>
          {buscando || !concluida ? <li className={styles.sugestaoInfo}>Buscando…</li> : null}
          {concluida && sugestoes.length === 0 ? (
            <li className={styles.sugestaoInfo}>Nenhuma cidade encontrada</li>
          ) : null}
          {sugestoes.map((s) => (
            <li key={`${s.lat},${s.lng}`}>
              {/* pointerdown: o toque é tratado antes do campo perder o foco e o teclado fechar. */}
              <button
                type="button"
                onPointerDown={(e) => {
                  e.preventDefault();
                  (document.activeElement as HTMLElement | null)?.blur();
                  onEscolher(s.lat, s.lng);
                  limpar();
                }}
              >
                {s.label}
              </button>
            </li>
          ))}
        </ul>
      ) : null}
    </div>
  );
};
