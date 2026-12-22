import type { Pilotagem } from "@/types/user";

export {
  ERRO_FOTO_GRANDE,
  MAX_FOTO_BYTES,
  TIPOS_FOTO_ACEITOS,
} from "@/lib/storage";

export const COPY = {
  titulo: "Bem-vindo ao Rolê Moto",
  subtitulo: "Só o básico para você entrar nos rolês.",
  fotoAdicionar: "Adicionar foto",
  fotoTrocar: "Trocar foto",
  fotoOpcional: "opcional",
  nomeLabel: "Seu nome",
  nomePlaceholder: "Ex: Rodrigo Silveira",
  motoLabel: "Sua moto",
  motoPlaceholder: "Ex: Honda CB 650R",
  codigoLabel: "Código de indicação",
  codigoPlaceholder: "ex: joao-moto",
  codigoHint: "Se alguém te indicou, cola o código aqui. Pode deixar em branco.",
  codigoHintPreenchido: "Veio do link que você abriu. Pode apagar ou trocar.",
  codigoErroFormato: "Use 3 a 20 letras, números ou hífen",
  ritmoTitulo: "Seu ritmo",
  ritmoSubtitulo: "Os líderes dos rolês usam isso para aprovar sua vaga.",
  ctaIdle: "Entrar nos rolês",
  ctaEnviando: "Salvando…",
  rodape: "Apelido, tipo da moto, garupa e cidade você completa depois no perfil.",
  erroGenerico: "Erro ao salvar o perfil. Tente novamente.",
  erroEnvioFoto:
    "Não foi possível enviar a foto. Confira a internet e tente de novo, ou escolha outra imagem.",
  // SPEC 070 — escolha do tipo de conta.
  tipoTitulo: "Como você vai usar o Rolê Moto?",
  tipoPiloto: "Tenho moto",
  tipoPilotoDescricao: "Você pilota e entra nos rolês com a sua moto.",
  tipoMochilinha: "Sou mochilinha",
  tipoMochilinhaDescricao: "Vai na garupa de um piloto. Não precisa cadastrar moto.",
  trocarTipo: "Trocar",
  rodapeMochilinha: "Apelido e cidade você completa depois no perfil.",
  // SPEC 080 — organizador.
  tipoFotografo: "Sou fotógrafo de eventos",
  tipoFotografoDescricao: "Você publica álbuns dos rolês e eventos. Precisa de aprovação da equipe.",
  tipoOrganizador: "Tenho um negócio ou organizo eventos",
  tipoOrganizadorExemplos: "Café da Serra, Oficina do Zé",
  tipoOrganizadorDescricao:
    "Para quem quer divulgar eventos, locais ou serviços no Rolê Moto. Precisa de aprovação da equipe.",
  empresaLabel: "Empresa, marca ou evento",
  empresaPlaceholder: "Ex: Binski Detail",
  nomeArtisticoLabel: "Nome artístico",
  nomeArtisticoPlaceholder: "Ex: Júlia Moto Fotos",
  instagramLabel: "Instagram da marca",
  instagramPlaceholder: "@suamarca",
  instagramHint: "Opcional. Ajuda a equipe a confirmar quem é você.",
  instagramPublicoLabel: "Mostrar no meu perfil",
  ctaOrganizador: "Criar conta e pedir aprovação",
  rodapeOrganizador: "Sem moto? Tudo bem. Se você também pilota, cadastra a moto depois no perfil.",
  organizadorTitulo: "Falta só a aprovação",
  organizadorSubtitulo:
    "A equipe responde em até 1 hora. Manda uma mensagem para a gente no WhatsApp ou no Instagram para agilizar.",
  organizadorEntrar: "Entrar no app",
  pilotoTitulo: "Escolha o seu piloto",
  pilotoSubtitulo:
    "Busque quem te leva e diga a relação. O selo aparece nos dois perfis depois que ele aceitar.",
  pilotoDepois: "Depois",
  pilotoEnviado: "Pedido enviado! Agora é com o piloto.",
  pilotoContinuar: "Continuar",
} as const;

export type OpcaoRitmoHabitual = {
  valor: Pilotagem;
  label: string;
  descricao: string;
};

export const OPCOES_RITMO_HABITUAL: OpcaoRitmoHabitual[] = [
  {
    valor: "tranquila",
    label: "Tranquila",
    descricao: "Sem pressa, com paradas e paisagem.",
  },
  {
    valor: "moderada",
    label: "Moderada",
    descricao: "Ritmo constante e seguro na estrada.",
  },
  {
    valor: "agressiva",
    label: "Agressiva",
    descricao: "Curvas e acelerações, para quem tem experiência.",
  },
];
