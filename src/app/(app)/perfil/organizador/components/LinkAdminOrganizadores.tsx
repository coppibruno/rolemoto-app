"use client";

import { useEffect, useState } from "react";
import Link from "next/link";
import { organizadoresAdminService } from "@/app/(app)/admin/organizadores/organizadores.service";

/** SPEC 080 Q7 — no perfil do admin, abaixo de Motoclubes, com o total de pendentes. */
export const LinkAdminOrganizadores = () => {
  const [pendentes, setPendentes] = useState<number | null>(null);

  useEffect(() => {
    let ativo = true;
    organizadoresAdminService
      .contagem()
      .then((r) => {
        if (ativo) setPendentes(r.pendentes);
      })
      .catch(() => undefined);
    return () => {
      ativo = false;
    };
  }, []);

  return (
    <Link href="/admin/organizadores">
      Organizadores — aprovação (admin)
      {pendentes ? ` · ${pendentes} pendente${pendentes > 1 ? "s" : ""}` : ""}
    </Link>
  );
};
