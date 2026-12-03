"use client";

import { GestaoMochilinha } from "../mochilinha/components/GestaoMochilinha";
import styles from "../perfil.module.css";

type Props = {
  /** O tipo de conta do formulário difere do salvo: o vínculo ainda é do tipo antigo. */
  tipoContaPendente: boolean;
};

/** SPEC 076 CR3 — "Mochilinha" dentro de Editar perfil, abaixo da garagem. */
export const SecaoMochilinhaPerfil = ({ tipoContaPendente }: Props) => (
  <section aria-labelledby="secao-mochilinha">
    <div className={styles.secaoCabecalho}>
      <span className={styles.secaoBarra} />
      <h2 id="secao-mochilinha" className={styles.secaoTitulo}>
        Mochilinha
      </h2>
    </div>
    {tipoContaPendente ? (
      <p role="status">Salve o perfil para gerenciar a mochilinha.</p>
    ) : (
      <div style={{ display: "flex", flexDirection: "column", gap: 16 }}>
        <p style={{ margin: 0 }}>
          As mudanças de vínculo valem na hora, sem precisar salvar o perfil.
        </p>
        <GestaoMochilinha />
      </div>
    )}
  </section>
);
