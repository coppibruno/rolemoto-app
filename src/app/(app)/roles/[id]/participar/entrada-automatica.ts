import type { RoleDetalhe } from "@/types/role";

type Leitor = { uid: string; admin: boolean };

/**
 * Abrir `/participar` já é o pedido de entrada, menos para o líder, para quem
 * já tem vínculo, para o admin (escolhe na tela) e para quem é de fora do clube.
 */
export const entraAoAbrir = (detalhe: RoleDetalhe, { uid, admin }: Leitor): boolean =>
  !("exclusivoMotoclube" in detalhe) &&
  detalhe.criadorId !== uid &&
  !detalhe.minhaParticipacao &&
  !admin;
