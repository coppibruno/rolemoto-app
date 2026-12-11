/** `afiliados/{codigo}` — o id é o próprio código. Datas em ISO. */
export type Afiliado = {
  id: string;
  nome: string;
  cliques: number;
  contas: number;
  createdAt: string;
  updatedAt: string;
};

/** Conta criada com o código do afiliado (`users.afiliadoCodigo`). */
export type AfiliadoConta = {
  uid: string;
  nome: string;
  apelido: string;
  fotoUrl: string;
  createdAt: string;
};
