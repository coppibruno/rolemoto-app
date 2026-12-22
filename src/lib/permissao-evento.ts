import type { MotoclubeUsuario } from "@/types/motoclube";
import type { Usuario } from "@/types/user";
import { temPermissao } from "./organizador";

/**
 * Admin cria qualquer evento; o líder de motoclube, eventos do próprio clube;
 * o organizador com `criarEvento` (SPEC 080), eventos sem clube.
 */
/** Clube (motoclube ou Grupo, SPEC 086) que a pessoa lidera, ou `null` — o mesmo critério do backend. */
export const clubeLideradoDe = (usuario: Usuario | null | undefined): MotoclubeUsuario | null => {
  if (usuario?.motoclube?.papel === "lider") return usuario.motoclube;
  return usuario?.grupos?.find((g) => g.papel === "lider") ?? null;
};

/** Só motoclube dá direito a evento; líder de Grupo precisa da permissão `criarEvento`. */
export const ehLiderDeClube = (usuario: Usuario | null | undefined): boolean =>
  usuario?.motoclube?.papel === "lider";

export const podeCriarEvento = (usuario: Usuario | null | undefined): boolean =>
  usuario?.admin === true || ehLiderDeClube(usuario) || temPermissao(usuario, "criarEvento");
