"use client";

import { useEffect, useRef, useState } from "react";
import type * as Leaflet from "leaflet";
import "leaflet/dist/leaflet.css";
import {
  COR_TIPO,
  mesmoPonto,
  tipoPredominante,
  urlIconePino,
  type PinoMapa,
} from "@/lib/mapa/tipos";
import type { PropsMapaTela } from "../tipos-mapa";
import styles from "../mapa.module.css";

const CELULA_PX = 56;

type Grupo = { pinos: PinoMapa[]; x: number; y: number };

/** Agrupa por grade de pixels no zoom atual (Q6). Sem plugin de cluster. */
const agrupar = (map: Leaflet.Map, pinos: PinoMapa[]): Grupo[] => {
  const celulas = new Map<string, Grupo>();
  for (const pino of pinos) {
    const p = map.project([pino.lat, pino.lng]);
    // O relâmpago nunca entra num grupo: fica solto, por cima.
    const chave = pino.relampago ? `r:${pino.id}` : `${Math.floor(p.x / CELULA_PX)}:${Math.floor(p.y / CELULA_PX)}`;
    const g = celulas.get(chave);
    if (g) g.pinos.push(pino);
    else celulas.set(chave, { pinos: [pino], x: p.x, y: p.y });
  }
  return [...celulas.values()];
};

