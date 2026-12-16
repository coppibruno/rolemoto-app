"use client";

import { BotaoAbrirMaps } from "@/components/maps/BotaoAbrirMaps";
import type { ItemComboio } from "@/types/comboio";
import { COPY_COMBOIO } from "../constants";
import { estaFora, formatarDistancia, rotuloPino, tempoDesde } from "../formatar-comboio";
import { corDoItem } from "./cor-item";
import styles from "../comboio.module.css";

type Props = {
  item: ItemComboio;
  agoraMs: number;
  souEu: boolean;
};

export const ItemComboioLinha = ({ item, agoraMs, souEu }: Props) => {
  const fora = estaFora(item);
  const partes = [tempoDesde(item.atualizadoEm, agoraMs)];
  if (item.velocidadeKmh !== null && item.estado === "ok") {
    partes.push(`${Math.round(item.velocidadeKmh)} km/h`);
  }
  if (item.acompanhante) partes.push(COPY_COMBOIO.maisMochilinha);

  return (
    <li
      className={`${styles.item} ${fora ? styles.itemFora : ""}`}
      style={item.estado === "pausado" ? { opacity: 0.6 } : undefined}
    >
      <span className={styles.pino} style={{ background: corDoItem(item, souEu) }} aria-hidden>
        {rotuloPino(item.nome)}
      </span>
      <span className={styles.itemTextos}>
        <span className={styles.itemNome}>
          {souEu ? `${COPY_COMBOIO.voce} (${item.nome})` : item.nome}
          {item.acompanhante ? ` + ${item.acompanhante.nome}` : ""}
        </span>
        <span className={styles.itemMeta}>
          {item.estado === "sem_sinal" ? (
            <span className={styles.itemAlerta}>{COPY_COMBOIO.semSinal} · </span>
          ) : null}
          {item.estado === "pausado" ? <span>{COPY_COMBOIO.pausado} · </span> : null}
          {item.afastado ? (
            <span className={styles.itemAlerta}>
              {COPY_COMBOIO.afastado}
              {typeof item.distanciaVizinhoM === "number"
                ? ` (${formatarDistancia(item.distanciaVizinhoM)} do mais próximo)`
                : ""}{" "}
              ·{" "}
            </span>
          ) : null}
          {partes.join(" · ")}
        </span>
      </span>
      <BotaoAbrirMaps
        ponto={{ lat: item.lat, lng: item.lng, endereco: "", nome: item.nome }}
        variante="icone"
      />
    </li>
  );
};
