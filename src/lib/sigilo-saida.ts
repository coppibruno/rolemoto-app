/**
 * Rolê fechado: hora e ponto de encontro só aparecem depois que o líder aceita.
 * O servidor manda `saidaOculta` e troca a hora pelo meio-dia do mesmo dia.
 */
export const HORA_OCULTA = "horário após aprovação";
export const LOCAL_OCULTO = "Revelado após aprovação";

/** Evento restrito: o que aparece no lugar da hora e do local para quem não entrou. */
export const horaOcultaEvento = (participacao?: string): string =>
  participacao === "so_membros" ? "horário só para membros" : HORA_OCULTA;

export const ROTULO_PARTICIPACAO: Record<string, string> = {
  fechado: "Fechado",
  so_membros: "Só membros",
  membros_e_pedidos: "Membros + pedidos",
};
