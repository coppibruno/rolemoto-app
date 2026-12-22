"use client";

import type { VisaoAgenda } from "../hooks/useVisaoAgenda";
import styles from "../meus-roles.module.css";

type Props = {
  visao: VisaoAgenda;
  /** A pílula Organizo só aparece para quem tem papel (SPEC 091 AP12). */
  mostrarOrganizo: boolean;
  onSelecionar: (visao: VisaoAgenda) => void;
};

const PILULAS: { id: VisaoAgenda; rotulo: string; icone: string }[] = [
  { id: "agenda", rotulo: "Agenda", icone: "event" },
  { id: "organizo", rotulo: "Organizo", icone: "flag" },
  { id: "cupons", rotulo: "Cupons", icone: "local_offer" },
];

export const PilulasAgenda = ({ visao, mostrarOrganizo, onSelecionar }: Props) => {
  const pilulas = PILULAS.filter((p) => p.id !== "organizo" || mostrarOrganizo);
  return (
    <div className={styles.pilulasAgenda} role="tablist" aria-label="Visão da agenda">
      {pilulas.map((p) => (
        <button
          key={p.id}
          type="button"
          role="tab"
          aria-selected={visao === p.id}
          className={
            visao === p.id ? `${styles.pilulaAgenda} ${styles.pilulaAgendaAtiva}` : styles.pilulaAgenda
          }
          onClick={() => onSelecionar(p.id)}
        >
          <span className="material-symbols-outlined" aria-hidden>
            {p.icone}
          </span>
          {p.rotulo}
        </button>
      ))}
    </div>
  );
};
