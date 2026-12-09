"use client";

import Link from "next/link";
import type { Usuario } from "@/types/user";
import styles from "../../mochilinha/mochilinha.module.css";

type Props = {
  usuario: Usuario;
};

/** SPEC 080 Q11 — entrada de `/perfil/organizador` nas ações do perfil. */
export const LinkOrganizador = ({ usuario }: Props) => {
  const status = usuario.organizador?.status;
  const texto =
    status === "aprovado"
      ? "Organizador — o que posso publicar"
      : status === "pendente"
        ? "Organizador — pedido em análise"
        : "Sou organizador de eventos / empresa";
  return (
    <Link href="/perfil/organizador" className={styles.linkMochilinha}>
      <span className="material-symbols-outlined" aria-hidden>
        storefront
      </span>
      {texto}
    </Link>
  );
};
