"use client";

import { useEffect, useState } from "react";
import { ApiError } from "@/lib/api";
import type { EventosOrganizados } from "@/types/evento-organizado";
import { meusEventosService } from "../services/meus-eventos.service";

export const useEventosOrganizados = () => {
  const [dados, setDados] = useState<EventosOrganizados | null>(null);
  const [erro, setErro] = useState<string | null>(null);

  useEffect(() => {
    let ativo = true;
    meusEventosService
      .organizados()
      .then((r) => {
        if (ativo) setDados(r);
      })
      .catch((e) => {
        if (ativo) setErro(e instanceof ApiError ? e.message : "Não foi possível carregar seus eventos.");
      });
    return () => {
      ativo = false;
    };
  }, []);

  const vazio = dados
    ? dados.proximos.length + dados.semanais.length + dados.passados.length === 0
    : false;
  return { dados, erro, carregando: !dados && !erro, vazio };
};
