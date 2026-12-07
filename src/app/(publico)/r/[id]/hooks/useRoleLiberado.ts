"use client";

import { useEffect, useState } from "react";
import { useAuth } from "@/hooks/useAuth";
import { api } from "@/lib/api";
import type { RoleDetalhe } from "@/types/role";
import type { RolePublico } from "@/types/role-publico";

/**
 * O convite público de rolê fechado chega sem hora e sem ponto de encontro.
 * Quem está logado e já pode ver (líder, aceito, admin) recebe tudo do
 * `GET /roles/:id`, que decide pelo token.
 */
export const useRoleLiberado = (role: RolePublico): RolePublico => {
  const { firebaseUser, loading } = useAuth();
  const [liberado, setLiberado] = useState<RolePublico | null>(null);

  useEffect(() => {
    if (!role.saidaOculta || loading || !firebaseUser) return;
    let ativo = true;
    api<RoleDetalhe>(`/roles/${encodeURIComponent(role.id)}`)
      .then((detalhe) => {
        if (!ativo || detalhe.saidaOculta || !detalhe.localSaida) return;
        setLiberado({
          ...role,
          saidaOculta: false,
          dataHoraSaida: detalhe.dataHoraSaida,
          localSaidaNome: detalhe.localSaida.nome ?? "",
          localSaidaEndereco: detalhe.localSaida.endereco,
          localSaidaLat: detalhe.localSaida.lat,
          localSaidaLng: detalhe.localSaida.lng,
        });
      })
      .catch(() => undefined);
    return () => {
      ativo = false;
    };
  }, [firebaseUser, loading, role]);

  return liberado ?? role;
};
