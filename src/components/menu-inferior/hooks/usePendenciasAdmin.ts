"use client";

import { useEffect, useState } from "react";
import { organizadoresAdminService } from "@/app/(app)/admin/organizadores/organizadores.service";
import { pedidosDonoAdminService } from "@/app/(app)/admin/pedidos-dono/pedidos-dono.service";

/** Contadores de pendências do admin, mostrados nos itens de Administração do menu Atalhos. */
export const usePendenciasAdmin = (ativo: boolean): Record<string, number> => {
  const [contagens, setContagens] = useState<Record<string, number>>({});

  useEffect(() => {
    if (!ativo) return;
    let vivo = true;
    // Organizadores e pedidos de dono são a mesma tela: um contador só. Se um falhar, vale o outro.
    void Promise.allSettled([
      organizadoresAdminService.contagem(),
      pedidosDonoAdminService.contagem(),
    ]).then((respostas) => {
      const total = respostas.reduce((n, r) => n + (r.status === "fulfilled" ? r.value.pendentes : 0), 0);
      if (vivo) setContagens(total > 0 ? { organizadores: total } : {});
    });
    return () => {
      vivo = false;
    };
  }, [ativo]);

  return contagens;
};
