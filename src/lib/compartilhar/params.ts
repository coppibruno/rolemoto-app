import { urlConvite, type DadosConvite } from "@/lib/convite";
import { urlConviteEvento, type DadosConviteEvento } from "@/lib/convite-evento";
import { urlConviteLocal, type DadosConviteLocal } from "@/lib/convite-local";
import { origemConvite } from "@/lib/origem-convite";
import { textoCompartilhar } from "@/lib/texto-compartilhar";
import type { DadosImagemEvento } from "@/lib/evento/imagem-share-evento";
import {
  arteDeEvento,
  arteDeLocal,
  arteDeRole,
  arteSimples,
  temCapa,
  type ArteStory,
} from "./arte-story";
import type { ParamsCompartilhar } from "./tipos";

/** SPEC 094 CP2/CP5/CP6 — monta os parâmetros da folha a partir dos dados de cada tela. */

export type DadosCompartilharRole = DadosConvite & {
  fotoCapaUrl?: string;
  ritmoLabel?: string;
};

export const paramsRole = (d: DadosCompartilharRole): ParamsCompartilhar => {
  const url = urlConvite(d.id);
  return {
    tipo: "role",
    id: d.id,
    titulo: d.titulo,
    url,
    texto: textoCompartilhar("role", d, url),
    arte: temCapa(d.fotoCapaUrl)
      ? arteDeRole({
          id: d.id,
          titulo: d.titulo,
          fotoCapaUrl: d.fotoCapaUrl as string,
          dataHoraSaida: d.dataHoraSaida,
          localSaidaNome: d.localSaidaNome,
          localSaidaEndereco: d.localSaidaEndereco,
          saidaOculta: d.saidaOculta,
          ritmoLabel: d.ritmoLabel,
        })
      : null,
  };
};

export type DadosCompartilharEvento = DadosConviteEvento & {
  fotoCapaUrl?: string;
  tipoLabel?: string;
  acesso?: DadosImagemEvento["acesso"];
  cancelada?: boolean;
};

export const paramsEvento = (d: DadosCompartilharEvento): ParamsCompartilhar => {
  const url = urlConviteEvento(d.id);
  return {
    tipo: "evento",
    id: d.id,
    titulo: d.titulo,
    url,
    texto: textoCompartilhar("evento", d, url),
    eventoId: d.id,
    arte: temCapa(d.fotoCapaUrl)
      ? arteDeEvento({
          id: d.id,
          titulo: d.titulo,
          tipoLabel: d.tipoLabel ?? "",
          fotoCapaUrl: d.fotoCapaUrl as string,
          dataHoraAbertura: d.dataHoraAbertura,
          dataHoraEncerramento: d.dataHoraEncerramento,
          localNome: d.localNome ?? "",
          localEndereco: d.localEndereco,
          acesso: d.acesso ?? "gratis",
          cancelada: d.cancelada === true,
          oculto: d.oculto,
        })
      : null,
  };
};

export type DadosCompartilharLocal = DadosConviteLocal & { fotoUrl?: string };

/** Local e serviço usam a mesma página pública `/l/[id]` (mesma coleção). */
export const paramsLocal = (d: DadosCompartilharLocal, servico = false): ParamsCompartilhar => {
  const url = urlConviteLocal(d.id);
  const tipo = servico ? "servico" : "local";
  return {
    tipo,
    id: d.id,
    titulo: d.nome,
    url,
    texto: textoCompartilhar(tipo, d, url),
    arte: temCapa(d.fotoUrl)
      ? arteDeLocal({
          id: d.id,
          nome: d.nome,
          fotoUrl: d.fotoUrl as string,
          endereco: d.endereco,
          categoria: d.categoria,
          aberto24h: d.aberto24h,
          horarios: d.horarios,
          servico,
        })
      : null,
  };
};

export const paramsMotoclube = (d: {
  id: string;
  slug: string;
  nome: string;
  cidade?: string;
  capaUrl?: string;
  brasaoUrl?: string;
  sigla?: string;
}): ParamsCompartilhar => {
  const url = `${origemConvite()}/motoclubes/${encodeURIComponent(d.slug)}`;
  const capa = (d.capaUrl || d.brasaoUrl || "").trim();
  return {
    tipo: "motoclube",
    id: d.id,
    titulo: d.nome,
    url,
    texto: textoCompartilhar("motoclube", { nome: d.nome, cidade: d.cidade }, url),
    arte: temCapa(capa)
      ? arteSimples({
          capaUrl: capa,
          titulo: d.nome,
          chip: d.sigla ? `Motoclube · ${d.sigla}` : "Motoclube",
          linkCaminho: `motoclubes/${d.slug}`,
          nomeArquivo: d.nome,
          bloco: d.cidade?.trim() ? { rotulo: "CIDADE", valor: d.cidade.trim(), sub: null } : undefined,
        })
      : null,
  };
};

export const paramsAnuncio = (d: {
  id: string;
  titulo: string;
  preco: string;
  fotoUrl?: string;
}): ParamsCompartilhar => {
  const url = `${origemConvite()}/m/${d.id}`;
  return {
    tipo: "anuncio",
    id: d.id,
    titulo: d.titulo,
    url,
    texto: textoCompartilhar("anuncio", { titulo: d.titulo, preco: d.preco }, url),
    // O anúncio mantém a imagem do produto como "Imagem para story".
    arte: temCapa(d.fotoUrl)
      ? arteSimples({
          capaUrl: d.fotoUrl as string,
          titulo: d.titulo,
          chip: "Anúncio",
          linkCaminho: `m/${d.id}`,
          nomeArquivo: d.titulo,
          bloco: { rotulo: "PREÇO", valor: d.preco, sub: null },
        })
      : null,
  };
};

export type { ArteStory };
