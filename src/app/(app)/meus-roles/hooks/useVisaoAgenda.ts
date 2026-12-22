"use client";

import { useCallback, useEffect, useState } from "react";
import { usePathname, useRouter, useSearchParams } from "next/navigation";

export type VisaoAgenda = "agenda" | "organizo" | "cupons";

export const VISOES_AGENDA: readonly VisaoAgenda[] = ["agenda", "organizo", "cupons"];

const lerVisao = (bruto: string | null): VisaoAgenda | null =>
  bruto && (VISOES_AGENDA as readonly string[]).includes(bruto) ? (bruto as VisaoAgenda) : null;

/** SPEC 091 AP9 — pílula ativa da Agenda, guardada em `?visao=` para o voltar do Android. */
export const useVisaoAgenda = () => {
  const searchParams = useSearchParams();
  const router = useRouter();
  const pathname = usePathname();
  const daUrl = lerVisao(searchParams.get("visao"));
  const [visao, setVisaoEstado] = useState<VisaoAgenda>(daUrl ?? "agenda");

  useEffect(() => {
    setVisaoEstado(daUrl ?? "agenda");
  }, [daUrl]);

  const setVisao = useCallback(
    (proxima: VisaoAgenda) => {
      setVisaoEstado(proxima);
      const params = new URLSearchParams(searchParams.toString());
      if (proxima === "agenda") params.delete("visao");
      else params.set("visao", proxima);
      const qs = params.toString();
      router.replace(qs ? `${pathname}?${qs}` : pathname, { scroll: false });
    },
    [pathname, router, searchParams],
  );

  return { visao, setVisao };
};
