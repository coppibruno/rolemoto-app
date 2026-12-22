import { formatarFaixaHero } from "@/app/(app)/feed/formatar-horario";
import { LABELS_CATEGORIA_LOCAL } from "@/app/(app)/feed/constants";
import { formatarHorarioLocal } from "@/lib/horario-local";
import { subtituloLocal, tituloLocal } from "@/lib/localizacao";
import {
  montarTextosImagemEvento,
  type ChipImagemEvento,
  type DadosImagemEvento,
} from "@/lib/evento/imagem-share-evento";
import type { CategoriaCatalogo, HorarioDiaLocal } from "@/types/local";

/**
 * SPEC 094 CP5 — textos da arte de story por tipo (separados do desenho para dar para testar).
 * O molde visual é o do evento: capa inteira sobre fundo desfocado (SPEC 091 AP10),
 * selos, título, blocos e o link no rodapé. Sem capa a ação "Imagem para story" não existe.
 */
export type BlocoArte = { rotulo: string; valor: string; sub: string | null };

export type ArteStory = {
  capaUrl: string;
  chips: ChipImagemEvento[];
  titulo: string;
  blocos: BlocoArte[];
  /** Link curto impresso na arte — sempre o domínio público, mesmo no dev. */
  link: string;
  /** Nome base do arquivo salvo. */
  nomeArquivo: string;
};

export const linkImpresso = (caminho: string): string => `rolemoto.com.br/${caminho}`;

/** `true` quando há capa para a arte (a ação "Imagem para story" só existe assim). */
export const temCapa = (capaUrl: string | null | undefined): boolean =>
  Boolean(capaUrl && capaUrl.trim());

export const arteDeEvento = (dados: DadosImagemEvento, agora = Date.now()): ArteStory => {
  const t = montarTextosImagemEvento(dados, agora);
  const oculto = dados.oculto === true;
  return {
    capaUrl: dados.fotoCapaUrl,
    // Restrito: sem data nem lugar. O selo "faltam N dias" também entregaria a data.
    chips: oculto ? t.chips.filter((c) => c.tom !== "tempo") : t.chips,
    titulo: t.titulo,
    blocos: oculto
      ? []
      : [
          { rotulo: "QUANDO", valor: t.quando, sub: null },
          { rotulo: "ONDE", valor: t.onde, sub: t.endereco },
        ],
    link: t.link,
    nomeArquivo: dados.titulo || "evento",
  };
};

export type DadosArteRole = {
  id: string;
  titulo: string;
  fotoCapaUrl: string;
  dataHoraSaida: string;
  localSaidaNome?: string;
  localSaidaEndereco: string;
  saidaOculta?: boolean;
  /** Ex.: "Ritmo moderado". */
  ritmoLabel?: string;
};

export const arteDeRole = (dados: DadosArteRole): ArteStory => {
  const oculto = dados.saidaOculta === true;
  const local = { nome: dados.localSaidaNome ?? "", endereco: dados.localSaidaEndereco };
  const chips: ChipImagemEvento[] = [{ texto: "ROLÊ", tom: "tipo" }];
  if (dados.ritmoLabel?.trim()) chips.push({ texto: dados.ritmoLabel.trim().toUpperCase(), tom: "acesso" });
  return {
    capaUrl: dados.fotoCapaUrl,
    chips,
    titulo: (dados.titulo.trim() || "Rolê").toUpperCase(),
    blocos: oculto
      ? []
      : [
          { rotulo: "QUANDO", valor: formatarFaixaHero(dados.dataHoraSaida), sub: null },
          { rotulo: "ONDE", valor: tituloLocal(local), sub: subtituloLocal(local) },
        ],
    link: linkImpresso(`r/${dados.id}`),
    nomeArquivo: dados.titulo || "role",
  };
};

export type DadosArteLocal = {
  id: string;
  nome: string;
  fotoUrl: string;
  endereco: string;
  categoria: CategoriaCatalogo;
  aberto24h: boolean;
  horarios: HorarioDiaLocal[];
  servico?: boolean;
};

export const arteDeLocal = (dados: DadosArteLocal): ArteStory => {
  const horario = formatarHorarioLocal(dados);
  const blocos: BlocoArte[] = [];
  if (horario !== "Horário não informado") blocos.push({ rotulo: "HORÁRIO", valor: horario, sub: null });
  blocos.push({ rotulo: "ONDE", valor: dados.endereco, sub: null });
  return {
    capaUrl: dados.fotoUrl,
    chips: [
      { texto: dados.servico ? "SERVIÇO" : "LOCAL", tom: "tipo" },
      { texto: LABELS_CATEGORIA_LOCAL[dados.categoria].toUpperCase(), tom: "acesso" },
    ],
    titulo: (dados.nome.trim() || (dados.servico ? "Serviço" : "Local")).toUpperCase(),
    blocos,
    link: linkImpresso(`l/${dados.id}`),
    nomeArquivo: dados.nome || (dados.servico ? "servico" : "local"),
  };
};

/** Conteúdo só com capa e título (foto do feed, anúncio, clube): sem blocos de data e lugar. */
export const arteSimples = (p: {
  capaUrl: string;
  titulo: string;
  chip?: string;
  linkCaminho: string;
  nomeArquivo: string;
  bloco?: BlocoArte;
  blocos?: BlocoArte[];
}): ArteStory => ({
  capaUrl: p.capaUrl,
  chips: p.chip ? [{ texto: p.chip.toUpperCase(), tom: "tipo" }] : [],
  titulo: p.titulo.trim().toUpperCase(),
  blocos: p.blocos ?? (p.bloco ? [p.bloco] : []),
  link: linkImpresso(p.linkCaminho),
  nomeArquivo: p.nomeArquivo,
});
