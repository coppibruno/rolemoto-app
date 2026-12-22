import { formatarPeriodoEvento } from "@/app/(app)/feed/formatar-horario";
import { labelCountdownEvento } from "@/lib/countdown-evento";
import { subtituloLocal, tituloLocal } from "@/lib/localizacao";
import type { AcessoEvento } from "@/types/evento";

/** O que a arte de story do evento precisa saber. */
export type DadosImagemEvento = {
  id: string;
  titulo: string;
  tipoLabel: string;
  fotoCapaUrl: string;
  dataHoraAbertura: string;
  dataHoraEncerramento: string | null;
  localNome: string;
  localEndereco: string;
  acesso: AcessoEvento;
  cancelada: boolean;
  /** Evento restrito (SPEC 094 CP5): a arte e o texto não mostram data nem lugar. */
  oculto?: boolean;
};

export type TomChip = "tipo" | "tempo" | "acesso" | "alerta";

export type ChipImagemEvento = { texto: string; tom: TomChip };

export type TextosImagemEvento = {
  chips: ChipImagemEvento[];
  titulo: string;
  quando: string;
  onde: string;
  endereco: string | null;
  link: string;
};

/** Link curto impresso na arte — sempre o domínio público, mesmo no dev. */
export const linkImpressoEvento = (id: string): string => `rolemoto.com.br/e/${id}`;

/** Textos da arte, separados do desenho para dar para testar. */
export const montarTextosImagemEvento = (
  dados: DadosImagemEvento,
  agora = Date.now(),
): TextosImagemEvento => {
  const chips: ChipImagemEvento[] = [];
  if (dados.tipoLabel.trim()) {
    chips.push({ texto: dados.tipoLabel.trim().toUpperCase(), tom: "tipo" });
  }
  if (dados.cancelada) {
    chips.push({ texto: "CANCELADO", tom: "alerta" });
  } else {
    chips.push({
      texto: labelCountdownEvento(
        dados.dataHoraAbertura,
        dados.dataHoraEncerramento,
        agora,
      ).toUpperCase(),
      tom: "tempo",
    });
  }
  chips.push({
    texto: dados.acesso === "ingresso" ? "COM INGRESSO" : "ENTRADA GRÁTIS",
    tom: "acesso",
  });

  const local = { nome: dados.localNome, endereco: dados.localEndereco };
  return {
    chips,
    titulo: (dados.titulo.trim() || "Evento").toUpperCase(),
    quando: formatarPeriodoEvento(dados.dataHoraAbertura, dados.dataHoraEncerramento),
    onde: tituloLocal(local),
    endereco: subtituloLocal(local),
    link: linkImpressoEvento(dados.id),
  };
};
