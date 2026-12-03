/** SPEC 073 — SOS no rolê (`rolessos`, `rolessosresposta`). */

export const TIPOS_SOS = [
  "pane_moto",
  "acidente",
  "mal_estar",
  "perdido",
  "outro",
] as const;

export type TipoSos = (typeof TIPOS_SOS)[number];

export type StatusSos = "aberto" | "resolvido";

export type PosicaoSos = {
  lat: number;
  lng: number;
  precisaoM: number | null;
  /** ISO da leitura; ausente = agora (posição do próprio envio). */
  em?: string;
};

export type Sos = {
  id: string;
  roleId: string;
  usuarioId: string;
  tipo: TipoSos;
  mensagem: string;
  lat: number | null;
  lng: number | null;
  precisaoM: number | null;
  localizacaoEm: string | null;
  status: StatusSos;
  /** `null` = resolvido pelo encerramento do rolê. */
  resolvidoPor: string | null;
  resolvidoEm: string | null;
  ultimoEnvioEm: string;
  /** Disparos (criação + reenvios). Conta para `maxPorRoleUsuario`. */
  envios: number;
  createdAt: string;
};

export type SosCreate = {
  roleId: string;
  usuarioId: string;
  tipo: TipoSos;
  mensagem: string;
  posicao: PosicaoSos | null;
};

export type SosResposta = {
  id: string;
  sosId: string;
  roleId: string;
  usuarioId: string;
  tipo: "indo";
  createdAt: string;
};

export type PessoaSos = {
  uid: string;
  nome: string;
  fotoUrl: string;
};

/** Item devolvido pelas rotas. */
export type SosItem = Omit<Sos, "envios"> & {
  autor: PessoaSos;
  indo: PessoaSos[];
  euEstouIndo: boolean;
  souAutor: boolean;
  possoResolver: boolean;
};

export type ListaSosRole = {
  abertos: SosItem[];
  resolvidos: SosItem[];
  agora: string;
};

export type ConfigSos = {
  ativo: boolean;
  intervaloMinSeg: number;
  maxPorRoleUsuario: number;
  mensagemMax: number;
};
