"use client";

import { createElement, useEffect, useRef, useState } from "react";
import type { GoogleMap } from "@capacitor/google-maps";
import { ESTILO_MAPA_ESCURO } from "@/lib/google-maps";
import { manterGestoNoHtml } from "@/lib/mapa/gesto-html";
import { chaveMapaNativo } from "@/lib/mapa/plataforma";
import {
  COR_TIPO,
  mesmoPonto,
  urlIconeNativo,
  type Coord,
  type PinoMapa,
} from "@/lib/mapa/tipos";
import type { PropsMapaTela } from "../tipos-mapa";
import styles from "../mapa.module.css";

const ID_MAPA = "mapa-rolemoto";

/** Tema escuro do app, sem os comércios do Google: eles competem com os nossos Locais. */
const ESTILO_NATIVO = [
  ...ESTILO_MAPA_ESCURO,
  { featureType: "poi", stylers: [{ visibility: "off" }] },
];
const TAMANHO = { width: 40, height: 52 };
const TAMANHO_SELECIONADO = { width: 52, height: 68 };

/** `location.reload()` não roda o cleanup: o mapa anterior seguiria atrás da tela. */
let mapaAnterior: GoogleMap | null = null;

const limites = (pontos: Coord[]) => ({
  southwest: {
    lat: Math.min(...pontos.map((p) => p.lat)),
    lng: Math.min(...pontos.map((p) => p.lng)),
  },
  northeast: {
    lat: Math.max(...pontos.map((p) => p.lat)),
    lng: Math.max(...pontos.map((p) => p.lng)),
  },
});

const marcadorDoPino = (pino: PinoMapa, selecionado: boolean) => {
  const tam = selecionado ? TAMANHO_SELECIONADO : TAMANHO;
  return {
    coordinate: { lat: pino.lat, lng: pino.lng },
    // Sem `title`: senão o balão nativo do Google aparece por cima do nosso card.
    iconUrl: urlIconeNativo(pino.tipo, pino.aoVivo, pino.relampago),
    iconSize: tam,
    iconAnchor: { x: tam.width / 2, y: tam.height },
    zIndex: pino.relampago ? 20 : selecionado ? 10 : 1,
  };
};

