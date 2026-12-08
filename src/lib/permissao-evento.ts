import type { Usuario } from "@/types/user";

/** Admin cria qualquer evento; o líder de motoclube, eventos do próprio clube. */
export const ehLiderDeClube = (usuario: Usuario | null | undefined): boolean =>
  usuario?.motoclube?.papel === "lider";

export const podeCriarEvento = (usuario: Usuario | null | undefined): boolean =>
  usuario?.admin === true || ehLiderDeClube(usuario);
