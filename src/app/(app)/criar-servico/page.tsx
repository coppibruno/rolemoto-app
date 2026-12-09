"use client";

import { GuardaPermissao } from "../components/GuardaPermissao";
import { CabecalhoCriarLocal } from "../criar-local/components/CabecalhoCriarLocal";
import { FormularioCriarLocal } from "../criar-local/components/FormularioCriarLocal";
import { IntroPainelAdmin } from "../criar-local/components/IntroPainelAdmin";
import styles from "../criar-local/criar-local.module.css";

/** SPEC 075 SV9 — cadastro de serviço (admin ou organizador, SPEC 080). Mesmo formulário de `/criar-local`. */
const CriarServicoPage = () => (
  <main>
    <GuardaPermissao permissao="criarServico">
      <div className={styles.tela}>
        <CabecalhoCriarLocal titulo="Criar Serviço" />
        <IntroPainelAdmin
          titulo="Cadastrar Serviço"
          subtitulo="Oficinas, lojas de peças, pneus, lava-rápido, guincho, vestuário e elétrica."
        />
        <FormularioCriarLocal tipo="servico" />
      </div>
    </GuardaPermissao>
  </main>
);

export default CriarServicoPage;
