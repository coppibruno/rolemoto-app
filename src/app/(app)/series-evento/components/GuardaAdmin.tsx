"use client";

import { useEffect, type ReactNode } from "react";
import { useRouter } from "next/navigation";
import { useAuth } from "@/hooks/useAuth";
import { podeCriarEvento } from "@/lib/permissao-evento";

type Props = {
  children: ReactNode;
};

/** Encontros semanais: admin vê todos; o líder de motoclube, os do clube (a API filtra). */
export const GuardaAdmin = ({ children }: Props) => {
  const router = useRouter();
  const { usuario } = useAuth();
  const admin = podeCriarEvento(usuario);

  useEffect(() => {
    if (usuario && !admin) {
      router.replace("/");
    }
  }, [usuario, admin, router]);

  if (!usuario || !admin) {
    return null;
  }

  return children;
};
