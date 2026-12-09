import type { RoleAoVivoPerto } from "@/types/role";

/** Rolês fechados no banner: some até o rolê acabar (folga de 1 dia). */
export const STORAGE_DISPENSADOS = "rolemoto.aoVivoPerto.dispensados";
const VALIDADE_DISPENSA_MS = 24 * 60 * 60 * 1000;

export type Dispensados = Record<string, number>;

/** Lê o mapa `roleId → expira em`, já sem as dispensas vencidas. */
export const lerDispensados = (bruto: string | null, agora: number): Dispensados => {
  if (!bruto) return {};
  try {
    const parsed = JSON.parse(bruto) as unknown;
    if (!parsed || typeof parsed !== "object") return {};
    return Object.fromEntries(
      Object.entries(parsed as Record<string, unknown>).filter(
        (par): par is [string, number] => typeof par[1] === "number" && par[1] > agora,
      ),
    );
  } catch {
    return {};
  }
};

export const dispensar = (atual: Dispensados, roleId: string, agora: number): Dispensados => ({
  ...atual,
  [roleId]: agora + VALIDADE_DISPENSA_MS,
});

/** O mais perto que o piloto ainda não fechou; `outros` conta os demais. */
export const escolherAoVivoPerto = (
  roles: readonly RoleAoVivoPerto[],
  dispensados: Dispensados,
): { role: RoleAoVivoPerto; outros: number } | null => {
  const visiveis = roles.filter((r) => !(r.id in dispensados));
  const [role, ...resto] = visiveis;
  return role ? { role, outros: resto.length } : null;
};

export const detalheAoVivoPerto = (role: RoleAoVivoPerto): string => {
  const partes = [
    role.distanciaKm < 1 ? "pertinho de você" : `a ${role.distanciaKm} km`,
    `@${role.criador.apelido}`,
  ];
  if (role.confirmados > 0) {
    partes.push(`${role.confirmados} ${role.confirmados === 1 ? "piloto" : "pilotos"}`);
  }
  if (role.localizacaoAoVivo) partes.push("mapa ao vivo");
  return partes.join(" · ");
};
