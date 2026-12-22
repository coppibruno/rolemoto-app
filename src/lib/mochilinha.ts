import type {
  RelacaoMochilinha,
  TipoConta,
  VinculoPublico,
} from "@/types/vinculo-mochilinha";

/** SPEC 070 — textos do vínculo mochilinha ↔ piloto. */

/** Conta antiga sem o campo lê como piloto. */
export const tipoContaDe = (valor: TipoConta | null | undefined): TipoConta =>
  valor === "mochilinha" || valor === "organizador" ? valor : "piloto";

export const ehMochilinha = (valor: TipoConta | null | undefined): boolean =>
  tipoContaDe(valor) === "mochilinha";

export const OPCOES_RELACAO: { valor: RelacaoMochilinha; label: string }[] = [
  { valor: "esposa_companheira", label: "Esposa/companheira" },
  { valor: "namorada", label: "Namorada" },
  { valor: "amiga", label: "Amiga" },
  { valor: "familiar", label: "Familiar" },
  { valor: "outra", label: "Outra" },
];

export const ROTULO_RELACAO: Record<RelacaoMochilinha, string> = {
  esposa_companheira: "Esposa",
  namorada: "Namorada",
  amiga: "Amiga",
  familiar: "Familiar",
  outra: "Mochilinha",
};

const arroba = (apelido: string): string => (apelido ? `@${apelido}` : "piloto");

/**
 * Selo do perfil: "Mochilinha de @fulano" para ela (qualquer que seja a relação),
 * "Piloto de @fulana" para ele.
 */
export const textoSeloVinculo = (vinculo: VinculoPublico): string => {
  const quem = arroba(vinculo.parceiro.apelido);
  return vinculo.papel === "piloto" ? `Piloto de ${quem}` : `Mochilinha de ${quem}`;
};

/** Selo curto da lista do líder: "Mochilinha de @x" / "Leva @y". */
export const textoSeloCurto = (vinculos: VinculoPublico[]): string | null => {
  const primeiro = vinculos[0];
  if (!primeiro) {
    return null;
  }
  if (primeiro.papel === "mochilinha") {
    return `Mochilinha de ${arroba(primeiro.parceiro.apelido)}`;
  }
  const extra = vinculos.length > 1 ? ` +${vinculos.length - 1}` : "";
  return `Leva ${arroba(primeiro.parceiro.apelido)}${extra}`;
};
