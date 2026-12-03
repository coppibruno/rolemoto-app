/** SPEC 073 — SOS no rolê (espelho de `functions/src/types/sos.ts`). */

export type TipoSos = "pane_moto" | "acidente" | "mal_estar" | "perdido" | "outro";

export type StatusSos = "aberto" | "resolvido";

export type PessoaSos = {
  uid: string;
  nome: string;
  fotoUrl: string;
};

export type SosItem = {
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
  resolvidoPor: string | null;
  resolvidoEm: string | null;
  ultimoEnvioEm: string;
  createdAt: string;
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

export type EnviarSosBody = {
  tipo: TipoSos;
  mensagem?: string;
  lat?: number;
  lng?: number;
  precisaoM?: number;
};

export type RespostaEnviarSos = {
  sos: SosItem;
  reenviado: boolean;
  destinatarios: number;
};
