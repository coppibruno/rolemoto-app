/** SPEC 070 — conta sem moto (mochilinha) e vínculo com o piloto. */

/** SPEC 080 — `organizador` entra sem moto; o papel fica em `Usuario.organizador`. */
export type TipoConta = "piloto" | "mochilinha" | "organizador";

export type RelacaoMochilinha =
  | "esposa_companheira"
  | "namorada"
  | "amiga"
  | "familiar"
  | "outra";

export type StatusVinculoMochilinha = "pendente" | "ativo" | "recusado" | "encerrado";

/** Lado do dono do perfil (ou do uid logado) no vínculo. */
export type PapelVinculo = "mochilinha" | "piloto";

export type ParceiroVinculo = {
  uid: string;
  nome: string;
  apelido: string;
  fotoUrl: string;
};

/** Vínculo `ativo` mostrado no perfil público e na lista do líder. */
export type VinculoPublico = {
  papel: PapelVinculo;
  relacao: RelacaoMochilinha;
  parceiro: ParceiroVinculo;
};

export type RelacaoPendente = {
  relacao: RelacaoMochilinha;
  propostaPor: string;
};

/** Item de `GET /mochilinha/vinculos`. */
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
