import type { Usuario } from "@/types/user";
import { ehFotografo } from "./organizador";
import { podeCriarEvento } from "./permissao-evento";

/** SPEC 092 AM11 — o espaço de atalho do papel, logo abaixo de "Editar perfil". */

export type AtalhoPapel = {
  id: "negocio" | "eventos" | "album" | "pendente" | "publicar";
  rotulo: string;
  sub?: string;
  href: string;
  icone: string;
};

export const MAX_ATALHOS_PAPEL = 3;
/** Âncora da lista de negócios quando a pessoa tem mais de um. */
export const ANCORA_MEU_NEGOCIO = "#meu-negocio";

type Entrada = Pick<Usuario, "admin" | "organizador" | "motoclube" | "locaisComoDono">;

export const atalhosDoPapel = (usuario: Entrada): AtalhoPapel[] => {
  const lista: AtalhoPapel[] = [];
  const negocios = usuario.locaisComoDono ?? [];
  const org = usuario.organizador;

  if (negocios.length > 0) {
    lista.push({
      id: "negocio",
      rotulo: "Meu negócio",
      ...(negocios.length > 1 ? { sub: `${negocios.length} negócios` } : {}),
      href: negocios.length === 1 ? `/locais/${negocios[0].id}/balcao` : ANCORA_MEU_NEGOCIO,
      icone: "storefront",
    });
  }
  if (podeCriarEvento(usuario as Usuario)) {
    lista.push({ id: "eventos", rotulo: "Meus eventos", href: "/meus-eventos", icone: "flag" });
  }
  if (ehFotografo(usuario) && usuario.admin !== true) {
    lista.push({ id: "album", rotulo: "Publicar álbum", href: "/fotos/publicar", icone: "photo_library" });
  }

  const temPedido =
    org?.status === "pendente" ||
    (org?.status === "aprovado" && (org.pedePermissoes ?? []).some((p) => !org.permissoes.includes(p)));
  if (temPedido) {
    lista.push({
      id: "pendente",
      rotulo: "Pedido em análise",
      sub: "Resposta em até 1 hora",
      href: "/perfil/organizador",
      icone: "hourglass_top",
    });
  }

  if (usuario.admin !== true && org?.status !== "pendente") {
    lista.push({
      id: "publicar",
      rotulo: org?.status === "aprovado" ? "Publicar no app" : "Quero publicar no app",
      ...(org?.status === "aprovado" ? {} : { sub: "Fotógrafo, evento ou negócio" }),
      href: "/perfil/organizador",
      icone: "add_business",
    });
  }
  return lista.slice(0, MAX_ATALHOS_PAPEL);
};
