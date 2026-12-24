"use client";

import { useEffect } from "react";
import { medir } from "@/lib/medir";
import { useRegistroFcm } from "../hooks/useRegistroFcm";
import { useProtecaoRotaApp } from "../hooks/useProtecaoRotaApp";
import { TelaAbertura } from "./TelaAbertura";
import styles from "../app.module.css";

const RegistroFcm = () => {
  useRegistroFcm();
  return null;
};

let aberturaMedida = false;

/** PF10: da abertura do app até a primeira tela liberada, uma vez por carga da página. */
const MedirAbertura = () => {
  useEffect(() => {
    if (aberturaMedida) return;
    aberturaMedida = true;
    medir("abertura", performance.now());
  }, []);
  return null;
};

export const GuardaApp = ({ children }: { children: React.ReactNode }) => {
  const { loading, autorizado } = useProtecaoRotaApp();

  if (loading) return <TelaAbertura />;

  if (!autorizado) {
    return (
      <div className={styles.loading} role="status" aria-label="Carregando">
        <div className={styles.spinner} />
      </div>
    );
  }

  return (
    <>
      <RegistroFcm />
      <MedirAbertura />
      {children}
    </>
  );
};
