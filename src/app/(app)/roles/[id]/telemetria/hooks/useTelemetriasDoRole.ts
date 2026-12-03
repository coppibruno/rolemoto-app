"use client";

import { useEffect, useState } from "react";
import { useAuth } from "@/hooks/useAuth";
import type { RoleTelemetria } from "@/types/role-telemetria";
import { telemetriaRoleService } from "../services/telemetria-role.service";

export const useTelemetriasDoRole = (roleId: string) => {
  const { firebaseUser } = useAuth();
  const uid = firebaseUser?.uid;
  const [itens, setItens] = useState<RoleTelemetria[]>([]);
  const [carregando, setCarregando] = useState(true);
  const [erro, setErro] = useState(false);

  useEffect(() => {
    if (!uid) return;
    let cancelado = false;
    setCarregando(true);
    telemetriaRoleService
      .listarMinhasDoRole(roleId)
      .then((lista) => {
        if (!cancelado) {
          setItens(lista);
          setErro(false);
        }
      })
      .catch(() => {
        if (!cancelado) setErro(true);
      })
      .finally(() => {
        if (!cancelado) setCarregando(false);
      });
    return () => {
      cancelado = true;
    };
  }, [roleId, uid]);

  return { itens, carregando, erro };
};
