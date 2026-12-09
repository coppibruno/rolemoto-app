"use client";

import { useEffect } from "react";
import { useRouter } from "next/navigation";
import { useAuth } from "@/hooks/useAuth";
import { temPermissao } from "@/lib/organizador";
import type { PermissaoOrganizador } from "@/types/organizador";

type Props = {
  permissao: PermissaoOrganizador;
  children: React.ReactNode;
};

/** SPEC 080 — admin, ou organizador aprovado com a permissão. */
export const GuardaPermissao = ({ permissao, children }: Props) => {
  const router = useRouter();
  const { usuario } = useAuth();
  const pode = temPermissao(usuario, permissao);

  useEffect(() => {
    if (usuario && !pode) {
      router.replace("/");
    }
  }, [usuario, pode, router]);

  if (!usuario || !pode) {
    return null;
  }

  return <>{children}</>;
};
