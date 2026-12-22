/** Onde a pessoa estava no chat ao sair por um link (perfil, clube, rolê). */
export type PosicaoChat = { clubeId: string; mensagemId: string; offset: number };

const CHAVE = "posicaoChatClube";

/** Fica na entrada do histórico: só o "Voltar" para este chat a encontra. */
export const guardarPosicaoChat = (posicao: PosicaoChat | null): void => {
  window.history.replaceState({ ...window.history.state, [CHAVE]: posicao }, "");
};

export const lerPosicaoChat = (clubeId: string): PosicaoChat | null => {
  if (typeof window === "undefined") return null;
  const posicao = (window.history.state?.[CHAVE] ?? null) as PosicaoChat | null;
  return posicao?.clubeId === clubeId ? posicao : null;
};
