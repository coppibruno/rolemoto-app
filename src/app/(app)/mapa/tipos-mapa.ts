import type { Coord, PinoMapa, TrajetoMapa } from "@/lib/mapa/tipos";

/** Mover a câmera por ordem da tela (o `id` muda a cada ordem). */
export type ComandoCamera = {
  id: number;
  centro: Coord;
  zoom: number;
  /** Se vier, a câmera enquadra todos estes pontos em vez de ir para `centro`/`zoom`. */
  pontos?: Coord[];
};

/** "Onde já rodei" (E2): traçados e contornos das cidades desbravadas. */
export type CamadaDesbravado = {
  tracados: Coord[][];
  contornos: Coord[][];
  /** Estados e províncias por onde passou, inteiros, em tom claro sob as cidades. */
  estados: Coord[][];
};

export type CirculoRaio = { id: number; centro: Coord; raioKm: number };

/** Borda do raio da busca: fica no mapa enquanto a busca vale. */

/** Interface comum de `MapaNativo` e `MapaWeb`: a tela não sabe qual está em uso. */
export type PropsMapaTela = {
  pinos: PinoMapa[];
  selecionadoId: string | null;
  centroInicial: Coord;
  zoomInicial: number;
  comando: ComandoCamera | null;
  trajeto: TrajetoMapa | null;
  /** Altura (px) do card de prévia, para ele não esconder o pino selecionado. */
  paddingInferior: number;
  circulo: CirculoRaio | null;
  /** Quando existe, a tela esconde os pinos e mostra só a camada pessoal. */
  camada: CamadaDesbravado | null;
  onSelecionar: (pino: PinoMapa) => void;
  onSelecionarGrupo: (pinos: PinoMapa[]) => void;
  onTocarVazio: () => void;
  /** Só movimento do usuário: `fitBounds` e `setCamera` do app não disparam. */
  onMoverCentro: (centro: Coord) => void;
  /** Toda parada de câmera (gesto ou ordem do app), para a tela lembrar onde estava. */
  onCamera: (centro: Coord, zoom: number) => void;
  onErro: (mensagem: string) => void;
  /** O SDK nativo não abriu: a tela troca para o mapa web em vez de ficar vazia. */
  onFalhaNativa?: () => void;
};
