/** SPEC 072 — comboio (localização ao vivo no rolê). */

/** Doc de `rolespresenca` (id `{roleId}_{uid}`). Datas em ISO. */
export type PresencaComboio = {
  id: string;
  roleId: string;
  usuarioId: string;
  /** `null` entre ligar o compartilhamento e a primeira posição. */
  lat: number | null;
  lng: number | null;
  precisaoM: number | null;
  velocidadeKmh: number | null;
  rumo: number | null;
  /** Última posição; `null` antes da primeira. */
  atualizadoEm: string | null;
  afastadoDesde: string | null;
  alertaEnviadoEm: string | null;
  compartilhandoDesde: string;
  /** SPEC 088: gravação pausada (ISO). Limpo na primeira posição depois de retomar. */
  pausadoEm: string | null;
};

export type PosicaoPresenca = {
  lat: number;
  lng: number;
  precisaoM: number | null;
  velocidadeKmh: number | null;
  rumo: number | null;
  atualizadoEm: string;
};

export type EpisodioPresenca = {
  afastadoDesde: string | null;
  alertaEnviadoEm: string | null;
};

/** SPEC 088: `pausado` = piloto pausou a gravação (não conta como fora). */
export type EstadoItemComboio = "ok" | "sem_sinal" | "pausado";

export type PessoaComboio = {
  uid: string;
  nome: string;
  fotoUrl: string;
};

/** Item do `GET /roles/:id/comboio`. */
export type ItemComboio = PessoaComboio & {
  lat: number;
  lng: number;
  velocidadeKmh: number | null;
  estado: EstadoItemComboio;
  atualizadoEm: string;
  /** Mochilinha na garupa (par fundido, SPEC 070). */
  acompanhante?: PessoaComboio;
  /** Só para o líder. */
  afastado?: boolean;
  /** Só para o líder. `null` quando não há vizinho com sinal. */
  distanciaVizinhoM?: number | null;
};

export type RespostaComboio = {
  status: "agendado" | "ao_vivo" | "encerrado";
  itens: ItemComboio[];
  /** Ligou o compartilhamento mas o GPS ainda não mandou a 1ª posição. */
  aguardandoSinal: PessoaComboio[];
  eu: {compartilhando: boolean; souLider: boolean};
  config: {intervaloEnvioSeg: number; semSinalSeg: number};
  agora: string;
};
