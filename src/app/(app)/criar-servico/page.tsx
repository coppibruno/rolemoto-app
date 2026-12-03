"use client";

import { GuardaAdmin } from "../components/GuardaAdmin";
import { CabecalhoCriarLocal } from "../criar-local/components/CabecalhoCriarLocal";
import { FormularioCriarLocal } from "../criar-local/components/FormularioCriarLocal";
import { IntroPainelAdmin } from "../criar-local/components/IntroPainelAdmin";
import styles from "../criar-local/criar-local.module.css";

/** SPEC 075 SV9 — cadastro de serviço, só admin. Mesmo formulário de `/criar-local`. */
const CriarServicoPage = () => (
  <main>
    <GuardaAdmin>
      <div className={styles.tela}>
        <CabecalhoCriarLocal titulo="Criar Serviço" />
        <IntroPainelAdmin
          titulo="Cadastrar Serviço"
          subtitulo="Oficinas, lojas de peças, pneus, lava-rápido, guincho, vestuário e elétrica. Depois vincule o dono no detalhe."
        />
        <FormularioCriarLocal tipo="servico" />
      </div>
    </GuardaAdmin>
  </main>
);

export default CriarServicoPage;
