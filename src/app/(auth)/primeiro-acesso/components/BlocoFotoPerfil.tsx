"use client";

import { Foto } from "@/components/fotos/Foto";
import { EscolhaCameraGaleria } from "@/components/fotos/EscolhaCameraGaleria";
import { COPY } from "../constants";
import styles from "../primeiro-acesso.module.css";

type Props = {
  previewUrl: string;
  nome: string;
  erro?: string;
  desabilitado?: boolean;
  onSelecionar: (file: File | undefined) => void;
};

export const BlocoFotoPerfil = ({
  previewUrl,
  nome,
  erro,
  desabilitado,
  onSelecionar,
}: Props) => {

  return (
    <section className={styles.fotoBloco}>
      <span className={styles.avatar} aria-hidden={previewUrl ? undefined : true}>
        {previewUrl ? (
          <Foto
            src={previewUrl}
            tamanho="media"
            alt={nome ? `Foto de ${nome}` : "Foto de perfil"}
            className={styles.avatarImg}
            referrerPolicy="no-referrer"
          />
        ) : (
          <span className={`material-symbols-outlined ${styles.avatarPlaceholder}`} aria-hidden>
            add_a_photo
          </span>
        )}
      </span>

      <EscolhaCameraGaleria
        camera="user"
        compacto
        rotuloDe="de perfil"
        desabilitado={desabilitado}
        onArquivos={(arquivos) => onSelecionar(arquivos[0])}
      />
      {previewUrl ? null : <span className={styles.opcional}>{COPY.fotoOpcional}</span>}

      {erro ? (
        <p id="foto-erro" className={styles.erroCampo} role="alert">
          {erro}
        </p>
      ) : null}
    </section>
  );
};
