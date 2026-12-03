export const MODAL_ECONOMIA_BATERIA = {
  titulo: "Economia de bateria ligada",
  corpo:
    "Com a economia de bateria, o celular desliga o GPS quando a tela apaga. Assim o Rolemoto não consegue medir a velocidade do seu rolê.",
  dica: "Desative a economia e volte aqui para tocar em Iniciar gravação de novo.",
  notificacao:
    "Deixe a notificação \"Gravando rolê\" ativa: ela mantém a gravação rodando com a tela apagada. Em Xiaomi e Samsung, marque o Rolemoto como \"sem restrição\" na bateria.",
  desativar: "Desativar economia",
  agoraNao: "Agora não",
} as const;

/** Tempo da frase de conquista antes de abrir o dashboard do passeio. */
export const TOAST_CONQUISTA_MS = 3200;

/** SPEC 074 NT6: orientação antes da primeira gravação no Android. */
export const CHAVE_ORIENTACAO_NOTIFICACAO =
  "rolemoto.gravarRole.orientacaoNotificacao";

export const ORIENTACAO_NOTIFICACAO =
  "Permita as notificações quando o celular pedir. Durante o rolê, a barra mostra distância e tempo, e dá para parar a gravação por lá, sem abrir o app.";

/** SPEC 072 — gravar vinculado ao rolê e compartilhar com o comboio. */
export const COPY_VINCULO_ROLE = {
  gravarEste: "Gravar este rolê",
  gravarEsteDica: (titulo: string) =>
    `A gravação fica no histórico de "${titulo}". Só você vê, a menos que publique.`,
  compartilhar: "Compartilhar minha localização com o comboio",
  compartilharDica:
    "Quem também compartilha neste rolê vê onde você está, e o líder é avisado se você ficar para trás. Para quando você encerrar a gravação ou o rolê acabar.",
  compartilhando: "Compartilhando com o comboio",
  verComboio: "Ver mapa do comboio",
  foraDoAoVivo: "Este rolê não está acontecendo agora. A gravação fica avulsa.",
  erroCompartilhar: "Não deu para ligar o compartilhamento. A gravação continua.",
  web:
    "No navegador dá para compartilhar só com a tela aberta. Para compartilhar com a tela bloqueada, use o app.",
} as const;
