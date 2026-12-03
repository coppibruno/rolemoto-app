"use client";

import { useEffect, useState } from "react";
import { useRouter } from "next/navigation";
import { ApiError } from "@/lib/api";
import type { LocalDetalhe, TipoLocal } from "@/types/local";
import { servicosService } from "@/app/(app)/servicos/services/servicos.service";
import { DETALHE_ERRO } from "@/app/(app)/servicos/constants";
import { ERRO_CARREGAR } from "../constants";
import { localDetalheService } from "../services/local-detalhe.service";

/**
 * Link antigo `/locais/{id}` de uma oficina (hoje serviço, SPEC 075) dá 404
 * em `GET /locais/:id`: confere em `/servicos/:id` e troca a rota.
 */
const buscarLocalOuRedirecionar = async (
  id: string,
  redirecionar: (href: string) => void,
): Promise<LocalDetalhe | null> => {
  try {
    return await localDetalheService.buscar(id);
  } catch (e) {
    if (!(e instanceof ApiError) || e.status !== 404) throw e;
    const servico = await servicosService.buscar(id).catch(() => null);
    if (!servico) throw e;
    redirecionar(`/servicos/${encodeURIComponent(id)}`);
    return null;
  }
};

export const useDetalheLocal = (id: string, tipo: TipoLocal = "local") => {
  const router = useRouter();
  const [local, setLocal] = useState<LocalDetalhe | null>(null);
  const [carregando, setCarregando] = useState(true);
  const [erro, setErro] = useState<string | null>(null);

  useEffect(() => {
    let cancelado = false;
    setCarregando(true);
    setErro(null);

    const pedido =
      tipo === "servico"
        ? servicosService.buscar(id)
        : buscarLocalOuRedirecionar(id, (href) => router.replace(href));

    pedido
      .then((dados) => {
        if (!cancelado && dados) setLocal(dados);
      })
      .catch((e) => {
        if (cancelado) return;
        setLocal(null);
        const padrao = tipo === "servico" ? DETALHE_ERRO : ERRO_CARREGAR;
        setErro(e instanceof ApiError ? e.message : padrao);
      })
      .finally(() => {
        if (!cancelado) setCarregando(false);
      });

    return () => {
      cancelado = true;
    };
  }, [id, tipo, router]);

  return { local, carregando, erro };
};
