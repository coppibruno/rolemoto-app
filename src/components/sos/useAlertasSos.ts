"use client";

import { useCallback, useEffect, useState } from "react";
import { App } from "@capacitor/app";
import {
  abrirAjustesSirene,
  estadoSirene,
  sireneDisponivel,
  testarSirene,
  type EstadoSirene,
} from "@/lib/sirene-sos";

/** SPEC 079 — estado nativo da sirene; reconsulta ao voltar dos ajustes do canal. */
export const useAlertasSos = () => {
  const [estado, setEstado] = useState<EstadoSirene | null>(null);
  const [testeFalhou, setTesteFalhou] = useState(false);
  const nativo = sireneDisponivel();

  const atualizar = useCallback(async () => {
    setEstado(await estadoSirene());
  }, []);

  useEffect(() => {
    if (!nativo) return;
    void atualizar();
    const handle = App.addListener("appStateChange", ({ isActive }) => {
      if (isActive) void atualizar();
    });
    return () => {
      void handle.then((h) => h.remove());
    };
  }, [atualizar, nativo]);

  const testar = useCallback(async () => {
    setTesteFalhou(!(await testarSirene()));
  }, []);

  const abrirAjustes = useCallback(async () => {
    await abrirAjustesSirene();
  }, []);

  return { nativo, estado, testeFalhou, testar, abrirAjustes, atualizar };
};
