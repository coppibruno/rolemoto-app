"use client";

import Link from "next/link";
import type { Usuario } from "@/types/user";
import { CartaoPiloto } from "../[uid]/components/CartaoPiloto";
import { AbasConteudoPerfil } from "./AbasConteudoPerfil";
import { AtalhoPapel } from "./AtalhoPapel";
import { CardCompletarPerfil } from "./CardCompletarPerfil";
import { FaixaMeusPontos } from "./FaixaMeusPontos";
import { GradeFotos } from "./GradeFotos";
import { ListaAlbunsAutor } from "./ListaAlbunsAutor";
import { CardOrganizadorPendente } from "@/components/organizador/CardOrganizadorPendente";
import styles from "../perfil.module.css";

type Props = {
  usuario: Usuario;
  onEditar: () => void;
};

export const VisaoPerfil = ({ usuario, onEditar }: Props) => {
  const apelido = usuario.apelido.trim() || usuario.nome.trim().split(/\s+/)[0] || "";

  return (
    <div className={styles.visao}>
      <div className={styles.topoPerfil}>
        <Link href="/perfil/configuracoes" className={styles.botaoConfiguracoes}>
          <span className="material-symbols-outlined" aria-hidden>
            settings
          </span>
          Configurações
        </Link>
      </div>
      <CartaoPiloto
        perfil={{
          ...usuario,
          apelido,
          selos: usuario.selos ?? [],
          organizador: usuario.organizador?.status === "aprovado" ? usuario.organizador : null,
        }}
        proprio
      />
      <button type="button" className={styles.botaoEditar} onClick={onEditar}>
        <span className="material-symbols-outlined" aria-hidden>
          edit
        </span>
        Editar perfil
      </button>
      <AtalhoPapel usuario={usuario} />
      <CardOrganizadorPendente />
      <AbasConteudoPerfil
        fotos={<GradeFotos uid={usuario.uid} propria />}
        albuns={
          usuario.organizador?.status === "aprovado" &&
          usuario.organizador.permissoes.includes("fotografo") ? (
            <ListaAlbunsAutor uid={usuario.uid} propria />
          ) : undefined
        }
      />
      <div className={styles.acoes}>
        <CardCompletarPerfil usuario={usuario} onCompletar={onEditar} />
        <FaixaMeusPontos locais={usuario.locaisComoDono ?? []} />
      </div>
    </div>
  );
};
