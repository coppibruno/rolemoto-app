import type { Usuario } from "@/types/user";
import { temPermissao } from "./organizador";

/**
 * Admin cria qualquer evento; o líder de motoclube, eventos do próprio clube;
 * o organizador com `criarEvento` (SPEC 080), eventos sem clube.
 */
export const ehLiderDeClube = (usuario: Usuario | null | undefined): boolean =>
  usuario?.motoclube?.papel === "lider";

export const podeCriarEvento = (usuario: Usuario | null | undefined): boolean =>
  usuario?.admin === true || ehLiderDeClube(usuario) || temPermissao(usuario, "criarEvento");
