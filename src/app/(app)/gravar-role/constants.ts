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
  gravandoNeste: "Esta gravação fica no histórico deste rolê.",
  verRole: "Abrir rolê ao vivo",
  foraDoAoVivo: "Este rolê não está acontecendo agora. A gravação fica avulsa.",
  erroCompartilhar: "Não deu para ligar o compartilhamento. A gravação continua.",
  web:
    "No navegador dá para compartilhar só com a tela aberta. Para compartilhar com a tela bloqueada, use o app.",
} as const;

/** SPEC 091 AP1 — tela que explica o "o tempo todo" antes de abrir os ajustes do Android. */
export const MODAL_SEGUNDO_PLANO = {
  titulo: "Gravar com a tela apagada?",
  corpo:
    "Para continuar medindo com a tela apagada ou em outro app, o Android precisa da localização liberada o tempo todo.",
  passos:
    "Ao tocar em Abrir ajustes: Permissões > Localização > Permitir o tempo todo.",
  abrirAjustes: "Abrir ajustes",
  soAppAberto: "Gravar só com o app aberto",
  cancelar: "Cancelar",
} as const;

export const AVISO_MANTENHA_APP_ABERTO = "Mantenha o app aberto durante a gravação.";

/** SPEC 091 AP1 (C6) — confirmações que perdem a gravação. */
export const CONFIRMAR_ENCERRAR = {
  titulo: "Encerrar a gravação?",
  corpo: "Vamos parar de medir e mostrar a rota do seu rolê.",
  confirmar: "Encerrar e ver rota",
  voltar: "Continuar gravando",
} as const;

export const CONFIRMAR_DESCARTAR = {
  titulo: "Descartar este rolê gravado?",
  corpo: "A gravação será apagada do celular e não dá para desfazer.",
  confirmar: "Descartar",
  voltar: "Voltar",
} as const;

export const TEXTO_CARREGANDO_GRAVACAO = "Abrindo a gravação… pode levar alguns segundos.";
export const TEXTO_ENCERRANDO_GRAVACAO = "Encerrando e montando a rota… aguarde.";
