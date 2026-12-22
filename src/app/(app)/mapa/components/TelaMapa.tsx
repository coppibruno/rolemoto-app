"use client";

import dynamic from "next/dynamic";
import { useRouter, useSearchParams } from "next/navigation";
import { type CSSProperties, useCallback, useEffect, useMemo, useRef, useState } from "react";
import { usarMapaNativo } from "@/lib/mapa/plataforma";
import { mapaService } from "@/lib/mapa/mapa.service";
import {
  CENTRO_SUL,
  JANELAS_MAPA_DIAS,
  RAIOS_MAPA_KM,
  ZOOM_SUL,
  distanciaKm,
  zoomParaRaio,
  type CardMapa,
  type Coord,
  type PinoMapa,
  type TrajetoMapa,
  PREFIXO_PINO_RELAMPAGO,
  pinoDoRelampago,
  type RelampagoMapa,
} from "@/lib/mapa/tipos";
import { relampagoService } from "@/lib/mapa/relampago.service";
import { useLocalizacaoFeed } from "../../feed/hooks/useLocalizacaoFeed";
import { SeletorLocalizacao } from "../../feed/components/SeletorLocalizacao";
import { TIPOS_TODOS, useFiltrosMapa } from "../hooks/useFiltrosMapa";
import { usePinosMapa } from "../hooks/usePinosMapa";
import { useRelampagos } from "../hooks/useRelampagos";
import { CardRelampago } from "./CardRelampago";
import { SheetCriarRelampago } from "./SheetCriarRelampago";
import { useSubidaBanners } from "@/components/botao-mapa/useSubidaBanners";
import estilosRelampago from "../relampago.module.css";
import type { ComandoCamera, PropsMapaTela } from "../tipos-mapa";
import { useEstadoRetorno } from "@/hooks/useEstadoRetorno";
import { BarraFiltrosMapa } from "./BarraFiltrosMapa";
import { CardPreviaMapa } from "./CardPreviaMapa";
import { EstadoVazioMapa } from "./EstadoVazioMapa";
import { ListaItensPonto } from "./ListaItensPonto";
import { PlacarDesbravado } from "./PlacarDesbravado";
import { FolhaCompartilhar } from "@/components/compartilhar/FolhaCompartilhar";
import { useCompartilhar } from "@/components/compartilhar/useCompartilhar";
import { paramsDesbravado } from "@/lib/compartilhar/params-conteudo";
import { useDesbravado } from "../hooks/useDesbravado";
import styles from "../mapa.module.css";

const MapaNativo = dynamic(() => import("./MapaNativo").then((m) => m.MapaNativo), { ssr: false });
const MapaWeb = dynamic(() => import("./MapaWeb").then((m) => m.MapaWeb), { ssr: false });

/** Altura do menu inferior: o mapa vai até o fim da tela, por baixo dele. */
const ALTURA_MENU_PX = 88;
/** "Buscar nesta área" aparece quando o centro anda mais que 30% do raio. */
const FRACAO_BUSCAR_AREA = 0.3;

const numero = (v: string | null): number | null => {
  if (v === null || v === "") return null;
  const n = Number(v);
  return Number.isFinite(n) ? n : null;
};

