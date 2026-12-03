import {usuarioRoleRepository} from "../repositories";
import type {Role} from "../types/role";

/**
 * SPEC 071 — quem vive o rolê: o criador (líder) ou um piloto com `aceito = true`.
 * Usado pela central `/roles/:id/ao-vivo` e pelas SPECs 072 (comboio) e 073 (SOS).
 */
export const ehParticipanteAceito = async (
  role: Pick<Role, "id" | "criadorId">,
  uid: string,
): Promise<boolean> => {
  if (!uid) {
    return false;
  }
  if (role.criadorId === uid) {
    return true;
  }
  const vinculo = await usuarioRoleRepository.buscarPorUsuarioERole(uid, role.id);
  return vinculo?.aceito === true;
};

export const ehLiderDoRole = (
  role: Pick<Role, "criadorId">,
  uid: string,
): boolean => Boolean(uid) && role.criadorId === uid;
