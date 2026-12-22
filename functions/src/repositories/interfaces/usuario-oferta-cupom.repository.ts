import type {LimiteUsoOferta, UsuarioOfertaCupomCreate} from "../../types/oferta-local";

/** Documento lido de `usersofertacupom`; os campos de cópia faltam nos cupons antigos. */
export type UsuarioOfertaCupomDoc = {
  id: string;
  ofertaId: string;
  localId: string;
  createdAt: string;
  titulo: string | null;
  rotulo: string | null;
  localNome: string | null;
  localTipo: "local" | "servico" | null;
};

export type ResultadoUsoCupom =
  | {tipo: "registrado"; usadoEm: string; usos: string[]}
  | {tipo: "limite"; usos: string[]};

/**
 * Abertura do cupom (`usersofertacupom`): um doc por piloto, oferta e dia.
 * Uso confirmado no caixa (`usersofertauso`): um doc por uso.
 */
export interface UsuarioOfertaCupomRepository {
  /** `novo: false` quando o doc do dia já existia. */
  abrir(dados: UsuarioOfertaCupomCreate): Promise<{novo: boolean}>;
  contarPorLocalDesde(localId: string, desde: Date): Promise<number>;
  /** Painel do negócio (SPEC 092 AM15): oferta e data de cada abertura, da mais nova. */
  listarPorLocalDesde(
    localId: string,
    desde: Date,
    limite?: number,
  ): Promise<{ofertaId: string; createdAt: string}[]>;
  /**
   * SPEC 091 AP15 — cupons abertos pelo piloto, do mais novo para o mais antigo.
   * `antesDe` é o cursor (createdAt do último item da página anterior).
   */
  listarPorUsuario(
    usuarioId: string,
    opcoes: {limite: number; antesDe?: Date; desde?: Date},
  ): Promise<UsuarioOfertaCupomDoc[]>;
  /** O cupom foi aberto em algum destes dias (`YYYY-MM-DD`)? */
  abertoNosDias(usuarioId: string, ofertaId: string, ymds: string[]): Promise<boolean>;
  /**
   * Confirma um uso, respeitando o limite numa transação. `chave` identifica o toque:
   * repetir a mesma (internet caiu na resposta) devolve o uso já gravado.
   */
  registrarUso(
    dados: Omit<UsuarioOfertaCupomCreate, "ymd">,
    opcoes: {chave: string; limite: LimiteUsoOferta | null; agora: Date},
  ): Promise<ResultadoUsoCupom>;
  /** Datas ISO em que o piloto usou esta oferta. */
  listarUsosDaOferta(usuarioId: string, ofertaId: string): Promise<string[]>;
  /** Todos os usos do piloto, do mais novo para o mais antigo. */
  listarUsosPorUsuario(usuarioId: string, limite?: number): Promise<UsuarioOfertaCupomDoc[]>;
  listarUsosPorLocalDesde(
    localId: string,
    desde: Date,
  ): Promise<{ofertaId: string; createdAt: string}[]>;
  contarUsosPorLocalDesde(localId: string, desde: Date): Promise<number>;
  /** Apaga aberturas e usos do negócio. */
  removerPorLocal(localId: string): Promise<number>;
}
