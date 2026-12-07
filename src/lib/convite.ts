import { formatarFaixaHero } from "@/app/(app)/feed/formatar-horario";
import { tituloLocal } from "@/lib/localizacao";
import { origemConvite } from "./origem-convite";

export type DadosConvite = {
  id: string;
  titulo: string;
  dataHoraSaida: string;
  localSaidaEndereco: string;
  localSaidaNome?: string;
  /** Rolê fechado: o texto não leva hora nem ponto de encontro. */
  saidaOculta?: boolean;
};

export const urlConvite = (id: string): string => `${origemConvite()}/r/${id}`;

export const textoConvite = (dados: DadosConvite): string => {
  const url = urlConvite(dados.id);
  const local = tituloLocal({
    nome: dados.localSaidaNome ?? "",
    endereco: dados.localSaidaEndereco,
  });
  return [
    `🏍️ ${dados.titulo}`,
    `📅 ${formatarFaixaHero(dados.dataHoraSaida, dados.saidaOculta)}`,
    `📍 ${local}`,
    "",
    "Abre o convite:",
    url,
  ].join("\n");
};