/** SPEC 082 — Google Maps nativo (Android/iOS), atrás do WebView. */
export const MapaNativo = (props: PropsMapaTela) => {
  const [circuloPronto, setCirculoPronto] = useState(0);
  const elRef = useRef<HTMLElement | null>(null);
  const mapaRef = useRef<GoogleMap | null>(null);
  const prontoRef = useRef(false);

  const propsRef = useRef(props);
  propsRef.current = props;

  /** markerId -> pino */
  const marcadores = useRef(new Map<string, PinoMapa>());
  /** pinoId -> markerId */
  const marcadorDe = useRef(new Map<string, string>());
  const selecionadoDesenhado = useRef<string | null>(null);
  const trajetoIds = useRef<{ linhas: string[]; marcadores: string[]; circulos: string[] }>({
    linhas: [],
    marcadores: [],
    circulos: [],
  });
  const agrupando = useRef(true);
  const camadaIds = useRef<{ linhas: string[]; poligonos: string[] }>({ linhas: [], poligonos: [] });
  const gestoNoUsuario = useRef(false);
  /** Até quando o `onCameraIdle` vem de uma ordem do app (padding, fitBounds, volta do 2º plano). */
  const ignorarIdleAte = useRef(0);
  /** O próximo `onCameraIdle` é a chegada de uma ordem do app (animação), não um gesto. */
  const idleProgramatico = useRef(false);
  const ignorarIdle = (ms = 4000) => {
    ignorarIdleAte.current = Date.now() + ms;
    idleProgramatico.current = true;
    gestoNoUsuario.current = false;
  };
  const ocupado = useRef(Promise.resolve());

  /** Serializa as chamadas nativas: o plugin não gosta de remover e adicionar ao mesmo tempo. */
  const fila = (tarefa: () => Promise<void>) => {
    ocupado.current = ocupado.current
      .then(tarefa)
      .catch((e) => propsRef.current.onErro(String(e)));
    return ocupado.current;
  };

  // Fundo transparente só enquanto a rota está montada (o mapa fica atrás do WebView).
  useEffect(() => {
    const alvos: HTMLElement[] = [document.documentElement, document.body];
    let no: HTMLElement | null = elRef.current?.parentElement ?? null;
    while (no && no !== document.body) {
      alvos.push(no);
      no = no.parentElement;
    }
    const antes = alvos.map((el) => el.style.background);
    alvos.forEach((el) => el.style.setProperty("background", "transparent", "important"));
    return () => {
      alvos.forEach((el, i) => {
        el.style.removeProperty("background");
        if (antes[i]) el.style.background = antes[i];
      });
    };
  }, []);

  // Arrasto que começa nos filtros/cards e passa por cima do mapa não pode trocar de dono no meio.
  useEffect(() => (elRef.current ? manterGestoNoHtml(elRef.current) : undefined), []);

  // Voltar do segundo plano/tela apagada reencaixa o mapa: não é gesto do usuário.
  useEffect(() => {
    const aoVoltar = () => ignorarIdle(2500);
    document.addEventListener("visibilitychange", aoVoltar);
    return () => document.removeEventListener("visibilitychange", aoVoltar);
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);

  // Cria o mapa.
  useEffect(() => {
    let cancelado = false;
    (async () => {
      try {
        const { GoogleMap } = await import("@capacitor/google-maps");
        if (!elRef.current || cancelado) return;
        if (mapaAnterior) {
          await mapaAnterior.destroy().catch(() => undefined);
          mapaAnterior = null;
        }
        const p = propsRef.current;
        const mapa = await GoogleMap.create({
          id: ID_MAPA,
          element: elRef.current,
          apiKey: chaveMapaNativo(),
          config: {
            center: p.centroInicial,
            zoom: p.zoomInicial,
            disableDefaultUI: true,
            styles: ESTILO_NATIVO as never,
          },
        });
        if (cancelado) {
          await mapa.destroy();
          return;
        }
        mapaAnterior = mapa;
        mapaRef.current = mapa;
        await mapa.enableClustering(3);
        await mapa.setOnMarkerClickListener((e) => {
          const pino = marcadores.current.get(e.markerId);
          if (pino) propsRef.current.onSelecionar(pino);
        });
        await mapa.setOnClusterClickListener((e) => {
          const pinos = e.items
            .map((i) => marcadores.current.get(i.markerId))
            .filter((x): x is PinoMapa => Boolean(x));
          if (pinos.length > 1 && mesmoPonto(pinos)) {
            propsRef.current.onSelecionarGrupo(pinos);
            return;
          }
          ignorarIdle();
          // Enquadra os itens do grupo, em vez de um zoom fixo no centro dele.
          const pontos = e.items.map((i) => ({ lat: i.latitude, lng: i.longitude }));
          if (pontos.length > 1) {
            void mapa.fitBounds(limites(pontos) as never, 100);
            return;
          }
          void mapa.setCamera({
            coordinate: { lat: e.latitude, lng: e.longitude },
            zoom: 14,
            animate: true,
          });
        });
        await mapa.setOnMapClickListener(() => propsRef.current.onTocarVazio());
        await mapa.setOnCameraMoveStartedListener((e) => {
          if (e.isGesture && Date.now() >= ignorarIdleAte.current) gestoNoUsuario.current = true;
        });
        await mapa.setOnCameraIdleListener((e) => {
          propsRef.current.onCamera({ lat: e.latitude, lng: e.longitude }, e.zoom);
          if (idleProgramatico.current) {
            const valia = Date.now() < ignorarIdleAte.current;
            idleProgramatico.current = false;
            if (valia) {
              gestoNoUsuario.current = false;
              return;
            }
          }
          if (!gestoNoUsuario.current || Date.now() < ignorarIdleAte.current) {
            gestoNoUsuario.current = false;
            return;
          }
          gestoNoUsuario.current = false;
          propsRef.current.onMoverCentro({ lat: e.latitude, lng: e.longitude });
        });
        prontoRef.current = true;
        // Dispara os efeitos que dependem do mapa pronto.
        propsRef.current.onErro("");
        redesenharTudo();
      } catch (e) {
        propsRef.current.onErro(`Não foi possível abrir o mapa: ${String(e)}`);
        propsRef.current.onFalhaNativa?.();
      }
    })();
    return () => {
      cancelado = true;
      prontoRef.current = false;
      const mapa = mapaRef.current;
      mapaRef.current = null;
      if (mapa) {
        if (mapaAnterior === mapa) mapaAnterior = null;
        void mapa.destroy().catch(() => undefined);
      }
      marcadores.current.clear();
      marcadorDe.current.clear();
    };
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);

  /** Sem fila: quem chama já está dentro dela (ou usa `desenharPinos`). */
  const redesenharPinosAgora = async () => {
      const mapa = mapaRef.current;
      if (!mapa) return;
      const antigos = [...marcadores.current.keys()];
      if (antigos.length) await mapa.removeMarkers(antigos);
      marcadores.current.clear();
      marcadorDe.current.clear();
      selecionadoDesenhado.current = null;
      const { pinos, selecionadoId } = propsRef.current;
      if (pinos.length === 0) return;
      const ids = await mapa.addMarkers(pinos.map((p) => marcadorDoPino(p, p.id === selecionadoId)));
      ids.forEach((id, i) => {
        marcadores.current.set(id, pinos[i]);
        marcadorDe.current.set(pinos[i].id, id);
      });
      if (selecionadoId && marcadorDe.current.has(selecionadoId)) {
        selecionadoDesenhado.current = selecionadoId;
      }
  };

  const desenharPinos = () => fila(redesenharPinosAgora);

  const trocarSelecionado = () =>
    fila(async () => {
      const mapa = mapaRef.current;
      if (!mapa) return;
      const novo = propsRef.current.selecionadoId;
      const velho = selecionadoDesenhado.current;
      if (velho === novo) return;
      const refazer = async (pinoId: string | null, selecionado: boolean) => {
        if (!pinoId) return;
        const markerId = marcadorDe.current.get(pinoId);
        const pino = markerId ? marcadores.current.get(markerId) : null;
        if (!markerId || !pino) return;
        await mapa.removeMarker(markerId);
        marcadores.current.delete(markerId);
        const novoId = await mapa.addMarker(marcadorDoPino(pino, selecionado));
        marcadores.current.set(novoId, pino);
        marcadorDe.current.set(pino.id, novoId);
      };
      await refazer(velho, false);
      await refazer(novo, true);
      selecionadoDesenhado.current = novo && marcadorDe.current.has(novo) ? novo : null;
    });

  const desenharTrajeto = () =>
    fila(async () => {
      const mapa = mapaRef.current;
      if (!mapa) return;
      const t = trajetoIds.current;
      if (t.linhas.length) await mapa.removePolylines(t.linhas);
      if (t.marcadores.length) await mapa.removeMarkers(t.marcadores);
      if (t.circulos.length) await mapa.removeCircles(t.circulos);
      trajetoIds.current = { linhas: [], marcadores: [], circulos: [] };
      const trajeto = propsRef.current.trajeto;
      // A bandeira entra no mesmo gerenciador de agrupamento e inflava o número do grupo:
      // com um trajeto na tela os pinos ficam soltos.
      const querAgrupar = !trajeto || trajeto.pontos.length < 2;
      if (querAgrupar !== agrupando.current) {
        agrupando.current = querAgrupar;
        if (querAgrupar) await mapa.enableClustering(3);
        else await mapa.disableClustering();
        // Trocar o agrupamento recria os marcadores no plugin: os IDs que a tela guardou ficam
        // velhos e o toque num segundo pino não achava o item. Redesenha para renovar os IDs.
        await redesenharPinosAgora();
      }
      if (querAgrupar) return;
      if (!trajeto) return;
      const linhas = await mapa.addPolylines([
        {
          path: trajeto.pontos,
          strokeColor: COR_TIPO.role,
          strokeWeight: 5,
          geodesic: false,
        },
      ]);
      const bandeira = await mapa.addMarkers([
        {
          coordinate: trajeto.destino,
          iconUrl: "mapa/destino.png",
          iconSize: { width: 28, height: 28 },
          iconAnchor: { x: 6, y: 26 },
          zIndex: 5,
        },
      ]);
      // Paradas numeradas: bolinhas discretas (Q17).
      const paradas = trajeto.paradas.length ?
        await mapa.addCircles(
          trajeto.paradas.map((p) => ({
            center: p,
            radius: 220,
            fillColor: "#FFFFFF",
            fillOpacity: 0.95,
            strokeColor: COR_TIPO.role,
            strokeWeight: 3,
            clickable: false,
          })),
        ) :
        [];
      trajetoIds.current = { linhas, marcadores: bandeira, circulos: paradas };
      ignorarIdle();
      if (trajeto.enquadrar !== false) await mapa.fitBounds(limites(trajeto.pontos) as never, 90);
    });

  const desenharCamada = () =>
    fila(async () => {
      const mapa = mapaRef.current;
      if (!mapa) return;
      const antigos = camadaIds.current;
      if (antigos.linhas.length) await mapa.removePolylines(antigos.linhas);
      if (antigos.poligonos.length) await mapa.removePolygons(antigos.poligonos);
      camadaIds.current = { linhas: [], poligonos: [] };
      const camada = propsRef.current.camada;
      if (!camada) return;
      const LOTE = 150;
      const poligonos: string[] = [];
      // Estados primeiro: ficam por baixo das cidades.
      const areas = [
        ...camada.estados.map((paths) => ({ paths, fillOpacity: 0.12 })),
        ...camada.contornos.map((paths) => ({ paths, fillOpacity: 0.28 })),
      ];
      for (let i = 0; i < areas.length; i += LOTE) {
        poligonos.push(
          ...(await mapa.addPolygons(
            areas.slice(i, i + LOTE).map(({ paths, fillOpacity }) => ({
              paths,
              fillColor: COR_TIPO.role,
              fillOpacity,
              strokeColor: COR_TIPO.role,
              strokeOpacity: 0.7,
              strokeWeight: 1,
              clickable: false,
            })),
          )),
        );
      }
      const linhas: string[] = [];
      for (let i = 0; i < camada.tracados.length; i += LOTE) {
        linhas.push(
          ...(await mapa.addPolylines(
            camada.tracados.slice(i, i + LOTE).map((path) => ({
              path,
              strokeColor: "#FF8A3D",
              strokeWeight: 3,
              geodesic: false,
              clickable: false,
            })),
          )),
        );
      }
      camadaIds.current = { linhas, poligonos };
      const todos = camada.tracados.flat();
      if (todos.length > 1) {
        ignorarIdle();
        await mapa.setPadding({ top: 150, left: 0, right: 0, bottom: propsRef.current.paddingInferior });
        await mapa.fitBounds(limites(todos) as never, 40);
      }
    });

  const aplicarPadding = () =>
    fila(async () => {
      ignorarIdle();
      await mapaRef.current?.setPadding({
        // O topo (busca e chips) cobre ~150 px: o pino de saída não pode ficar atrás dele.
        top: 150,
        left: 0,
        right: 0,
        bottom: propsRef.current.paddingInferior,
      });
    });

  const redesenharTudo = () => {
    void desenharPinos();
    void aplicarPadding();
    void desenharTrajeto();
    void desenharCamada();
    setCirculoPronto((n) => n + 1);
  };

  useEffect(() => {
    if (prontoRef.current) void desenharPinos();
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [props.pinos]);

  useEffect(() => {
    if (prontoRef.current) void trocarSelecionado();
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [props.selecionadoId]);

  useEffect(() => {
    if (prontoRef.current) void desenharTrajeto();
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [props.trajeto]);

  useEffect(() => {
    if (prontoRef.current) void desenharCamada();
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [props.camada]);

  useEffect(() => {
    if (prontoRef.current) void aplicarPadding();
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [props.paddingInferior]);

  useEffect(() => {
    const c = props.comando;
    if (!c || !prontoRef.current) return;
    void fila(async () => {
      ignorarIdle();
      if (c.pontos && c.pontos.length > 1) {
        await mapaRef.current?.fitBounds(limites(c.pontos) as never, 60);
        return;
      }
      await mapaRef.current?.setCamera({
        coordinate: c.centro,
        zoom: c.zoom,
        animate: true,
      });
    });
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [props.comando]);

  // Borda do raio da busca: fica no mapa enquanto a busca vale, e acompanha o centro e o raio.
  useEffect(() => {
    const c = props.circulo;
    if (!c || !prontoRef.current) return;
    let ativo = true;
    let ids: string[] = [];
    void fila(async () => {
      const mapa = mapaRef.current;
      if (!mapa || !ativo) return;
      ids = await mapa.addCircles([
        {
          center: c.centro,
          radius: c.raioKm * 1000,
          fillColor: COR_TIPO.role,
          fillOpacity: 0.04,
          strokeColor: COR_TIPO.role,
          strokeOpacity: 0.85,
          strokeWeight: 3,
          clickable: false,
        },
      ]);
    });
    return () => {
      ativo = false;
      void fila(async () => {
        if (ids.length) await mapaRef.current?.removeCircles(ids).catch(() => undefined);
        ids = [];
      });
    };
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [props.circulo, circuloPronto]);

  return createElement("capacitor-google-map", {
    ref: elRef,
    class: styles.mapaNativo,
  });
};
