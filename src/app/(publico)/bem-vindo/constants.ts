export const URL_SITE = "https://www.rolemoto.com.br";

export const LINK_APP_STORE =
  "https://apps.apple.com/br/app/rol%C3%AA-moto/id6823710414";
export const LINK_PLAY_STORE =
  "https://play.google.com/store/apps/details?id=br.com.rolemoto.app";

export const TITULO_PAGINA = "Rolê Moto · Rolês e eventos de moto no Sul";
export const DESCRICAO_PAGINA =
  "App para motociclistas do Sul: ache eventos de moto perto de você, organize rolês com partida e paradas e reúna seu motoclube. Android, iPhone e navegador.";

export type SecaoLanding = {
  id: string;
  rotulo: string;
  titulo: string;
  texto: string;
  itens: string[];
  imagens: { src: string; alt: string }[];
};

export const SECOES: SecaoLanding[] = [
  {
    id: "eventos",
    rotulo: "Explorar",
    titulo: "Os eventos de moto da sua região, por data",
    texto:
      "Moto point, encontro no posto, festa de motoclube. Filtre por hoje, amanhã ou fim de semana e veja a distância de onde você está.",
    itens: [
      "Entrada franca ou link oficial do ingresso",
      "Quem vai, antes de você sair de casa",
      "Lembrete um dia antes",
    ],
    imagens: [
      { src: "/landing/explorar.webp", alt: "Tela Explorar do Rolê Moto com a lista de eventos próximos" },
      { src: "/landing/evento.webp", alt: "Detalhe de um evento com data, horário e entrada" },
    ],
  },
  {
    id: "roles",
    rotulo: "Organizar",
    titulo: "Monte o rolê: partida, paradas e horário",
    texto:
      "Marque o ponto de saída no mapa, adicione as paradas e chame os pilotos. Quem confirma vê a rota no mapa antes de sair.",
    itens: [
      "Rolê aberto ou com aprovação do líder",
      "Rota no mapa com as paradas",
      "Convite por link para o WhatsApp",
    ],
    imagens: [
      { src: "/landing/criar-role.webp", alt: "Tela Criar rolê com título, partida, data e horário" },
    ],
  },
  {
    id: "motoclubes",
    rotulo: "Motoclubes",
    titulo: "Uma página para o seu motoclube",
    texto:
      "Brasão, líder, membros e os rolês do clube num lugar só. Os membros ficam sabendo quando sai rolê novo.",
    itens: [
      "Membros e cargos do clube",
      "Rolês só para membros",
      "Álbum de fotos do clube",
    ],
    imagens: [
      { src: "/landing/motoclube.webp", alt: "Página de um motoclube com brasão, número de membros e líder" },
    ],
  },
  {
    id: "pilotos",
    rotulo: "Pilotos",
    titulo: "Seu perfil, sua moto e as fotos da estrada",
    texto:
      "Poste as fotos do rolê, siga outros pilotos e veja no Início o que a turma está aprontando e os eventos perto de você.",
    itens: [
      "Perfil com a sua moto e o seu clube",
      "Fotos em carrossel, curtidas e comentários",
      "Stories dos pilotos que você segue",
    ],
    imagens: [
      { src: "/landing/inicio.webp", alt: "Tela Início com stories e eventos perto de você" },
      { src: "/landing/perfil.webp", alt: "Perfil de piloto com a moto, o motoclube e as fotos" },
    ],
  },
];
