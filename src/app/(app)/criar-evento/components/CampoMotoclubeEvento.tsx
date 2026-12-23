"use client";

import { useEffect, useState } from "react";
import { Foto } from "@/components/fotos/Foto";
import { motoclubeService } from "@/app/(app)/motoclubes/services/motoclube.service";
import type { MotoclubeUsuario } from "@/types/motoclube";
import styles from "../criar-evento.module.css";

type OpcaoClube = { id: string; nome: string; sigla: string };

type Props = {
  admin: boolean;
  /** Clube que o usuário lidera: para o líder, o campo vem travado nele. */
  clubeDoLider: MotoclubeUsuario | null;
  /** SPEC 092 AM3: líder com `criarEvento` também publica evento aberto. */
  liderPodeAberto?: boolean;
  valor: string | null;
  onChange: (id: string | null) => void;
  desabilitado?: boolean;
};

/**
 * "Motoclube organizador". Admin escolhe qualquer clube ativo (ou nenhum);
 * o líder só publica pelo próprio clube, então o campo aparece travado.
 */
export const CampoMotoclubeEvento = ({
  admin,
  clubeDoLider,
  liderPodeAberto = false,
  valor,
  onChange,
  desabilitado,
}: Props) => {
  const [opcoes, setOpcoes] = useState<OpcaoClube[]>([]);

  useEffect(() => {
    if (!admin) return;
    let ativo = true;
    motoclubeService.admin
      .listar("", "ativo", false)
      .then((r) => {
        if (ativo) setOpcoes(r.itens.map(({ id, nome, sigla }) => ({ id, nome, sigla })));
      })
      .catch(() => {
        if (ativo) setOpcoes([]);
      });
    return () => {
      ativo = false;
    };
  }, [admin]);

  if (!admin) {
    if (!clubeDoLider) return null;
    if (liderPodeAberto) {
      return (
        <div className={styles.campo}>
          <label className={styles.label} htmlFor="evento-motoclube">
            Motoclube organizador
          </label>
          <select
            id="evento-motoclube"
            className={styles.select}
            value={valor ?? ""}
            onChange={(e) => onChange(e.target.value || null)}
            disabled={desabilitado}
          >
            <option value={clubeDoLider.id}>{clubeDoLider.nome} (só o clube)</option>
            <option value="">Sem clube (evento aberto)</option>
          </select>
        </div>
      );
    }
    return (
      <div className={styles.campo}>
        <span className={styles.label}>Motoclube organizador</span>
        <div className={styles.clubeTravado}>
          {clubeDoLider.brasaoUrl ? (
            <Foto src={clubeDoLider.brasaoUrl} tamanho="mini" alt="" className={styles.clubeBrasao} />
          ) : null}
          <span>
            <strong>{clubeDoLider.nome}</strong>
            <small>Como líder, você publica eventos do seu clube. Os membros recebem um aviso.</small>
          </span>
        </div>
      </div>
    );
  }

  return (
    <div className={styles.campo}>
      <label className={styles.label} htmlFor="evento-motoclube">
        Motoclube organizador
      </label>
      <select
        id="evento-motoclube"
        className={styles.select}
        value={valor ?? ""}
        onChange={(e) => onChange(e.target.value || null)}
        disabled={desabilitado}
      >
        <option value="">Nenhum (evento aberto do app)</option>
        {opcoes.map((clube) => (
          <option key={clube.id} value={clube.id}>
            {clube.nome} ({clube.sigla})
          </option>
        ))}
        {valor && !opcoes.some((c) => c.id === valor) ? (
          <option value={valor}>Clube atual</option>
        ) : null}
      </select>
    </div>
  );
};
