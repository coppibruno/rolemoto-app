import type {
  ConviteMotoclube,
  MembroMotoclube,
  MotivoEncerramentoMembro,
  Motoclube,
  MotoclubeCreate,
  MotoclubePatch,
  StatusConviteMotoclube,
  TipoClube,
} from "../../types/motoclube";

export type ResultadoCriarClube =
  | {ok: true; clube: Motoclube}
  | {ok: false; motivo: "slug" | "lider_com_clube" | "lider_ausente"; clubeDoLider?: string};

export type ResultadoAceiteConvite =
  | {ok: true; clube: Motoclube; cancelados: string[]}
  | {ok: false; motivo: "ausente" | "status" | "expirado" | "ja_tem_clube" | "clube_inativo"};

export type ResultadoEncerrar =
  | {ok: true; clube: Motoclube; eraLider: boolean}
  | {ok: false; motivo: "ausente"};

/**
 * SPEC 078 — `motoclubes`, `membrosmotoclube` e `convitesmotoclube`.
 * As transações mantêm `totalMembros` e `users.motoclube` coerentes.
 */
export interface MotoclubeRepository {
  /** Cria o clube e o vínculo do líder numa transação (slug único). */
  criar(dados: MotoclubeCreate): Promise<ResultadoCriarClube>;
  buscarPorId(id: string): Promise<Motoclube | null>;
  buscarPorSlug(slug: string): Promise<Motoclube | null>;
  buscarPorIds(ids: string[]): Promise<Motoclube[]>;
  /** Slugs já usados que começam com `base`. */
  slugsComPrefixo(base: string): Promise<string[]>;
  listar(filtro: {status?: "ativo" | "arquivado"; tipo?: TipoClube}): Promise<Motoclube[]>;
  /**
   * Grava o patch. Se nome, sigla, brasão ou slug mudaram, atualiza o
   * `users.motoclube` de todos os membros ativos. `null` se o slug colidiu.
   */
  atualizar(id: string, patch: MotoclubePatch): Promise<Motoclube | null | "slug">;
  /** Arquiva: encerra vínculos, cancela convites e limpa os selos. */
  arquivar(id: string, agoraIso: string): Promise<Motoclube | null>;
  atualizarEstatisticas(
    id: string,
    valores: {totalRolesRealizados: number; kmJuntos: number},
  ): Promise<void>;

  /** O vínculo com o (único) Motoclube. Grupos não contam. */
  membroAtivoDoUsuario(uid: string): Promise<MembroMotoclube | null>;
  /** SPEC 086 — todos os vínculos ativos (Motoclube e Grupos). */
  membrosAtivosDoUsuario(uid: string): Promise<MembroMotoclube[]>;
  membrosArquivadosDoUsuario(uid: string): Promise<MembroMotoclube[]>;
  /** SPEC 086 — refaz o resumo do clube nos `users` (idempotente). */
  sincronizarResumos(clubeId: string, opcoes?: {remover?: string[]}): Promise<void>;
  definirPapel(clubeId: string, uid: string, papel: "admin" | "membro"): Promise<boolean>;
  aprovarSolicitacao(
    clubeId: string,
    uid: string,
    aprovadaPor: string,
    agora: Date,
  ): Promise<
    | {ok: true; clube: Motoclube}
    | {ok: false; motivo: "ausente" | "status" | "expirada" | "ja_membro" | "clube_inativo"}
  >;
  trocarTipo(
    clubeId: string,
    novo: TipoClube,
  ): Promise<
    | {ok: true; mudou: boolean}
    | {ok: false; motivo: "ausente"}
    | {ok: false; motivo: "impedidos"; impedidos: {uid: string; nome: string}[]}
  >;
  cancelarSolicitacoesDoClube(
    clubeId: string,
    status: "recusada" | "cancelada",
    agoraIso: string,
  ): Promise<number>;
  membro(clubeId: string, uid: string): Promise<MembroMotoclube | null>;
  listarMembrosAtivos(clubeId: string): Promise<MembroMotoclube[]>;
  /** Todos os uids que já foram membros (para estatística). */
  uidsQueJaForamMembros(clubeId: string): Promise<string[]>;
  /**
   * Encerra o vínculo ativo, decrementa o total e limpa `users.motoclube`.
   * Se era o líder: `liderId = null`, `semLider = true`.
   */
  encerrarMembro(
    clubeId: string,
    uid: string,
    motivo: MotivoEncerramentoMembro,
    agoraIso: string,
  ): Promise<ResultadoEncerrar>;
  atualizarCargo(clubeId: string, uid: string, cargo: string | null): Promise<boolean>;
  /** Troca os papéis em transação. */
  transferirLideranca(clubeId: string, deUid: string, paraUid: string): Promise<boolean>;
  /**
   * Admin: define o líder. Membro ativo do clube é promovido; usuário sem
   * clube entra já como líder. O líder anterior vira membro.
   */
  definirLiderAdmin(
    clubeId: string,
    novoUid: string,
    agoraIso: string,
  ): Promise<{ok: true} | {ok: false; motivo: "ausente" | "outro_clube"; clubeDoUsuario?: string}>;

  criarConvite(dados: {
    motoclubeId: string;
    convidadoId: string;
    convidadoPor: string;
    expiraEm: string;
  }): Promise<ConviteMotoclube>;
  buscarConvite(id: string): Promise<ConviteMotoclube | null>;
  listarConvitesDoClube(
    clubeId: string,
    status?: StatusConviteMotoclube,
  ): Promise<ConviteMotoclube[]>;
  listarConvitesDoUsuario(
    uid: string,
    status?: StatusConviteMotoclube,
  ): Promise<ConviteMotoclube[]>;
  /** Muda o status se ainda estiver `pendente`. */
  responderConvite(id: string, status: StatusConviteMotoclube, agoraIso: string): Promise<boolean>;
  /**
   * Aceite em transação (§4.1): cria o membro, incrementa o total, grava
   * `users.motoclube` e cancela os outros convites pendentes do usuário.
   */
  aceitarConvite(id: string, agora: Date): Promise<ResultadoAceiteConvite>;
  /** Apagar conta: cancela recebidos e enviados pendentes. */
  cancelarConvitesDe(uid: string, agoraIso: string): Promise<number>;
}
