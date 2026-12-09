"use client";

import { GuardaPermissao } from "../../components/GuardaPermissao";
import { CabecalhoCriarLocal } from "./CabecalhoCriarLocal";
import { FormularioCriarLocal } from "./FormularioCriarLocal";
import { IntroPainelAdmin } from "./IntroPainelAdmin";
import styles from "../criar-local.module.css";

export const TelaCriarLocal = () => {
  return (
    <GuardaPermissao permissao="criarLocal">
      <div className={styles.tela}>
        <CabecalhoCriarLocal />
        <IntroPainelAdmin />
        <FormularioCriarLocal />
      </div>
    </GuardaPermissao>
  );
};
