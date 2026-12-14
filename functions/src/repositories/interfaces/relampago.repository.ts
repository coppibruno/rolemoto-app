import type {
  PosicaoUsuario,
  ReacaoRelampago,
  Relampago,
  RelampagoCriar,
  TipoReacaoRelampago,
} from "../../types/relampago";

/** SPEC 083 — `relampagos`, `relampagosreacoes`, `usuariosposicao`. Datas em ISO. */
export interface RelampagoRepository {
  criar(dados: RelampagoCriar): Promise<Relampago>;
  buscarPorId(id: string): Promise<Relampago | null>;
  /** Todos os docs do criador ainda guardados (poucos: a limpeza apaga em 7 dias). */
  listarPorCriador(uid: string): Promise<Relampago[]>;
  /** Docs com `expiraEm` depois de `agoraIso` (o filtro fino é em memória). */
  listarNaoExpirados(agoraIso: string): Promise<Relampago[]>;
  atualizar(id: string, parcial: Partial<Relampago>): Promise<void>;
  /** Reação com contadores na mesma transação. `cheguei` troca `indo`. */
  reagir(
    id: string,
    uid: string,
    tipo: TipoReacaoRelampago,
    agoraIso: string,
    expiraIndoEm?: string,
  ): Promise<{qtdCheguei: number; qtdIndo: number; anterior: TipoReacaoRelampago | null}>;
  removerReacao(id: string, uid: string): Promise<boolean>;
  listarReacoes(id: string): Promise<ReacaoRelampago[]>;
  /** Denúncia de um usuário distinto; oculta com `limite` denunciantes. */
  denunciar(
    id: string,
    uid: string,
    limite: number,
    agoraIso: string,
  ): Promise<{novo: boolean; oculto: boolean; recemOculto: boolean} | null>;
  sairDaMarcacao(id: string, uid: string): Promise<boolean>;

  buscarPosicao(uid: string): Promise<PosicaoUsuario | null>;
  gravarPosicao(posicao: PosicaoUsuario): Promise<void>;
  definirAviso(uid: string, avisar: boolean, agoraIso: string): Promise<void>;
  /** Posições cujo geohash começa com um dos prefixos, mais novas que `desdeIso`. */
  listarPosicoesPorPrefixos(prefixos: string[], desdeIso: string): Promise<PosicaoUsuario[]>;
  registrarPush(uids: string[], dia: string, criadorId: string): Promise<void>;

  /** Limpeza horária. Devolve quantos docs foram tratados. */
  limpar(agora: number): Promise<{fotos: number; docs: number; posicoes: number}>;
  limparPorUsuario(uid: string): Promise<void>;
}
