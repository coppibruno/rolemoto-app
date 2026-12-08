"use client";

import { useEffect } from "react";
import { useAuth } from "@/hooks/useAuth";

const ehAppNativo = () =>
  typeof window !== "undefined" &&
  Boolean(
    (window as { Capacitor?: { isNativePlatform?: () => boolean } }).Capacitor
      ?.isNativePlatform?.(),
  );

/**
 * A landing é para visitantes. Quem já está logado (cookie ainda não marcado,
 * ex.: primeira visita depois do deploy) volta para o app; no app nativo,
 * quem está deslogado vai direto para o login, como antes.
 */
export const RedirecionarLogado = () => {
  const { firebaseUser, loading } = useAuth();

  useEffect(() => {
    if (ehAppNativo() && !loading && !firebaseUser) {
      window.location.replace("/login");
      return;
    }
    if (!loading && firebaseUser) window.location.replace("/");
  }, [firebaseUser, loading]);

  return null;
};
