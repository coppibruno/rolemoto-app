import { urlConvite } from "@/lib/convite";
import { urlConviteEvento } from "@/lib/convite-evento";
import { textoCompartilhar } from "@/lib/texto-compartilhar";
import { urlConviteLocal } from "@/lib/convite-local";
import { arteDeRole, arteSimples, temCapa } from "@/lib/compartilhar/arte-story";
import type { ParamsCompartilhar } from "@/lib/compartilhar/tipos";
import { formatarPeriodoEvento } from "@/app/(app)/feed/formatar-horario";
import { origemConvite } from "@/lib/origem-convite";
import type { ItemAtividade } from "@/types/atividade";

export type PayloadCompartilharAtividade = {
  title: string;
  text: string;
  url: string;
};

/**
 * Link absoluto do conteúdo do card (estilo Instagram):
 * foto → /perfil/{uid}/fotos/{postId}; telemetria → /telemetria/{id};
 * rolê/evento/local → convite público /r /e /l.
 */
export const urlDiretaAtividade = (item: ItemAtividade): string | null => {
  const origem = origemConvite();
  const alvo = item.alvo;

  if (alvo.tipo === "post") {
    return `${origem}/perfil/${encodeURIComponent(item.autor.uid)}/fotos/${encodeURIComponent(alvo.id)}`;
  }
  if (alvo.tipo === "telemetria") {
    return `${origem}/telemetria/${encodeURIComponent(alvo.id)}`;
  }
  if (alvo.tipo === "role") {
    if (item.tipo === "album_role" && alvo.albumUrl?.trim()) return alvo.albumUrl.trim();
    return urlConvite(alvo.id);
  }
  if (alvo.tipo === "evento") {
    if (item.tipo === "album_evento" && alvo.albumUrl?.trim()) {
      return alvo.albumUrl.trim();
    }
    return urlConviteEvento(alvo.id);
  }
  if (alvo.tipo === "avaliacao") {
    return alvo.alvoTipo === "local"
      ? urlConviteLocal(alvo.alvoId)
      : urlConviteEvento(alvo.alvoId);
  }
  if (alvo.tipo === "local") {
    return urlConviteLocal(alvo.id);
  }
  return null;
};

/** Monta o share do card do Início (foto, telemetria, rolê, evento, avaliação). */
export const payloadCompartilharAtividade = (
  item: ItemAtividade,
): PayloadCompartilharAtividade | null => {
  const url = urlDiretaAtividade(item);
  if (!url) return null;
  const alvo = item.alvo;

  if (alvo.tipo === "role") {
    if (item.tipo === "album_role") {
      return { title: alvo.titulo, text: `🏍️ ${alvo.titulo}\n\nAbre o álbum:\n${url}`, url };
    }
    return {
      title: alvo.titulo,
      text: textoCompartilhar(
        "role",
        {
          titulo: alvo.titulo,
          dataHoraSaida: alvo.dataHoraSaida,
          localSaidaEndereco: alvo.saidaNome,
          localSaidaNome: alvo.saidaNome,
          saidaOculta: alvo.saidaOculta,
        },
        url,
      ),
      url,
    };
  }

  if (alvo.tipo === "telemetria") {
    return {
      title: alvo.titulo,
      text: `🏍️ ${alvo.titulo}\n\nAbre o traçado:\n${url}`,
      url,
    };
  }

  if (alvo.tipo === "post") {
    const titulo = `Foto de ${item.autor.apelido}`;
    return {
      title: titulo,
      text: alvo.legenda ? `${alvo.legenda}\n\n${url}` : `${titulo}\n\n${url}`,
      url,
    };
  }

  if (alvo.tipo === "evento") {
    const textoBase = textoCompartilhar(
      "evento",
      {
        titulo: alvo.titulo,
        dataHoraAbertura: alvo.dataHoraAbertura,
        dataHoraEncerramento: null,
        localNome: alvo.localNome,
        localEndereco: alvo.localNome,
        oculto: alvo.horarioOculto,
      },
      urlConviteEvento(alvo.id),
    );
    // Álbum externo: o texto do convite aponta /e/, mas o share deve levar a URL do álbum.
    const text =
      url === urlConviteEvento(alvo.id)
        ? textoBase
        : `🎪 ${alvo.titulo}\n\nAbre o álbum:\n${url}`;
    return { title: alvo.titulo, text, url };
  }

  if (alvo.tipo === "avaliacao") {
    const onde = alvo.alvoTipo === "local" ? "local" : "evento";
    return {
      title: alvo.alvoNome,
      text: `⭐ Avaliação de ${alvo.alvoNome}\n\nAbre o ${onde}:\n${url}`,
      url,
    };
  }

  if (alvo.tipo === "local") {
    return {
      title: alvo.nome,
      text: `📍 ${alvo.nome}\n\nAbre o local:\n${url}`,
      url,
    };
  }

  return null;
};

/**
 * SPEC 094 CP6 — o item do Início passa a usar a folha única. A imagem para story existe
 * quando o item tem capa: a foto do post, a capa do rolê ou a capa do evento.
 */
export const paramsCompartilharAtividade = (
  item: ItemAtividade,
  indiceFoto = 0,
): ParamsCompartilhar | null => {
  const payload = payloadCompartilharAtividade(item);
  if (!payload) return null;
  const alvo = item.alvo;
  const base: ParamsCompartilhar = {
    tipo: "atividade",
    id: item.id,
    titulo: payload.title,
    texto: payload.text,
    url: payload.url,
    arte: null,
  };

  if (alvo.tipo === "post") {
    const foto = alvo.fotosUrls?.[indiceFoto] ?? alvo.fotoUrl;
    return {
      ...base,
      chaveImagem: foto,
      arte: temCapa(foto)
        ? arteSimples({
            capaUrl: foto,
            titulo: alvo.legenda?.trim() || `Foto de ${item.autor.apelido}`,
            chip: "Foto",
            linkCaminho: `perfil/${item.autor.uid}/fotos/${alvo.id}`,
            nomeArquivo: `foto-${item.autor.apelido}`,
          })
        : null,
    };
  }
  if (alvo.tipo === "role" && item.tipo !== "album_role") {
    return {
      ...base,
      arte: temCapa(alvo.fotoCapaUrl)
        ? arteDeRole({
            id: alvo.id,
            titulo: alvo.titulo,
            fotoCapaUrl: alvo.fotoCapaUrl,
            dataHoraSaida: alvo.dataHoraSaida,
            localSaidaNome: alvo.saidaNome,
            localSaidaEndereco: alvo.saidaNome,
            saidaOculta: alvo.saidaOculta,
          })
        : null,
    };
  }
  if (alvo.tipo === "evento" && item.tipo !== "album_evento") {
    return {
      ...base,
      eventoId: alvo.id,
      arte: temCapa(alvo.fotoCapaUrl)
        ? arteSimples({
            capaUrl: alvo.fotoCapaUrl,
            titulo: alvo.titulo,
            chip: "Evento",
            linkCaminho: `e/${alvo.id}`,
            nomeArquivo: alvo.titulo,
            blocos: alvo.horarioOculto
              ? []
              : [
                  {
                    rotulo: "QUANDO",
                    valor: formatarPeriodoEvento(alvo.dataHoraAbertura, null),
                    sub: null,
                  },
                  ...(alvo.localNome ? [{ rotulo: "ONDE", valor: alvo.localNome, sub: null }] : []),
                ],
          })
        : null,
    };
  }
  return base;
};
