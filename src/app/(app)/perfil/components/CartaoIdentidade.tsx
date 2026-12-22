"use client";

import { FotoPerfil } from "./FotoPerfil";
import styles from "../perfil.module.css";

type Props = {
  nome: string;
  apelido: string;
  previewUrl: string;
  erroFoto?: string;
  desabilitado?: boolean;
  onSelecionarFoto: (file: File | undefined) => void;
};

export const CartaoIdentidade = ({
  nome,
  apelido,
  previewUrl,
  erroFoto,
  desabilitado,
  onSelecionarFoto,
}: Props) => {
  return (
    <section className={styles.cartao}>
      <div className={styles.cartaoGlow} />
      <FotoPerfil
        previewUrl={previewUrl}
        nome={nome}
        erro={erroFoto}
        desabilitado={desabilitado}
        onSelecionar={onSelecionarFoto}
      />
      <h1 className={styles.nomeExibicao}>{nome || "Nome completo"}</h1>
      <p className={styles.apelidoExibicao}>
        @{apelido.trim() || nome.trim().split(/\s+/)[0] || "apelido"}
      </p>
    </section>
  );
};