/** SPEC 082 — mapa da web (Leaflet/OSM). O app instalado usa o Google nativo. */
export const MapaWeb = (props: PropsMapaTela) => {
  const divRef = useRef<HTMLDivElement | null>(null);
  const propsRef = useRef(props);
  propsRef.current = props;

  const L_ref = useRef<typeof Leaflet | null>(null);
  const mapaRef = useRef<Leaflet.Map | null>(null);
  const camadaPinos = useRef<Leaflet.LayerGroup | null>(null);
  const camadaTrajeto = useRef<Leaflet.LayerGroup | null>(null);
  const camadaCirculo = useRef<Leaflet.LayerGroup | null>(null);
  const camadaPessoal = useRef<Leaflet.LayerGroup | null>(null);
  /** Até quando o `moveend` vem de uma ordem do app, e não do usuário. */
  const programatico = useRef(0);
  const [pronto, setPronto] = useState(false);

  const desenharPinos = () => {
    const L = L_ref.current;
    const mapa = mapaRef.current;
    const camada = camadaPinos.current;
    if (!L || !mapa || !camada) return;
    camada.clearLayers();
    const { pinos, selecionadoId } = propsRef.current;
    for (const grupo of agrupar(mapa, pinos)) {
      if (grupo.pinos.length === 1) {
        const pino = grupo.pinos[0];
        const sel = pino.id === selecionadoId;
        const w = sel ? 52 : 40;
        const h = sel ? 68 : 52;
        const icone = L.divIcon({
          className: styles.pinoWeb,
          html: `<img src="${pino.relampago ? "/mapa/pino-relampago.png" : `/${urlIconePino(pino.tipo, pino.aoVivo)}`}" class="${pino.relampago ? styles.pinoRelampago : ""}" width="${w}" height="${h}" alt="" draggable="false" />`,
          iconSize: [w, h],
          iconAnchor: [w / 2, h],
        });
        L.marker([pino.lat, pino.lng], { icon: icone, zIndexOffset: pino.relampago ? 2000 : sel ? 1000 : 0, keyboard: false })
          .on("click", (e) => {
            L.DomEvent.stopPropagation(e);
            propsRef.current.onSelecionar(pino);
          })
          .addTo(camada);
        continue;
      }
      const cor = COR_TIPO[tipoPredominante(grupo.pinos.map((p) => p.tipo))];
      const lat = grupo.pinos.reduce((s, p) => s + p.lat, 0) / grupo.pinos.length;
      const lng = grupo.pinos.reduce((s, p) => s + p.lng, 0) / grupo.pinos.length;
      const icone = L.divIcon({
        className: styles.grupoWeb,
        html: `<span style="background:${cor}">${grupo.pinos.length}</span>`,
        iconSize: [40, 40],
        iconAnchor: [20, 20],
      });
      L.marker([lat, lng], { icon: icone, keyboard: false })
        .on("click", (e) => {
          L.DomEvent.stopPropagation(e);
          if (mesmoPonto(grupo.pinos)) {
            propsRef.current.onSelecionarGrupo(grupo.pinos);
            return;
          }
          programatico.current = Date.now() + 600;
          mapa.setView([lat, lng], Math.min(mapa.getZoom() + 2, 17));
        })
        .addTo(camada);
    }
  };

  // Cria o mapa.
  useEffect(() => {
    let cancelado = false;
    let removedor: (() => void) | null = null;
    void (async () => {
      const L = (await import("leaflet")).default as typeof Leaflet;
      if (cancelado || !divRef.current) return;
      L_ref.current = L;
      const p = propsRef.current;
      const mapa = L.map(divRef.current, {
        center: [p.centroInicial.lat, p.centroInicial.lng],
        zoom: Math.round(p.zoomInicial),
        zoomControl: false,
        attributionControl: true,
      });
      L.tileLayer("https://tile.openstreetmap.org/{z}/{x}/{y}.png", {
        maxZoom: 19,
        attribution: "&copy; OpenStreetMap",
      }).addTo(mapa);
      mapaRef.current = mapa;
      camadaPinos.current = L.layerGroup().addTo(mapa);
      camadaTrajeto.current = L.layerGroup().addTo(mapa);
      camadaCirculo.current = L.layerGroup().addTo(mapa);
      camadaPessoal.current = L.layerGroup().addTo(mapa);
      mapa.on("click", () => propsRef.current.onTocarVazio());
      mapa.on("zoomend", desenharPinos);
      mapa.on("moveend", () => {
        const c = mapa.getCenter().wrap();
        propsRef.current.onCamera({ lat: c.lat, lng: c.lng }, mapa.getZoom());
        // Movimento do próprio app (setView/fitBounds) não é "buscar nesta área".
        if (Date.now() < programatico.current) return;
        propsRef.current.onMoverCentro({ lat: c.lat, lng: c.lng });
      });
      removedor = () => mapa.remove();
      desenharPinos();
      setPronto(true);
    })();
    return () => {
      cancelado = true;
      removedor?.();
      mapaRef.current = null;
    };
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);

  useEffect(desenharPinos, [props.pinos, props.selecionadoId]);

  useEffect(() => {
    const L = L_ref.current;
    const mapa = mapaRef.current;
    const camada = camadaTrajeto.current;
    if (!L || !mapa || !camada) return;
    camada.clearLayers();
    const t = props.trajeto;
    if (!t || t.pontos.length < 2) return;
    const linha = L.polyline(t.pontos.map((p) => [p.lat, p.lng] as [number, number]), {
      color: COR_TIPO.role,
      weight: 5,
    }).addTo(camada);
    t.paradas.forEach((p, i) => {
      L.marker([p.lat, p.lng], {
        icon: L.divIcon({
          className: styles.paradaWeb,
          html: `<span>${i + 1}</span>`,
          iconSize: [18, 18],
          iconAnchor: [9, 9],
        }),
        interactive: false,
      }).addTo(camada);
    });
    L.marker([t.destino.lat, t.destino.lng], {
      icon: L.divIcon({
        className: styles.pinoWeb,
        html: `<img src="/mapa/destino.png" width="28" height="28" alt="" draggable="false" />`,
        iconSize: [28, 28],
        iconAnchor: [6, 26],
      }),
      interactive: false,
    }).addTo(camada);
    if (t.enquadrar === false) return;
    programatico.current = Date.now() + 600;
    mapa.fitBounds(linha.getBounds(), {
      paddingTopLeft: [40, 120],
      paddingBottomRight: [40, propsRef.current.paddingInferior + 40],
      animate: false,
    });
  }, [props.trajeto]);

  useEffect(() => {
    const L = L_ref.current;
    const mapa = mapaRef.current;
    const grupo = camadaPessoal.current;
    if (!L || !mapa || !grupo) return;
    grupo.clearLayers();
    const camada = props.camada;
    if (!camada) return;
    const renderizador = L.canvas({ padding: 0.5 });
    // Estados primeiro: ficam por baixo das cidades.
    const areas = [
      ...camada.estados.map((pontos) => ({ pontos, fillOpacity: 0.12 })),
      ...camada.contornos.map((pontos) => ({ pontos, fillOpacity: 0.28 })),
    ];
    for (const { pontos, fillOpacity } of areas) {
      L.polygon(pontos.map((p) => [p.lat, p.lng] as [number, number]), {
        renderer: renderizador,
        color: COR_TIPO.role,
        weight: 1,
        opacity: 0.7,
        fillOpacity,
        interactive: false,
      }).addTo(grupo);
    }
    const linhas = camada.tracados.map((t) =>
      L.polyline(t.map((p) => [p.lat, p.lng] as [number, number]), {
        renderer: renderizador,
        color: "#FF8A3D",
        weight: 3,
        interactive: false,
      }).addTo(grupo),
    );
    if (linhas.length > 0) {
      programatico.current = Date.now() + 600;
      mapa.fitBounds(L.featureGroup(linhas).getBounds(), { padding: [40, 40], animate: false });
    }
  }, [props.camada]);

  useEffect(() => {
    const c = props.comando;
    const mapa = mapaRef.current;
    if (!c || !mapa) return;
    programatico.current = Date.now() + 600;
    const L = L_ref.current;
    if (L && c.pontos && c.pontos.length > 1) {
      mapa.fitBounds(
        L.latLngBounds(c.pontos.map((p) => [p.lat, p.lng] as [number, number])),
        { padding: [60, 60], animate: false },
      );
      return;
    }
    mapa.setView([c.centro.lat, c.centro.lng], Math.round(c.zoom), { animate: false });
  }, [props.comando]);

  // Borda do raio da busca (persistente).
  useEffect(() => {
    const L = L_ref.current;
    const camada = camadaCirculo.current;
    const c = props.circulo;
    if (!L || !camada) return;
    camada.clearLayers();
    if (!c) return;
    L.circle([c.centro.lat, c.centro.lng], {
      radius: c.raioKm * 1000,
      color: COR_TIPO.role,
      weight: 3,
      opacity: 0.85,
      fillOpacity: 0.04,
      interactive: false,
    }).addTo(camada);
  }, [props.circulo, pronto]);

  return <div ref={divRef} className={styles.mapaWeb} />;
};
