export const COPY_MOCHILINHA = {
  titulo: "Mochilinha",
  carregando: "Carregando…",
  erroCarregar: "Não foi possível carregar os vínculos",
  erroAcao: "Não foi possível concluir. Tente de novo.",
  pedidosRecebidos: "Pedidos recebidos",
  minhasMochilinhas: "Minhas mochilinhas",
  meuPiloto: "Meu piloto",
  pedidosEnviados: "Aguardando o piloto",
  pedirVinculo: "Pedir vínculo a um piloto",
  semVinculoMochilinha:
    "Você ainda não tem piloto. Busque quem te leva e diga a relação; o vínculo aparece depois que ele aceitar.",
  semVinculoPiloto:
    "Nenhuma mochilinha vinculada. Quando alguém pedir, o pedido aparece aqui.",
  aceitar: "Aceitar",
  recusar: "Recusar",
  desvincular: "Desvincular",
  cancelarPedido: "Cancelar pedido",
  mudarRelacao: "Mudar relação",
  propor: "Propor",
  cancelar: "Cancelar",
  aguardandoRelacao: (relacao: string) => `Mudança para “${relacao}” aguardando resposta`,
  propostaRecebida: (relacao: string) => `Quer mudar a relação para “${relacao}”`,
  buscarPlaceholder: "Buscar piloto pelo nome ou @",
  buscarDica: "Digite pelo menos 2 letras",
  buscarVazio: "Nenhum piloto encontrado",
  relacaoTitulo: "Qual a relação de vocês?",
  enviarPedido: "Enviar pedido",
  pedidoEnviado: "Pedido enviado. O vínculo aparece quando o piloto aceitar.",
} as const;

export const confirmaDesvincular = (apelido: string): string =>
  `Desfazer o vínculo com @${apelido}? A outra pessoa será avisada.`;
