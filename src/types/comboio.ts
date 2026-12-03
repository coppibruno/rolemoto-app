/** SPEC 072 — comboio (espelho de `functions/src/types/comboio.ts`). */

export type EstadoItemComboio = "ok" | "sem_sinal";

export type PessoaComboio = {
  uid: string;
  nome: string;
  fotoUrl: string;
};

export type ItemComboio = PessoaComboio & {
  lat: number;
  lng: number;
  velocidadeKmh: number | null;
  estado: EstadoItemComboio;
  atualizadoEm: string;
  /** Mochilinha na garupa (par fundido). */
  acompanhante?: PessoaComboio;
  /** Só para o líder. */
  afastado?: boolean;
  /** Só para o líder. */
  distanciaVizinhoM?: number | null;
};

export type RespostaComboio = {
  status: "agendado" | "ao_vivo" | "encerrado";
  itens: ItemComboio[];
  eu: { compartilhando: boolean; souLider: boolean };
  config: { intervaloEnvioSeg: number; semSinalSeg: number };
  agora: string;
};

export type PosicaoComboio = {
  lat: number;
  lng: number;
  precisaoM?: number | null;
  velocidadeKmh?: number | null;
  rumo?: number | null;
};
