"use client";

import Link from "next/link";
import { useState } from "react";
import { Foto } from "@/components/fotos/Foto";
import { CardEventoDestaque } from "@/components/eventos/CardEventoDestaque";
import { usePertoDeVoce } from "../hooks/usePertoDeVoce";
import { DIAS_PERTO, RAIO_PERTO_KM, rotuloData, type ItemPerto } from "../perto-de-voce";
import styles from "./perto-de-voce.module.css";

const textoDistancia = (km: number | null): string | null => {
  if (km === null) return null;
  return km < 1 ? "menos de 1 km" : `${km} km`;
};

const CardEvento = ({ item, agora }: { item: ItemPerto; agora: Date }) => {
  const data = rotuloData(item.inicioIso, agora);
  const [semFoto, setSemFoto] = useState(!item.fotoUrl);
  const km = textoDistancia(item.distanciaKm);
  return (
    <li className={styles.item}>
      <Link href={item.href} className={styles.card}>
        <span className={styles.capa}>
          {semFoto ? (
            <span className={`material-symbols-outlined ${styles.capaVazia}`} aria-hidden>
              two_wheeler
            </span>
          ) : (
            <Foto
              src={item.fotoUrl}
              tamanho="media"
              alt=""
              className={styles.foto}
              loading="lazy"
              onError={() => setSemFoto(true)}
            />
          )}
          <span className={`${styles.data} ${data.destaque ? styles.dataDestaque : ""}`}>
            <span className={styles.dia}>{data.dia}</span>
            <span className={styles.legenda}>{data.legenda}</span>
          </span>
          {km ? <span className={styles.distancia}>{km}</span> : null}
        </span>
        <span className={styles.info}>
          <span className={styles.nome}>{item.titulo}</span>
          <span className={styles.onde}>
            {item.horarioOculto ? "🔒 Exclusivo" : `${data.hora} · ${item.onde}`}
          </span>
        </span>
      </Link>
    </li>
  );
};

/** Eventos dos próximos dias, do mais perto para o mais longe. Some quando não há nada. */
export const FaixaPertoDeVoce = () => {
  const perto = usePertoDeVoce();

  if (!perto.pronto || perto.fase !== "ok" || perto.itens.length === 0) return null;

  const agora = new Date();
  const destaque = perto.itens.find((i) => i.destaque) ?? null;
  const carrossel = perto.itens.filter((i) => !i.destaque);
  const titulo = perto.comLocalizacao ? "Eventos perto de você" : "Próximos eventos";
  const sub = perto.comLocalizacao
    ? `Até ${RAIO_PERTO_KM} km · próximos ${DIAS_PERTO} dias`
    : `Próximos ${DIAS_PERTO} dias`;

  return (
    <section className={styles.faixa} aria-label={titulo}>
      <div className={styles.topo}>
        <div className={styles.cabecalho}>
          <h2 className={styles.titulo}>{titulo}</h2>
          <span className={styles.sub}>
            <span className="material-symbols-outlined" aria-hidden>
              {perto.comLocalizacao ? "near_me" : "event"}
            </span>
            {sub}
          </span>
        </div>
        <Link href="/explorar" className={styles.verTodos}>
          Ver todos
        </Link>
      </div>

      {!perto.comLocalizacao ? (
        <div className={styles.aviso}>
          <span className={`material-symbols-outlined ${styles.avisoIcone}`} aria-hidden>
            location_on
          </span>
          <span className={styles.avisoTexto}>
            {perto.pedido === "negado"
              ? "Localização bloqueada. Libere nas configurações do celular para ver os eventos perto de você."
              : "Libere a localização para ver os eventos perto de você"}
          </span>
          {perto.pedido !== "negado" ? (
            <button
              type="button"
              className={styles.avisoBotao}
              onClick={perto.usarLocalizacao}
              disabled={perto.pedido === "pedindo"}
            >
              {perto.pedido === "pedindo" ? "…" : "Usar"}
            </button>
          ) : null}
        </div>
      ) : null}

      {destaque ? <CardEventoDestaque item={destaque} /> : null}

      {carrossel.length > 0 ? (
        <ul className={styles.carrossel}>
          {carrossel.map((item) => (
            <CardEvento key={item.id} item={item} agora={agora} />
          ))}
        </ul>
      ) : null}
    </section>
  );
};
