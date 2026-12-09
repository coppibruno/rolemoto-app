import type { ItemComboio } from "@/types/comboio";

/** "agora", "há 40 s", "há 3 min", "há 1 h". */
export const tempoDesde = (iso: string, agoraMs: number): string => {
  const seg = Math.max(0, Math.floor((agoraMs - Date.parse(iso)) / 1000));
  if (seg < 10) return "agora";
  if (seg < 60) return `há ${seg} s`;
  const min = Math.floor(seg / 60);
  if (min < 60) return `há ${min} min`;
  return `há ${Math.floor(min / 60)} h`;
};

/** "1,2 km" ou "800 m". */
export const formatarDistancia = (metros: number): string =>
  metros >= 1000
    ? `${(metros / 1000).toFixed(1).replace(".", ",")} km`
    : `${Math.round(metros)} m`;

/** Rótulo do pino: até 3 letras do nome. */
export const rotuloPino = (nome: string): string =>
  (nome.trim().replace(/^@/, "").slice(0, 3) || "?").toUpperCase();

export const estaFora = (item: ItemComboio): boolean =>
  item.estado === "sem_sinal" || item.afastado === true;

/**
 * CB10 — só afastados e sem sinal, em ordem de gravidade: sem sinal há mais
 * tempo primeiro, depois afastados do mais longe ao mais perto.
 */
export const foraDoComboio = (itens: readonly ItemComboio[]): ItemComboio[] =>
  itens.filter(estaFora).sort((a, b) => {
    if (a.estado !== b.estado) return a.estado === "sem_sinal" ? -1 : 1;
    if (a.estado === "sem_sinal") {
      return Date.parse(a.atualizadoEm) - Date.parse(b.atualizadoEm);
    }
    return (b.distanciaVizinhoM ?? 0) - (a.distanciaVizinhoM ?? 0);
  });

/** Quem ligou o compartilhamento e ainda espera o 1º sinal do GPS. */
export const textoAguardandoSinal = (pessoas: ReadonlyArray<{ nome: string }>): string | null => {
  const nomes = pessoas.map((p) => p.nome.trim() || "piloto");
  if (nomes.length === 0) return null;
  const lista =
    nomes.length === 1
      ? nomes[0]
      : nomes.length === 2
        ? `${nomes[0]} e ${nomes[1]}`
        : `${nomes[0]}, ${nomes[1]} e mais ${nomes.length - 2}`;
  return `Aguardando o GPS de ${lista}. Aparece no mapa assim que chegar a primeira posição.`;
};
