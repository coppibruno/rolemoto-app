"use client";

import { useState } from "react";
import Link from "next/link";
import {
  carimbosRotaBiker,
  iconeSelo,
  MAX_SELOS_VISIVEIS,
  numeroCarimbo,
  paradasComuns,
} from "@/lib/selos";
import type { SeloPublico } from "@/types/selo";
import styles from "../perfil-publico.module.css";

type Props = {
  selos: SeloPublico[];
};

/** Passaporte Rota Biker: um carimbo numerado por monumento visitado (check-in no local). */
const CarimbosRotaBiker = ({ selos }: Props) => {
  const carimbos = carimbosRotaBiker(selos);
  if (carimbos.length === 0) return null;
  return (
    <div className={styles.faixaSelos} aria-label="Passaporte Rota Biker">
      <span className={styles.selosRotulo}>
        Passaporte Rota Biker · {carimbos.length} {carimbos.length === 1 ? "carimbo" : "carimbos"}
      </span>
      <ul className={styles.listaSelos}>
        {carimbos.map((selo) => (
          <li key={selo.localId}>
            <Link
              href={`/locais/${selo.localId}`}
              className={`${styles.chipSelo} ${styles.chipCarimbo}`}
              title={`Rota Biker nº ${selo.rotaBikerNumero}: ${selo.nome}`}
            >
              <span className="material-symbols-outlined" aria-hidden>
                {iconeSelo(selo)}
              </span>
              <span className={styles.carimboNumero}>{numeroCarimbo(selo.rotaBikerNumero ?? 0)}</span>
              <span className={styles.chipSeloNome}>{selo.nome.replace(/\s*\(Rota Biker nº \d+\)\s*$/, "")}</span>
            </Link>
          </li>
        ))}
      </ul>
    </div>
  );
};

export const FaixaSelos = ({ selos: todos }: Props) => {
  const [expandido, setExpandido] = useState(false);
  const selos = paradasComuns(todos);
  if (todos.length === 0) return null;

  const visiveis = expandido ? selos : selos.slice(0, MAX_SELOS_VISIVEIS);
  const resto = selos.length - MAX_SELOS_VISIVEIS;

  return (
    <>
    <CarimbosRotaBiker selos={todos} />
    {selos.length === 0 ? null : (
    <div className={styles.faixaSelos} aria-label="Paradas do piloto">
      <span className={styles.selosRotulo}>Paradas</span>
      <ul className={styles.listaSelos}>
        {visiveis.map((selo) => (
          <li key={selo.localId}>
            <Link
              href={`/locais/${selo.localId}`}
              className={styles.chipSelo}
              title={selo.nome}
            >
              <span className="material-symbols-outlined" aria-hidden>
                {iconeSelo(selo)}
              </span>
              <span className={styles.chipSeloNome}>{selo.nome}</span>
            </Link>
          </li>
        ))}
      </ul>
      {resto > 0 && !expandido ? (
        <button
          type="button"
          className={styles.botaoVerSelos}
          onClick={() => setExpandido(true)}
        >
          Ver selos
        </button>
      ) : null}
    </div>
    )}
    </>
  );
};
