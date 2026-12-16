/** SPEC 072 — mapa do comboio. */

export const TITULO_COMBOIO = "Comboio";

/** Polling da lista; o servidor manda o `intervaloEnvioSeg` (12 s). */
export const INTERVALO_POLLING_PADRAO_MS = 12 * 1000;

/** Enquanto alguém espera o 1º sinal do GPS, o mapa consulta mais rápido. */
export const INTERVALO_POLLING_AGUARDANDO_MS = 4 * 1000;

export const COPY_COMBOIO = {
  erroCarregar: "Não foi possível abrir o comboio",
  semAcesso: "Só o líder e os pilotos confirmados veem o comboio",
  indisponivel: "O mapa do comboio não está disponível agora",
  naoAoVivo: "O comboio só aparece enquanto o rolê está acontecendo.",
  compartilhar: "Compartilhar minha localização",
  compartilharDica:
    "Quem compartilha neste rolê vê todo mundo que compartilha. Para quando você desligar ou o rolê acabar.",
  ligueParaVer: "Ligue o compartilhamento para ver a turma no mapa.",
  vazio: "Ninguém está compartilhando a localização ainda.",
  avisoWeb: "Para compartilhar com a tela bloqueada, use o app. Aqui a posição só sai com esta tela aberta.",
  avisoAppSemGravar:
    "Com a tela bloqueada a posição só sai gravando este rolê. Sem gravar, envia só com esta tela aberta.",
  gravarEste: "Gravar este rolê",
  semPermissaoGps: "Permita a localização para enviar sua posição ao comboio.",
  erroAlternar: "Não deu para mudar o compartilhamento. Tente de novo.",
  abaMapa: "Mapa",
  abaFora: "Fora do comboio",
  foraVazio: "Todo mundo está junto e com sinal.",
  semSinal: "Sem sinal",
  /** SPEC 088. */
  pausado: "Pausado",
  afastado: "Ficou para trás",
  maisMochilinha: "+ mochilinha",
  voce: "Você",
} as const;
