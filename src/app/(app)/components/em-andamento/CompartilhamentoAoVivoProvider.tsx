"use client";

import { createContext, useContext, type ReactNode } from "react";
import { useLogicaCompartilhamento } from "./logica-compartilhamento";

type Valor = ReturnType<typeof useLogicaCompartilhamento>;

const Contexto = createContext<Valor | null>(null);

/**
 * Uma única instância da regra de localização ao vivo para o app inteiro:
 * banner, central do rolê e aviso de erro dividem o mesmo estado (e o início
 * automático não roda duas vezes).
 */
export const CompartilhamentoAoVivoProvider = ({ children }: { children: ReactNode }) => {
  const valor = useLogicaCompartilhamento();
  return <Contexto.Provider value={valor}>{children}</Contexto.Provider>;
};

export const useCompartilhamentoAoVivo = (): Valor => {
  const valor = useContext(Contexto);
  if (!valor) {
    throw new Error("useCompartilhamentoAoVivo fora do CompartilhamentoAoVivoProvider");
  }
  return valor;
};
