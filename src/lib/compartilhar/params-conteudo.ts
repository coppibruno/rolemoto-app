import { medindo } from "@/lib/medir";
import { linkAfiliado } from "@/lib/afiliado";
import type { DadosDesbravado, Malha } from "@/lib/desbravado/desbravado";
import {
  gerarImagemShareDesbravado,
  nomeArquivoShareDesbravado,
} from "@/lib/desbravado/gerar-imagem-share";
import { formatarDistancia, formatarDuracao } from "@/lib/telemetria/formatar-telemetria";
import {
  gerarImagemShareTelemetria,
  nomeArquivoShareTelemetria,
  type DadosImagemTelemetria,
} from "@/lib/telemetria/gerar-imagem-share";
import { textoDesbravado, textoTelemetria } from "@/lib/texto-compartilhar";
import type { ParamsCompartilhar } from "./tipos";

/**
 * SPEC 094 CP7 — telemetria e desbravado: a imagem é o próprio conteúdo. O link é o de boas-vindas
 * (não existe link por pessoa), o mesmo do rodapé do pôster do mapa.
 */
export const urlBoasVindas = (): string => linkAfiliado("bemvindo");

/** Código do convite impresso no rodapé do pôster. */
export const linkConviteImpresso = (): string => urlBoasVindas().replace(/^https?:\/\//, "");

export const resumoDesbravado = (dados: DadosDesbravado): string => {
  const { municipios, kmTotal } = dados.placar;
  const cidades = `${municipios.length} ${municipios.length === 1 ? "cidade" : "cidades"}`;
  return `${cidades} · ${Math.round(kmTotal).toLocaleString("pt-BR")} km`;
};

export const paramsTelemetria = (id: string, dados: DadosImagemTelemetria): ParamsCompartilhar => {
  const url = urlBoasVindas();
  return {
    tipo: "telemetria",
    id,
    titulo: dados.titulo,
    url,
    texto: textoTelemetria(
      {
        nome: dados.titulo,
        km: formatarDistancia(dados.distanciaKm),
        tempo: formatarDuracao(dados.tempoSegundos),
      },
      url,
    ),
    modoImagem: "conteudo",
    chaveImagem: `${dados.distanciaKm}:${dados.tempoSegundos}`,
    gerarImagem: () => gerarImagemShareTelemetria(dados),
    nomeArquivo: nomeArquivoShareTelemetria(dados.titulo),
  };
};

export const paramsDesbravado = (dados: DadosDesbravado, malha: Malha): ParamsCompartilhar => {
  const url = urlBoasVindas();
  return {
    tipo: "desbravado",
    id: "desbravado",
    titulo: "Onde já rodei",
    url,
    texto: textoDesbravado(resumoDesbravado(dados), url),
    modoImagem: "conteudo",
    chaveImagem: resumoDesbravado(dados),
    gerarImagem: () =>
      medindo(
        "onde_ja_rodei",
        "desenho",
        gerarImagemShareDesbravado({ dados, malha, link: linkConviteImpresso() }),
      ),
    nomeArquivo: nomeArquivoShareDesbravado(),
  };
};
