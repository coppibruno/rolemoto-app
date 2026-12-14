/** SPEC 083 — Rolê relâmpago: pin efêmero "estamos aqui agora" no Mapa. */

export type TipoReacaoRelampago = "indo" | "cheguei";

export type Relampago = {
  id: string;
  criadorId: string;
  lat: number;
  lng: number;
  geohash: string;
  frase?: string;
  descricao?: string;
  fotoUrl?: string;
  marcados: string[];
  criadoEm: string;
  expiraEm: string;
  renovacoes: number;
  encerradoEm?: string;
  qtdIndo: number;
  qtdCheguei: number;
  denuncias: number;
  /** Uids que já denunciaram (denunciantes distintos). */
  denunciantes: string[];
  oculto: boolean;
  ocultoEm?: string;
  pushEnviadoEm?: string;
};

export type RelampagoCriar = Omit<
  Relampago,
  "id" | "qtdIndo" | "qtdCheguei" | "denuncias" | "denunciantes" | "oculto" | "renovacoes"
>;

export type ReacaoRelampago = {
  relampagoId: string;
  uid: string;
  tipo: TipoReacaoRelampago;
  criadoEm: string;
  expiraIndoEm?: string;
};

export type PosicaoUsuario = {
  uid: string;
  lat: number;
  lng: number;
  geohash: string;
  atualizadoEm: string;
  /** Aviso de relâmpago por perto. Ausente = ligado. */
  avisar?: boolean;
  /** Controle do limite diário de push (E2). */
  pushDia?: string;
  pushQtd?: number;
  pushCriadores?: string[];
};

/** Pino do relâmpago como o Mapa recebe (sem posição de quem reagiu). */
export type PessoaRelampago = {uid: string; nome: string; fotoUrl: string};

export type RelampagoMapa = {
  id: string;
  lat: number;
  lng: number;
  frase: string;
  descricao: string;
  fotoUrl: string | null;
  criadoEm: string;
  expiraEm: string;
  criador: PessoaRelampago;
  marcados: PessoaRelampago[];
  qtdIndo: number;
  qtdCheguei: number;
  /** Só o criador vê quem reagiu (lista completa). */
  minhaReacao: TipoReacaoRelampago | null;
  souCriador: boolean;
  souMarcado: boolean;
  renovacoes: number;
  reagentes?: Array<PessoaRelampago & {tipo: TipoReacaoRelampago}>;
};
