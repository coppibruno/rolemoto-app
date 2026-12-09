"use client";

import {
  createContext,
  useCallback,
  useContext,
  useEffect,
  useMemo,
  useState,
  type ReactNode,
} from "react";
import { useAuth } from "@/hooks/useAuth";
import {
  roleAoVivoService,
  type RoleEmAndamento,
} from "@/lib/role-ao-vivo/role-ao-vivo.service";
import { ouvirRoleComecou } from "@/lib/eventos-mensagens";

const INTERVALO_MS = 60_000;

type Valor = {
  role: RoleEmAndamento | null;
  /** Momento da última resposta do servidor (0 = ainda não respondeu). */
  sincronizadoEm: number;
  recarregar: () => void;
};

const Contexto = createContext<Valor>({
  role: null,
  sincronizadoEm: 0,
  recarregar: () => undefined,
});

export const useEmAndamento = () => useContext(Contexto);

/**
 * SPEC 076 CR8 — um único polling leve (60 s, mais o foco da janela) que
 * alimenta o banner global e a regra de início automático da localização.
 */
export const EmAndamentoProvider = ({ children }: { children: ReactNode }) => {
  const { firebaseUser } = useAuth();
  const uid = firebaseUser?.uid ?? null;
  const [role, setRole] = useState<RoleEmAndamento | null>(null);
  const [sincronizadoEm, setSincronizadoEm] = useState(0);
  const [ticket, setTicket] = useState(0);
  const recarregar = useCallback(() => setTicket((n) => n + 1), []);

  useEffect(() => {
    if (!uid) return;
    let cancelado = false;
    roleAoVivoService
      .emAndamento()
      .then((resposta) => {
        if (cancelado) return;
        setRole(resposta.role);
        setSincronizadoEm(Date.now());
      })
      .catch(() => {
        /* mantém o último estado: é só um aviso */
      });
    return () => {
      cancelado = true;
    };
  }, [uid, ticket]);

  useEffect(() => {
    if (!uid) return;
    const id = window.setInterval(() => {
      if (document.visibilityState === "visible") recarregar();
    }, INTERVALO_MS);
    const aoVoltar = () => {
      if (document.visibilityState === "visible") recarregar();
    };
    document.addEventListener("visibilitychange", aoVoltar);
    window.addEventListener("focus", aoVoltar);
    // Push silencioso de início: busca mesmo com a tela apagada, para a
    // localização consentida ligar sem o piloto abrir o app.
    const pararSinal = ouvirRoleComecou(recarregar);
    return () => {
      pararSinal();
      window.clearInterval(id);
      document.removeEventListener("visibilitychange", aoVoltar);
      window.removeEventListener("focus", aoVoltar);
    };
  }, [uid, recarregar]);

  const valor = useMemo(
    () => ({ role, sincronizadoEm, recarregar }),
    [role, sincronizadoEm, recarregar],
  );
  return <Contexto.Provider value={valor}>{children}</Contexto.Provider>;
};
