import type { AcessoRole, RitmoRole } from "@/types/role";

export const COPY_VAGAS = "Vagas abertas para novos participantes";
export const COPY_ENCERRADO = "Este rolê já aconteceu";
export const COPY_MICROCOPY =
  "Necessário aprovação do organizador para garantir a vaga no rolê";
export const COPY_MICROCOPY_ABERTO = "Rolê aberto: quem quiser entra na hora";
export const COPY_PRIMEIRO_PILOTO = "Seja o primeiro piloto";
export const COPY_CTA = "Participar do Rolê";
export const COPY_CTA_ABERTO = "Entrar";
export const COPY_CTA_FECHADO = "Pedir vaga";
export const COPY_CTA_SUB = "Solicitar entrada no comboio";
export const COPY_CTA_SUB_ABERTO = "Entrar no comboio na hora";
export const COPY_CTA_SUB_AO_VIVO_ABERTO = "O rolê já saiu: entre e alcance o comboio";
export const COPY_CTA_SUB_AO_VIVO = "O rolê já saiu: peça vaga ao piloto líder";
export const COPY_ABRIR_AO_VIVO = "Abrir rolê ao vivo";
export const COPY_JA_CONFIRMADO = "Você está no comboio";
export const COPY_JA_PENDENTE = "Solicitação enviada";
export const COPY_JA_PENDENTE_SUB = "Aguardando o piloto líder";
export const COPY_GERENCIAR = "Gerenciar rolê";
export const COPY_LINK_COPIADO = "Link copiado";
export const COPY_PILL = "Convite aberto";
export const COPY_FICHA = "Detalhes do rolê";
export const COPY_BRIEFING = "Leia antes de pedir vaga";

export const LABELS_RITMO_CAPA: Record<RitmoRole, string> = {
  tranquila: "Ritmo Tranquilo",
  moderada: "Ritmo Moderado",
  agressiva: "Ritmo Agressivo",
};

export const LABELS_ACESSO_FICHA: Record<AcessoRole, string> = {
  aberto: "Aberto — quem quiser entra na hora",
  fechado: "Fechado — o líder aceita cada piloto",
};

export const LABELS_RITMO_FICHA: Record<RitmoRole, string> = {
  tranquila: "Tranquila (abaixo de 90 km/h)",
  moderada: "Moderada (90-120 km/h)",
  agressiva: "Agressiva (ritmo forte)",
};

export const iniciaisDe = (nome: string, apelido: string): string => {
  const fonte = nome.trim() || apelido.trim() || "P";
  const tokens = fonte.split(/\s+/).filter(Boolean);
  if (tokens.length >= 2) {
    return `${tokens[0][0]}${tokens[1][0]}`.toUpperCase();
  }
  const unico = tokens[0];
  if (unico.length >= 2) return unico.slice(0, 2).toUpperCase();
  return `${unico[0]}${unico[0]}`.toUpperCase();
};

/** SPEC 071 — janela ao vivo aberta. */
export const COPY_AO_VIVO = "Rolê acontecendo agora";

/** Rolê com `localizacaoAoVivo`: aviso no detalhe. */
export const COPY_LOCALIZACAO = "Localização em tempo real";
export const COPY_LOCALIZACAO_SUB =
  "Mapa do grupo e SOS durante o rolê. Cada piloto escolhe se compartilha a posição.";

/** Faixa de números do convite. */
export const LABELS_NUMEROS_RITMO: Record<RitmoRole, { nome: string; faixa: string }> = {
  tranquila: { nome: "Tranquilo", faixa: "até 90 km/h" },
  moderada: { nome: "Moderado", faixa: "90 a 120 km/h" },
  agressiva: { nome: "Forte", faixa: "ritmo esportivo" },
};

export const LABELS_NUMEROS_ACESSO: Record<AcessoRole, { nome: string; regra: string }> = {
  aberto: { nome: "Aberta", regra: "entra na hora" },
  fechado: { nome: "Aprovação", regra: "o líder aceita" },
};
