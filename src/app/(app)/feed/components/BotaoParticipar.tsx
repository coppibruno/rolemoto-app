"use client";

import Link from "next/link";
import { useAuth } from "@/hooks/useAuth";
import type { AcessoRole } from "@/types/role";
import { participacaoService } from "@/app/(app)/roles/[id]/participar/services/participacao.service";
import { pedirPermissaoERegistrar } from "@/app/(app)/hooks/useRegistroFcm";
import styles from "../feed.module.css";

type Props = {
  id: string;
  criadorId: string;
  acesso: AcessoRole;
  participacao?: "confirmado" | "pendente" | null;
};

export const BotaoParticipar = ({ id, criadorId, acesso, participacao }: Props) => {
  const { firebaseUser, usuario } = useAuth();
  const souLider = firebaseUser?.uid === criadorId;

  if (souLider) {
    return (
      <Link href={`/roles/${id}/gerenciar`} className={styles.botaoParticipar}>
        <span className="material-symbols-outlined">how_to_reg</span>
        Gerenciar rolê
      </Link>
    );
  }

  if (participacao) {
    const confirmado = participacao === "confirmado";
    return (
      <Link href={`/roles/${id}/participar`} className={styles.botaoParticipar}>
        <span className="material-symbols-outlined">
          {confirmado ? "check_circle" : "hourglass_top"}
        </span>
        {confirmado ? "Você está dentro" : "Pedido enviado"}
      </Link>
    );
  }

  return (
    <Link
      href={`/roles/${id}/participar`}
      className={styles.botaoParticipar}
      onClick={() => {
        if (usuario && !usuario.admin) participacaoService.entrarNoToque(id);
        void pedirPermissaoERegistrar();
      }}
    >
      <span className="material-symbols-outlined">two_wheeler</span>
      {acesso === "aberto" ? "Entrar" : "Pedir vaga"}
    </Link>
  );
};
