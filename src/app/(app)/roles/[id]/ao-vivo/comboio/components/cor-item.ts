import type { ItemComboio } from "@/types/comboio";

/** Cor por estado: sem sinal cinza, afastado vermelho, eu destacado. */
export const corDoItem = (item: ItemComboio, souEu: boolean): string => {
  if (item.estado === "sem_sinal") return "#6b7280";
  // SPEC 088: pausado esmaecido.
  if (item.estado === "pausado") return "#9ca3af";
  if (item.afastado) return "var(--error)";
  if (souEu) return "#2563eb";
  return "var(--primary-container)";
};
