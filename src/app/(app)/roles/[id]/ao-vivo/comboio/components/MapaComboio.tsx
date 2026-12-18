"use client";

import { useMemo } from "react";
import { MapaLeitura } from "@/components/maps/MapaLeitura";
import type { MarcadorMapa } from "@/components/maps/MapaEstatico";
import type { ItemComboio } from "@/types/comboio";
import { rotuloPino } from "../formatar-comboio";
import { corDoItem } from "./cor-item";
import styles from "../comboio.module.css";

type Props = {
  itens: ItemComboio[];
  uid: string | null;
};

/**
 * CB9 — `MapaLeitura` (Google com a cota da SPEC 051, ou mapa livre). O mapa
 * carrega uma vez; o polling só troca os marcadores (sem carga extra).
 */
export const MapaComboio = ({ itens, uid }: Props) => {
  const marcadores = useMemo<MarcadorMapa[]>(
    () =>
      itens.map((item) => ({
        lat: item.lat,
        lng: item.lng,
        cor: corDoItem(item, item.uid === uid),
        rotulo: rotuloPino(item.nome),
        nomeAcessivel: item.acompanhante
          ? `${item.nome} + ${item.acompanhante.nome}`
          : item.nome,
        zIndex: item.uid === uid ? 20 : undefined,
      })),
    [itens, uid],
  );

  if (marcadores.length === 0) return null;
  return (
    <div className={styles.mapa}>
      <MapaLeitura marcadores={marcadores} manterVista aria-label="Mapa do comboio" />
    </div>
  );
};
