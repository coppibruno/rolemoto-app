/** SPEC 070 — vínculo entre a mochilinha (conta sem moto) e o piloto. */

/** SPEC 080 — `organizador` entra sem moto; o papel em si fica em `users.organizador`. */
export type TipoConta = "piloto" | "mochilinha" | "organizador";

export const TIPOS_CONTA: readonly TipoConta[] = ["piloto", "mochilinha", "organizador"];

export type RelacaoMochilinha =
  | "esposa_companheira"
  | "namorada"
  | "amiga"
  | "familiar"
  | "outra";

export const RELACOES_MOCHILINHA: readonly RelacaoMochilinha[] = [
  "esposa_companheira",
  "namorada",
  "amiga",
  "familiar",
  "outra",
];

export type StatusVinculoMochilinha =
  | "pendente"
  | "ativo"
  | "recusado"
  | "encerrado";

/** Lado do uid no vínculo. */
export type PapelVinculo = "mochilinha" | "piloto";

export type RelacaoPendente = {
  relacao: RelacaoMochilinha;
  propostaPor: string;
};

/** Doc de `vinculosmochilinha`. Datas em ISO. */
export type VinculoMochilinha = {
  id: string;
  mochilinhaId: string;
  pilotoId: string;
  relacao: RelacaoMochilinha;
  relacaoPendente: RelacaoPendente | null;
  status: StatusVinculoMochilinha;
  encerradoPor: string | null;
  recusadoEm: string | null;
  aceitoEm: string | null;
  encerradoEm: string | null;
  createdAt: string;
  updatedAt: string;
};

export type VinculoMochilinhaCreate = {
  mochilinhaId: string;
  pilotoId: string;
  relacao: RelacaoMochilinha;
};

/** Campos que uma transição muda. Datas em ISO. */
export type VinculoMochilinhaPatch = Partial<Pick<
  VinculoMochilinha,
  | "status"
  | "relacao"
  | "relacaoPendente"
  | "encerradoPor"
  | "recusadoEm"
  | "aceitoEm"
  | "encerradoEm"
>>;

export type ResultadoAceiteVinculo =
  | {ok: true; vinculo: VinculoMochilinha; encerrados: VinculoMochilinha[]}
  | {ok: false; motivo: "ausente" | "status" | "ja_ativo"};

/** Pessoa do outro lado, como aparece em selo e lista. */
export type ParceiroVinculo = {
  uid: string;
  nome: string;
  apelido: string;
  fotoUrl: string;
};

/** Vínculo `ativo` no perfil público e na lista do líder. */
export type VinculoPublico = {
  /** Papel do dono do perfil neste vínculo. */
  papel: PapelVinculo;
  relacao: RelacaoMochilinha;
  parceiro: ParceiroVinculo;
};

/** `GET /mochilinha/vinculos` — um item com o outro lado hidratado. */
export type VinculoMochilinhaItem = {
  id: string;
  papel: PapelVinculo;
  status: StatusVinculoMochilinha;
  relacao: RelacaoMochilinha;
  relacaoPendente: RelacaoPendente | null;
  parceiro: ParceiroVinculo;
  aceitoEm: string | null;
  createdAt: string;
  updatedAt: string;
};

export type SubtipoNotificacaoVinculo =
  | "pedido"
  | "aceito"
  | "recusado"
  | "encerrado"
  | "relacao_proposta"
  | "relacao_aceita"
  | "relacao_recusada";