export const TelaMapa = () => {
  const router = useRouter();
  // SPEC 085: o Mapa é de todos; "Fechar" volta para a tela anterior (ou o Explorar, sem histórico).
  const fecharMapa = () => {
    if (window.history.length > 1) router.back();
    else router.replace("/explorar");
  };
  const params = useSearchParams();
  const localizacao = useLocalizacaoFeed();
  const { filtros, pronto, alternarTipo, mostrarTudo, definirRaio, definirDias } = useFiltrosMapa({
    tipos: params.get("tipos"),
    raio: params.get("raio"),
  });

  // Mapa nativo só onde está validado; se ele falhar ao abrir (chave, plugin), cai no mapa web.
  const [nativoFalhou, setNativoFalhou] = useState(false);
  const nativo = useMemo(() => usarMapaNativo(), []) && !nativoFalhou;

  // Centro da busca: GPS/ponto escolhido, ou o Sul quando não há permissão (Q13).
  const [centroBusca, setCentroBusca] = useState<Coord | null>(null);
  const [semPonto, setSemPonto] = useState(false);
  const [centroAtual, setCentroAtual] = useState<Coord | null>(null);
  const [inicial, setInicial] = useState<{ centro: Coord; zoom: number } | null>(null);
  const [comando, setComando] = useState<ComandoCamera | null>(null);
  const contador = useRef(0);

  const irPara = useCallback((centro: Coord, zoom: number) => {
    setCentroBusca(centro);
    setCentroAtual(centro);
    setComando({ id: ++contador.current, centro, zoom });
  }, []);

  const ponto = localizacao.ponto;
  const status = localizacao.status;
  useEffect(() => {
    if (!pronto || centroBusca) return;
    const urlLat = numero(params.get("lat"));
    const urlLng = numero(params.get("lng"));
    const base: Coord | null =
      urlLat !== null && urlLng !== null ? { lat: urlLat, lng: urlLng } : ponto ? { lat: ponto.lat, lng: ponto.lng } : null;
    if (base) {
      setCentroBusca(base);
      setCentroAtual(base);
      setInicial({ centro: base, zoom: zoomParaRaio(filtros.raioKm) });
      setSemPonto(false);
      return;
    }
    if (status === "negado" || status === "indisponivel") {
      setCentroBusca(CENTRO_SUL);
      setCentroAtual(CENTRO_SUL);
      setInicial({ centro: CENTRO_SUL, zoom: ZOOM_SUL });
      setSemPonto(true);
    }
  }, [pronto, centroBusca, ponto, status, params, filtros.raioKm]);

  // Quem escolheu um ponto depois (aviso sem GPS ou ◎) reposiciona o mapa.
  const escolherEndereco = (lat: number, lng: number, label: string) => {
    localizacao.escolherEndereco(lat, lng, label);
    setSemPonto(false);
    irPara({ lat, lng }, zoomParaRaio(filtros.raioKm));
  };

  const { pinos, carregando, erro, truncado, recarregar, carregou } = usePinosMapa({
    centro: centroBusca,
    raioKm: filtros.raioKm,
    tipos: filtros.tipos,
    dias: filtros.dias,
    ativo: pronto,
  });

  // "Onde já rodei" (E2): camada pessoal no lugar dos pinos.
  const [rodei, setRodei] = useState(false);

  // SPEC 083 — rolê relâmpago: sobreposição independente dos chips de tipo.
  const [relampagoLigado, setRelampagoLigado] = useState(true);
  const [criandoRelampago, setCriandoRelampago] = useState(false);
  const [avisoGps, setAvisoGps] = useState(false);
  const { relampagos, atualizar: atualizarRelampagos, adicionar: adicionarRelampago } = useRelampagos({
    centro: centroBusca,
    raioKm: filtros.raioKm,
    ativo: pronto && !rodei && relampagoLigado,
  });
  const relampagosVisiveis = useMemo(
    () => (relampagoLigado && !rodei ? relampagos : []),
    [relampagoLigado, rodei, relampagos],
  );
  const pinosRelampago = useMemo(() => relampagosVisiveis.map(pinoDoRelampago), [relampagosVisiveis]);
  const pinosNoMapa = useMemo(() => [...pinos, ...pinosRelampago], [pinos, pinosRelampago]);

  // Última posição conhecida (para o push de proximidade): no máximo 1 vez por abertura do Mapa.
  const posicaoEnviada = useRef(false);
  useEffect(() => {
    if (posicaoEnviada.current || !ponto || ponto.origem !== "gps") return;
    posicaoEnviada.current = true;
    relampagoService.posicao(ponto.lat, ponto.lng).catch(() => undefined);
  }, [ponto]);
  const desbravado = useDesbravado(rodei);
  // Rota Biker: pontos fixos pelo Brasil, sem raio.
  const rotaBikerAtivo = !rodei && filtros.tipos.length === 1 && filtros.tipos[0] === "rotabiker";
  const compartilharMapa = useCompartilhar(
    desbravado.dados && desbravado.malha ? paramsDesbravado(desbravado.dados, desbravado.malha) : null,
  );

  // Ao escolher Rota Biker, a câmera enquadra todos os pontos que chegarem.
  const enquadradoRB = useRef(false);
  useEffect(() => {
    if (!rotaBikerAtivo) {
      enquadradoRB.current = false;
      return;
    }
    // Só com pinos Rota Biker: logo após trocar de chip ainda estão na tela os do tipo anterior.
    if (enquadradoRB.current || carregando || pinos.length < 2) return;
    if (!pinos.every((p) => p.tipo === "rotabiker")) return;
    enquadradoRB.current = true;
    const centro = { lat: pinos[0].lat, lng: pinos[0].lng };
    setComando({
      id: ++contador.current,
      centro,
      zoom: ZOOM_SUL,
      pontos: pinos.map((p) => ({ lat: p.lat, lng: p.lng })),
    });
  }, [rotaBikerAtivo, carregando, pinos]);

  // Seleção, card e trajeto.
  const [selecionado, setSelecionado] = useState<PinoMapa | null>(null);
  const [card, setCard] = useState<CardMapa | null>(null);
  const [erroCard, setErroCard] = useState(false);
  const [trajeto, setTrajeto] = useState<TrajetoMapa | null>(null);
  const [lista, setLista] = useState<PinoMapa[] | null>(null);
  const [erroMapa, setErroMapa] = useState("");
  const [tracando, setTracando] = useState(false);
  const [camera, setCamera] = useState<{ centro: Coord; zoom: number } | null>(null);
  const pedido = useRef(0);

  const carregarCard = useCallback((pino: PinoMapa, enquadrar = true) => {
    const numeroPedido = ++pedido.current;
    setCard(null);
    setErroCard(false);
    setTrajeto(null);
    setTracando(false);
    mapaService
      .item(pino.tipo, pino.id)
      .then(async (item) => {
        if (numeroPedido !== pedido.current) return;
        setCard(item);
        if (item.tipo !== "role") return;
        // Só desenha quando a rota pelas ruas chegar: a linha reta antes dela "pulava" na tela.
        // Sem rota (falha ou sem chave), cai na linha reta.
        setTracando(true);
        const rota = await mapaService.rota(pino.id).catch(() => []);
        if (numeroPedido !== pedido.current) return;
        setTracando(false);
        setTrajeto({
          pontos: rota.length >= 2 ? rota : item.trajeto,
          paradas: item.paradas.map((p) => ({ lat: p.lat, lng: p.lng })),
          destino: item.destino,
          enquadrar,
        });
      })
      .catch(() => {
        if (numeroPedido === pedido.current) setErroCard(true);
      });
  }, []);

  const selecionar = useCallback(
    (pino: PinoMapa) => {
      setLista(null);
      setSelecionado(pino);
      if (pino.relampago) {
        // O card do relâmpago já vem completo na lista: não há `/mapa/item`.
        pedido.current += 1;
        setCard(null);
        setTrajeto(null);
        setErroCard(false);
        return;
      }
      carregarCard(pino);
    },
    [carregarCard],
  );

  const fechar = useCallback(() => {
    pedido.current += 1;
    setSelecionado(null);
    setCard(null);
    setTrajeto(null);
    setTracando(false);
    setLista(null);
  }, []);

  // No app nativo o toque num elemento HTML também chega ao mapa que está atrás: sem este
  // filtro, tocar no card fecharia o próprio card antes de navegar.
  const ultimoToqueHtml = useRef(0);
  useEffect(() => {
    const marcar = (e: Event) => {
      if ((e.target as HTMLElement | null)?.closest?.("[data-card-mapa]")) {
        ultimoToqueHtml.current = Date.now();
      }
    };
    document.addEventListener("pointerdown", marcar, true);
    document.addEventListener("touchstart", marcar, true);
    return () => {
      document.removeEventListener("pointerdown", marcar, true);
      document.removeEventListener("touchstart", marcar, true);
    };
  }, []);
  // Depois de publicar um relâmpago o card abre sozinho: toque atrasado do mapa não o fecha.
  const protegerSelecaoAte = useRef(0);
  const tocarVazio = useCallback(() => {
    if (Date.now() - ultimoToqueHtml.current < 700) return;
    if (Date.now() < protegerSelecaoAte.current) return;
    fechar();
  }, [fechar]);

  // Pino que sumiu da busca nova não fica com card órfão.
  useEffect(() => {
    if (selecionado?.relampago) return;
    if (selecionado && carregou && !carregando && !pinos.some((p) => p.id === selecionado.id)) fechar();
  }, [pinos, carregando, carregou, selecionado, fechar]);

  // Relâmpago que acabou (ou foi encerrado/escondido) some junto com o card.
  const relampagoSelecionado: RelampagoMapa | null = selecionado?.relampago ?
    relampagosVisiveis.find((r) => `${PREFIXO_PINO_RELAMPAGO}${r.id}` === selecionado.id) ?? null :
    null;
  const relampagosCarregados = useRef(false);
  useEffect(() => {
    if (relampagos.length > 0) relampagosCarregados.current = true;
  }, [relampagos]);
  useEffect(() => {
    if (selecionado?.relampago && !relampagoSelecionado && relampagosCarregados.current) fechar();
  }, [selecionado, relampagoSelecionado, fechar]);

  // Link de push (`/mapa?relampago=ID`): abre o card do pin assim que ele chegar.
  const relampagoDoLink = params.get("relampago");
  const linkTratado = useRef<string | null>(null);
  useEffect(() => {
    if (!relampagoDoLink || linkTratado.current === relampagoDoLink) return;
    const alvo = relampagos.find((r) => r.id === relampagoDoLink);
    if (!alvo) return;
    linkTratado.current = relampagoDoLink;
    selecionar(pinoDoRelampago(alvo));
    irPara({ lat: alvo.lat, lng: alvo.lng }, 15);
  }, [relampagoDoLink, relampagos, selecionar, irPara]);

  const aoCriarRelampago = useCallback(
    (r: RelampagoMapa) => {
      protegerSelecaoAte.current = Date.now() + 2500;
      setCriandoRelampago(false);
      setRelampagoLigado(true);
      adicionarRelampago(r);
      selecionar(pinoDoRelampago(r));
      // Depois de publicar, o mapa centraliza no pin.
      irPara({ lat: r.lat, lng: r.lng }, 15);
    },
    [adicionarRelampago, selecionar, irPara],
  );

  // GPS negado: aviso em vez da sheet. Consulta a permissão de agora, não a lembrada de antes.
  const abrirCriarRelampago = async () => {
    let negado = status === "negado";
    try {
      const estado = await navigator.permissions?.query({ name: "geolocation" });
      if (estado) negado = estado.state === "denied";
    } catch {
      // Sem a API de permissões (WebView antigo): vale o que a tela já sabia.
    }
    setAvisoGps(negado);
    setCriandoRelampago(!negado);
  };

  // SPEC 093 AB5: o atalho "Rolê relâmpago" abre `/mapa?criar=relampago` com a sheet já aberta.
  const criarPorLink = useRef(false);
  const pedeCriarRelampago = params.get("criar") === "relampago";
  useEffect(() => {
    if (!pedeCriarRelampago || criarPorLink.current || rodei) return;
    criarPorLink.current = true;
    void abrirCriarRelampago();
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [pedeCriarRelampago, rodei]);

  // SPEC 093 AB10: "Ver no mapa" da tela de Conquistas abre `/mapa?rodei=1` já com "Onde já rodei" ligado.
  const rodeiPorLink = useRef(false);
  const pedeRodei = params.get("rodei") === "1";
  useEffect(() => {
    if (!pedeRodei || rodeiPorLink.current) return;
    rodeiPorLink.current = true;
    setRodei(true);
  }, [pedeRodei]);

  // Altura do painel de baixo (card ou lista), para o `setPadding` do mapa.
  const painelRef = useRef<HTMLDivElement | null>(null);
  const [alturaPainel, setAlturaPainel] = useState(0);
  const temPainel = Boolean(selecionado || lista);
  useEffect(() => {
    const el = painelRef.current;
    if (!el || !temPainel) {
      setAlturaPainel(0);
      return;
    }
    const medir = () => setAlturaPainel(Math.round(el.getBoundingClientRect().height));
    medir();
    const obs = new ResizeObserver(medir);
    obs.observe(el);
    return () => obs.disconnect();
  }, [temPainel, card, lista]);

  // Com o placar do "Onde já rodei" (~170 px) o enquadramento também precisa deixar o espaço.
  // Rolê: o card cresce quando os detalhes chegam; o enquadramento já reserva a altura final.
  const alturaReservada = selecionado?.tipo === "role" ? Math.max(alturaPainel, 270) : alturaPainel;
  const paddingInferior = rodei ? 170 + ALTURA_MENU_PX : temPainel ? alturaReservada + ALTURA_MENU_PX : 0;

  // Banner fixo embaixo (rolê ao vivo, instalar app) cobria "Relâmpago", GPS, "Fechar" e o card do pino.
  const subidaBanners = useSubidaBanners();
  const sobraBanner =
    subidaBanners === null
      ? "0px"
      : `max(0px, calc(${subidaBanners}px - ${ALTURA_MENU_PX}px - env(safe-area-inset-bottom, 0px)))`;

  // "Buscar nesta área" (Q2).
  const mostrarBuscarArea =
    !rodei &&
    !rotaBikerAtivo &&
    Boolean(centroBusca && centroAtual) &&
    distanciaKm(centroAtual as Coord, centroBusca as Coord) > filtros.raioKm * FRACAO_BUSCAR_AREA;

  const buscarNestaArea = () => {
    if (!centroAtual) return;
    setCentroBusca(centroAtual);
  };

  const recentrar = async () => {
    if (ponto && ponto.origem === "gps") {
      irPara({ lat: ponto.lat, lng: ponto.lng }, zoomParaRaio(filtros.raioKm));
      return;
    }
    await localizacao.usarGps();
  };

  // GPS que chegou depois do clique em ◎: leva o mapa até lá.
  const pontoAnterior = useRef<string | null>(null);
  useEffect(() => {
    if (!ponto || ponto.origem !== "gps") return;
    const chave = `${ponto.lat},${ponto.lng}`;
    if (pontoAnterior.current !== null && pontoAnterior.current !== chave && centroBusca) {
      irPara({ lat: ponto.lat, lng: ponto.lng }, zoomParaRaio(filtros.raioKm));
      setSemPonto(false);
    }
    pontoAnterior.current = chave;
  }, [ponto, centroBusca, filtros.raioKm, irPara]);

  const trocarRaio = (raio: (typeof RAIOS_MAPA_KM)[number]) => {
    definirRaio(raio);
    if (centroBusca) {
      setComando({ id: ++contador.current, centro: centroBusca, zoom: zoomParaRaio(raio) });
    }
  };

  const ampliar = () => {
    const proximo = RAIOS_MAPA_KM.find((r) => r > filtros.raioKm);
    if (proximo) trocarRaio(proximo);
  };

  const propsMapa: PropsMapaTela | null = inicial ?
    {
      pinos: rodei ? [] : pinosNoMapa,
      selecionadoId: selecionado?.id ?? null,
      centroInicial: inicial.centro,
      zoomInicial: inicial.zoom,
      comando,
      trajeto,
      paddingInferior,
      circulo: rodei || rotaBikerAtivo || !centroBusca ? null : { id: 0, centro: centroBusca, raioKm: filtros.raioKm },
      camada: rodei ? desbravado.camada : null,
      onSelecionar: selecionar,
      onSelecionarGrupo: (grupo) => {
        setSelecionado(null);
        setCard(null);
        setTrajeto(null);
        setLista(grupo);
      },
      onTocarVazio: tocarVazio,
      onMoverCentro: setCentroAtual,
      onCamera: (centro, zoom) => setCamera({ centro, zoom }),
      onErro: setErroMapa,
      onFalhaNativa: () => {
        setErroMapa("");
        setNativoFalhou(true);
      },
    } :
    null;

  // Voltar do detalhe (ou de outra aba) devolve o mapa como a pessoa deixou (SPEC 082 ajuste de uso).
  type EstadoMapa = {
    centroBusca: Coord | null;
    camera: { centro: Coord; zoom: number } | null;
    selecionado: PinoMapa | null;
    rodei: boolean;
    semPonto: boolean;
  };
  useEstadoRetorno<EstadoMapa>(
    "mapa",
    { centroBusca, camera, selecionado, rodei, semPonto },
    (salvo) => {
      if (!salvo?.centroBusca) return;
      const cam = salvo.camera ?? { centro: salvo.centroBusca, zoom: ZOOM_SUL };
      setCentroBusca(salvo.centroBusca);
      // O centro "atual" volta igual ao da busca: restaurar não é a pessoa arrastando o mapa.
      setCentroAtual(salvo.centroBusca);
      setCamera(cam);
      setInicial({ centro: cam.centro, zoom: cam.zoom });
      setSemPonto(salvo.semPonto);
      setRodei(salvo.rodei);
      if (salvo.selecionado && !salvo.rodei) {
        setSelecionado(salvo.selecionado);
        if (!salvo.selecionado.relampago) carregarCard(salvo.selecionado, false);
      }
    },
  );

  const vazio = !rodei && !rotaBikerAtivo && !carregando && !erro && centroBusca !== null && pinos.length === 0;

  // Sem este aviso a Rota Biker vazia deixava só o mapa, sem dizer que não achou nada.
  const rotaBikerVazia = rotaBikerAtivo && !carregando && !erro && centroBusca !== null && pinos.length === 0;

  return (
    <div className={styles.tela} style={{ "--sobra-banner": sobraBanner } as CSSProperties}>
      {propsMapa ? (nativo ? <MapaNativo {...propsMapa} /> : <MapaWeb {...propsMapa} />) : (
        <div className={styles.carregandoMapa} role="status">Localizando você…</div>
      )}

      <BarraFiltrosMapa
        tipos={filtros.tipos}
        raioKm={filtros.raioKm}
        dias={filtros.dias}
        onDias={definirDias}
        onAlternarTipo={alternarTipo}
        onRaio={trocarRaio}
        onIrPara={(lat, lng) => irPara({ lat, lng }, 11)}
        semRaio={rotaBikerAtivo}
        relampagoLigado={relampagoLigado}
        onRelampago={() => setRelampagoLigado((v) => !v)}
        rodeiAtivo={rodei}
        onRodei={() => {
          fechar();
          setRodei((v) => !v);
        }}
      />

      {semPonto && !rodei ? (
        <div className={styles.aviso} role="status" data-card-mapa>
          <span>Ative a localização ou escolha um ponto</span>
          <button type="button" onClick={localizacao.abrirSeletor}>Escolher ponto</button>
        </div>
      ) : null}

      {mostrarBuscarArea ? (
        <button type="button" className={`${styles.buscarArea} ${semPonto && !rodei ? styles.buscarAreaAbaixo : ""}`} onClick={buscarNestaArea} data-card-mapa>
          Buscar nesta área
        </button>
      ) : null}

      {erroMapa ? <p className={styles.erroMapa} role="alert">{erroMapa}</p> : null}
      {erro ? (
        <button type="button" className={styles.erroBusca} onClick={recarregar} data-card-mapa>
          {erro} Tentar de novo
        </button>
      ) : null}
      {truncado ? (
        <p className={styles.avisoTruncado} role="status">Mostrando os pontos mais próximos. Reduza o raio para ver todos.</p>
      ) : null}
      {carregando && pinos.length === 0 ? <p className={styles.carregandoPinos} role="status">Buscando…</p> : null}

      <button
        type="button"
        onClick={fecharMapa}
        aria-label="Fechar mapa"
        className={styles.botaoLista}
        style={{ bottom: `calc(${paddingInferior || ALTURA_MENU_PX + (vazio || rotaBikerVazia ? 110 : 0)}px + 16px + env(safe-area-inset-bottom, 0px) + var(--sobra-banner, 0px))` }}
        data-card-mapa
      >
        <span className="material-symbols-outlined" aria-hidden>close</span>
        Fechar
      </button>

      {rodei ? null : (
        <button
          type="button"
          className={estilosRelampago.botao}
          style={{ bottom: `calc(${paddingInferior || ALTURA_MENU_PX + (vazio || rotaBikerVazia ? 110 : 0)}px + 76px + env(safe-area-inset-bottom, 0px) + var(--sobra-banner, 0px))` }}
          onClick={() => void abrirCriarRelampago()}
          aria-label="Criar rolê relâmpago"
          data-card-mapa
        >
          <span className="material-symbols-outlined" aria-hidden>bolt</span>
          <span className={estilosRelampago.botaoRotulo}>Relâmpago</span>
        </button>
      )}

      {avisoGps ? (
        <div className={estilosRelampago.aviso} role="alert" data-card-mapa>
          Para criar um rolê relâmpago o Rolemoto precisa da sua localização. Ative o GPS e permita o acesso
          nos ajustes do aparelho.
          <button type="button" className={estilosRelampago.avisoBotao} onClick={() => { setAvisoGps(false); setCriandoRelampago(true); }}>
            Tentar de novo
          </button>
          <button type="button" className={estilosRelampago.avisoBotao} onClick={() => setAvisoGps(false)}>
            Fechar
          </button>
        </div>
      ) : null}

      {criandoRelampago ? (
        <SheetCriarRelampago onFechar={() => setCriandoRelampago(false)} onCriado={aoCriarRelampago} />
      ) : null}

      {rodei ? null : (
      <button
        type="button"
        className={styles.botaoGps}
        style={{ bottom: `calc(${paddingInferior || ALTURA_MENU_PX + (vazio || rotaBikerVazia ? 110 : 0)}px + 16px + env(safe-area-inset-bottom, 0px) + var(--sobra-banner, 0px))` }}
        onClick={() => void recentrar()}
        aria-label="Voltar para a minha localização"
        data-card-mapa
      >
        <span className="material-symbols-outlined" aria-hidden>my_location</span>
      </button>
      )}

      {vazio && !temPainel ? (
        <EstadoVazioMapa
          dias={filtros.dias}
          podeAmpliar={filtros.raioKm < 500}
          filtrado={filtros.tipos.length < TIPOS_TODOS.length}
          onMostrarTudo={mostrarTudo}
          onAmpliar={ampliar}
          proximaJanela={JANELAS_MAPA_DIAS.find((d) => d > filtros.dias) ?? null}
          onMaisDias={() => {
            const proxima = JANELAS_MAPA_DIAS.find((d) => d > filtros.dias);
            if (proxima) definirDias(proxima);
          }}
        />
      ) : null}

      {rotaBikerVazia && !temPainel ? (
        <div className={styles.vazio} role="status">
          <p className={styles.vazioTitulo}>Nenhum ponto da Rota Biker ainda</p>
          <div className={styles.vazioAcoes}>
            <button type="button" className={styles.botaoPrimario} onClick={mostrarTudo}>
              Mostrar tudo
            </button>
          </div>
        </div>
      ) : null}

      {rodei ? (
        <div className={styles.painel}>
          <PlacarDesbravado
            dados={desbravado.dados}
            carregando={desbravado.carregando}
            erro={desbravado.erro}
            onCompartilhar={compartilharMapa.abrir}
            onTentarDeNovo={desbravado.recarregar}
          />
        </div>
      ) : null}
      <FolhaCompartilhar controle={compartilharMapa} />

      <div ref={painelRef} className={styles.painel}>
        {relampagoSelecionado ? (
          <CardRelampago
            relampago={relampagoSelecionado}
            origem={ponto ? { lat: ponto.lat, lng: ponto.lng } : null}
            onFechar={fechar}
            onMudou={() => void atualizarRelampagos()}
          />
        ) : null}
        {selecionado && !selecionado.relampago ? (
          <CardPreviaMapa
            pino={selecionado}
            card={card}
            erro={erroCard}
            origem={ponto ? { lat: ponto.lat, lng: ponto.lng } : null}
            onFechar={fechar}
            onTentarDeNovo={() => carregarCard(selecionado)}
            tracando={tracando}
          />
        ) : null}
        {lista ? <ListaItensPonto pinos={lista} onEscolher={selecionar} onFechar={() => setLista(null)} /> : null}
      </div>

      {localizacao.seletorAberto ? (
        <SeletorLocalizacao
          onFechar={localizacao.fecharSeletor}
          onUsarGps={localizacao.usarGps}
          onEscolher={escolherEndereco}
        />
      ) : null}
    </div>
  );
};
