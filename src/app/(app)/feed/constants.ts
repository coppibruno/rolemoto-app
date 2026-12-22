import type { AbaFeed, FiltroQuando, FiltroRitmo, RaioKm } from "./types";
import type { CategoriaCatalogo } from "@/types/local";
import { ICONES_CATEGORIA_SERVICO, LABELS_CATEGORIA_SERVICO } from "@/lib/categoria-servico";

export const RAIO_PADRAO: RaioKm | null = null;
export const QUANDO_PADRAO: FiltroQuando = "proximos_roles";
export const RITMO_PADRAO: FiltroRitmo = "todas";
export const ABA_PADRAO: AbaFeed = "roles";

export const OPCOES_RAIO: { valor: RaioKm; label: string; pill: string }[] = [
  { valor: 25, label: "Até 25 km", pill: "25 KM" },
  { valor: 50, label: "Até 50 km", pill: "50 KM" },
  { valor: 100, label: "Até 100 km", pill: "100 KM" },
  { valor: null, label: "Sem limite", pill: "SEM LIMITE" },
];

export const CICLO_RAIO: RaioKm[] = [25, 50, 100, null];

export const OPCOES_QUANDO: {
  valor: Exclude<FiltroQuando, { tipo: "data" }>;
  label: string;
}[] = [
  { valor: "proximos_roles", label: "Próximos" },
  { valor: "hoje", label: "Hoje" },
  { valor: "amanha", label: "Amanhã" },
  { valor: "fim_de_semana", label: "Fim de semana" },
];

/** Sem chip "Todas": tocar no ritmo ativo volta para todos. */
export const OPCOES_RITMO: { valor: Exclude<FiltroRitmo, "todas">; label: string }[] = [
  { valor: "tranquila", label: "Tranquila" },
  { valor: "moderada", label: "Moderada" },
  { valor: "agressiva", label: "Agressiva" },
];

export const ABAS_FEED: {
  id: AbaFeed;
  label: string;
  icone: string;
  painelId: string;
}[] = [
  {
    id: "roles",
    label: "Rolês",
    icone: "two_wheeler",
    painelId: "painel-roles",
  },
  {
    id: "eventos",
    label: "Eventos",
    icone: "local_activity",
    painelId: "painel-eventos",
  },
  {
    id: "fotos",
    label: "Álbuns de eventos",
    icone: "photo_camera",
    painelId: "painel-fotos",
  },
  {
    id: "locais",
    label: "Locais",
    icone: "near_me",
    painelId: "painel-locais",
  },
  {
    id: "servicos",
    label: "Serviços",
    icone: "build",
    painelId: "painel-servicos",
  },
];

export const PLACEHOLDER_BUSCA = "Buscar rolês, eventos ou pontos…";

export const ESTADOS_VAZIOS: Record<
  AbaFeed,
  { titulo: string; texto: string; textoSemLimite: string }
> = {
  roles: {
    titulo: "Nenhum rolê por aqui",
    texto:
      "Não encontramos rolês com esses filtros. Aumente o raio, mude a data ou o ritmo.",
    textoSemLimite:
      "Nenhum rolê com esses filtros. Mude a data ou o ritmo, ou organize um em Atalhos.",
  },
  eventos: {
    titulo: "Nenhum evento por aqui",
    texto:
      "Não encontramos eventos com esses filtros. Aumente o raio ou mude a data.",
    textoSemLimite:
      "Nenhum evento com esses filtros. Mude a data ou acompanhe o + para novos encontros.",
  },
  fotos: {
    titulo: "Nenhum álbum por aqui ainda",
    texto: "Ainda não tem álbum de evento nesse raio. Aumente o raio ou limpe a busca.",
    textoSemLimite: "Ainda não tem álbum de evento por aqui.",
  },
  locais: {
    titulo: "Nenhum local por aqui",
    texto:
      "Não encontramos pontos oficiais nesse raio. Aumente o raio ou limpe a busca.",
    textoSemLimite:
      "Nenhum ponto oficial com essa busca. Limpe o termo ou sugira um local em Atalhos.",
  },
  servicos: {
    titulo: "Nenhum serviço por aqui",
    texto: "Ainda não tem serviço cadastrado por aqui.",
    textoSemLimite: "Ainda não tem serviço cadastrado por aqui.",
  },
};

