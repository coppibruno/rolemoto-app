"use client";

import { useEffect, useState } from "react";
import { api } from "@/lib/api";
import type { OfertaLocal } from "@/types/oferta-local";
import styles from "../criar-evento.module.css";

export type CupomEventoForm = { ofertaId: string } | null;

type Props = {
  localId: string | null;
  admin: boolean;
  todaSemana: boolean;
  valor: CupomEventoForm;
  onChange: (cupom: CupomEventoForm) => void;
  desabilitado?: boolean;
};

/**
 * Cupom do evento (SPEC 089): só aparece se o ponto oficial tem oferta ativa e
 * quem cria é admin ou dono desse ponto. Evento semanal não tem.
 */
export const CampoCupomEvento = ({
  localId,
  admin,
  todaSemana,
  valor,
  onChange,
  desabilitado,
}: Props) => {
  const [ofertas, setOfertas] = useState<OfertaLocal[]>([]);
  const [podeEditar, setPodeEditar] = useState(false);

  useEffect(() => {
    let cancelado = false;
    setOfertas([]);
    setPodeEditar(false);
    if (!localId) return;
    Promise.all([
      api<OfertaLocal[]>(`/locais/${encodeURIComponent(localId)}/ofertas`),
      admin ? Promise.resolve(true) : api<{ souDono: boolean }>(`/locais/${encodeURIComponent(localId)}`).then((l) => l.souDono),
    ])
      .then(([lista, pode]) => {
        if (cancelado) return;
        setOfertas(lista.filter((o) => o.ativa));
        setPodeEditar(pode);
      })
      .catch(() => undefined);
    return () => {
      cancelado = true;
    };
  }, [localId, admin]);

  useEffect(() => {
    if (valor && !ofertas.some((o) => o.id === valor.ofertaId)) onChange(null);
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [ofertas]);

  if (!localId || !podeEditar || ofertas.length === 0) return null;

  if (todaSemana) {
    return (
      <div className={styles.campo}>
        <p className={styles.hintStory}>
          Encontro semanal não tem cupom do evento. Desligue “Toda semana” para configurar.
        </p>
      </div>
    );
  }

  return (
    <div className={styles.campo}>
      <label htmlFor="cupom-oferta" className={styles.label}>
        Cupom do evento
      </label>
      <select
        id="cupom-oferta"
        className={styles.select}
        value={valor?.ofertaId ?? ""}
        disabled={desabilitado}
        onChange={(e) =>
          onChange(e.target.value ? { ofertaId: e.target.value } : null)
        }
      >
        <option value="">Sem cupom</option>
        {ofertas.map((oferta) => (
          <option key={oferta.id} value={oferta.id}>
            {oferta.titulo} — {oferta.regra}
          </option>
        ))}
      </select>
      {valor ? (
        <p className={styles.hintStory}>
          O evento mostra este cupom. Quem confirmar presença vê o código no dia do evento e retira
          no balcão; a quantidade fica com o estabelecimento.
        </p>
      ) : null}
    </div>
  );
};
