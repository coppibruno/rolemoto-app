/** Confirmação de "Finalizar" (piloto): sai do comboio e encerra a gravação. */
export const CONFIRMAR_FINALIZAR = (titulo: string, gravando: boolean) =>
  gravando
    ? `Finalizar sua participação em “${titulo}”? Você sai do comboio e a gravação do seu rolê é encerrada e salva.`
    : `Finalizar sua participação em “${titulo}”? O rolê sai da sua tela.`;

export const TITULO_ROLE_GRAVADO = "Rolê gravado";
export const ROTULO_VER_TELEMETRIA = "Ver telemetria";
export const AVISO_GRAVADO_PENDENTE = "Salvo no celular. Enviamos quando tiver internet.";
export const AVISO_GRAVADO_PRIVADO = "Só você vê. Dá para publicar na telemetria.";
export const AVISO_ROLE_ENCERRADO = (titulo: string) => `“${titulo}” foi encerrado.`;