export const DEBOUNCE_BUSCA_MS = 300;
export const STORAGE_PONTO = "rolemoto.feed.ponto";
export const STORAGE_ABA = "rolemoto.feed.aba";

export const LABELS_ACESSO_EVENTO = {
  gratis: "Entrada Franca",
  ingresso: "Ingresso",
} as const;

/** SPEC 093 AB7: a inscrição aparece para quem segue a pessoa. */
export const TOAST_INSCRICAO_OK = "Inscrição confirmada! Isso aparece para quem te segue.";
export const TOAST_INSCRICAO_MS = 3800;
export const CONFIRMA_CANCELAR_INSCRICAO =
  "Cancelar sua inscrição neste evento?";
export const CONFIRMA_CANCELAR_PEDIDO = "Cancelar seu pedido para participar?";
export const TOAST_PEDIDO_OK = "Pedido enviado ao organizador";

/** Evento restrito: textos do botão por situação. */
export const ROTULOS_PARTICIPACAO = {
  pedir: "Solicitar participação",
  pedindo: "Enviando pedido…",
  pendente: "Pedido enviado · aguardando",
  cancelarPedido: "Cancelar pedido",
  recusado: "Pedido recusado pelo organizador",
  exclusivo: (sigla: string | null | undefined) =>
    sigla ? `Exclusivo para membros do ${sigla}` : "Exclusivo para membros do clube",
} as const;

export const ROTULOS_INGRESSO = {
  comprar: "Comprar ingresso",
  jaTenho: "Já tenho ingresso",
  confirmando: "Confirmando…",
  inscrito: "Inscrito · ingresso por sua conta",
} as const;

export const ERRO_LINK_INGRESSO = "Link de ingresso indisponível";
export const ERRO_INSCRICAO_GENERICO = "Não foi possível concluir a inscrição";
export const ERRO_CANCELAR_INSCRICAO = "Não foi possível cancelar a inscrição";
export const ERRO_FAVORITO = "Não foi possível atualizar o favorito.";

/** Inclui serviços (SPEC 075): o mesmo card e o mesmo detalhe servem aos dois. */
export const LABELS_CATEGORIA_LOCAL: Record<CategoriaCatalogo, string> = {
  posto: "Pit Stop Oficial",
  bar_moto_point: "Bar & Moto Point",
  restaurante_estrada: "Restaurante Estrada",
  mirante: "Mirante",
  cafe: "Café",
  padaria: "Padaria",
  pousada: "Pousada",
  ...LABELS_CATEGORIA_SERVICO,
};

export const ICONES_CATEGORIA_LOCAL: Record<CategoriaCatalogo, string> = {
  posto: "local_gas_station",
  bar_moto_point: "sports_bar",
  restaurante_estrada: "restaurant",
  mirante: "landscape",
  cafe: "local_cafe",
  padaria: "bakery_dining",
  pousada: "cottage",
  ...ICONES_CATEGORIA_SERVICO,
};

export const FACILIDADES_FEED: {
  valor: string;
  label: string;
  icone: string;
}[] = [
  {
    valor: "patio_amplo_50",
    label: "Pátio Amplo",
    icone: "two_wheeler",
  },
  {
    valor: "calibrador_alta_pressao",
    label: "Calibrador",
    icone: "tire_repair",
  },
  { valor: "banheiros_limpos", label: "Banheiros", icone: "shower" },
  {
    valor: "conveniencia_cafe",
    label: "Café Expresso",
    icone: "local_cafe",
  },
  { valor: "wifi_aberto", label: "Wi-Fi", icone: "wifi" },
  {
    valor: "cameras_24h",
    label: "Câmeras",
    icone: "videocam",
  },
];
