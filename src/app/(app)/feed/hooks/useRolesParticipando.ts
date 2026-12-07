"use client";

import { useEffect, useState } from "react";
import type { MeuRoleItem } from "@/types/meus-roles";
import { meusRolesService } from "@/app/(app)/meus-roles/services/meus-roles.service";

/** Rolês ainda por acontecer em que o piloto está dentro (confirmado ou líder). */
export const contarRolesParticipando = (itens: MeuRoleItem[]): number =>
  itens.filter((item) => item.status === "confirmado" || item.status === "lider")
    .length;

export const useRolesParticipando = (ativo: boolean) => {
  const [total, setTotal] = useState(0);

  useEffect(() => {
    if (!ativo) return;
    let cancelado = false;

    meusRolesService
      .listar()
      .then((payload) => {
        if (!cancelado) setTotal(contarRolesParticipando(payload.itens));
      })
      .catch(() => {
        if (!cancelado) setTotal(0);
      });

    return () => {
      cancelado = true;
    };
  }, [ativo]);

  return total;
};
