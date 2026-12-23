"use client";

import { useState } from "react";
import { Foto } from "@/components/fotos/Foto";
import { useAuth } from "@/hooks/useAuth";
import { ApiError } from "@/lib/api";
import { motoclubeService } from "../services/motoclube.service";
import styles from "../motoclubes.module.css";

/**
 * SPEC 078 (§7.4) — no perfil público de quem não tem clube, o líder vê
 * "Convidar para o {sigla}". Quem já tem clube não mostra o botão.
 */
export const BotaoConvidarClube = ({ uid, temClube }: { uid: string; temClube: boolean }) => {
  const { usuario } = useAuth();
  const [estado, setEstado] = useState<"livre" | "enviando" | "enviado">("livre");
  const [erro, setErro] = useState<string | null>(null);
  const clube = usuario?.motoclube;
  if (!clube || clube.papel !== "lider" || temClube || usuario?.uid === uid) return null;

  const convidar = async () => {
    setEstado("enviando");
    setErro(null);
    try {
      await motoclubeService.convidar(clube.slug, uid);
      setEstado("enviado");
    } catch (e) {
      setErro(e instanceof ApiError ? e.message : "Não foi possível convidar.");
      setEstado("livre");
    }
  };

  return (
    <div style={{ display: "flex", flexDirection: "column", gap: 4, width: "100%" }}>
      <button
        type="button"
        className={estado === "enviado" ? styles.botaoSecundario : styles.botaoPrimario}
        disabled={estado !== "livre"}
        onClick={() => void convidar()}
      >
        {clube.brasaoUrl ? (
          <Foto src={clube.brasaoUrl} tamanho="mini" alt="" width={20} height={20} style={{ borderRadius: 4 }} />
        ) : null}
        {estado === "enviado" ? "Convite enviado" : `Convidar para o ${clube.sigla}`}
      </button>
      {erro ? <span className={styles.erro}>{erro}</span> : null}
    </div>
  );
};
