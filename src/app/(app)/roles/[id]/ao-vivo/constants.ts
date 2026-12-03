import type { RoleAoVivo, StatusRole } from "@/types/role";

export const TITULO_TELA = "Central do rolê";

export const ERRO_CARREGAR = "Não foi possível abrir a central do rolê";
export const ERRO_ROLE_NAO_ENCONTRADO = "Rolê não encontrado";
export const ERRO_SEM_ACESSO =
  "Só o líder e os pilotos confirmados acessam a central do rolê";
export const ERRO_ENCERRAR = "Não foi possível encerrar o rolê.";

export const CTA_ENCERRAR = "Encerrar agora";
export const CTA_ENCERRANDO = "Encerrando...";
export const CONFIRMAR_ENCERRAR = (titulo: string) =>
  `Encerrar "${titulo}" agora? A central fecha para todos e não dá para reabrir (só editando o horário).`;

/** Recarrega o status de tempos em tempos (a janela pode abrir ou fechar com a tela aberta). */
export const INTERVALO_ATUALIZAR_MS = 60 * 1000;

export const ROTULO_STATUS: Record<StatusRole, string> = {
  agendado: "Ainda não começou",
  ao_vivo: "Acontecendo agora",
  encerrado: "Rolê encerrado",
};

export type FlagAtalho = keyof RoleAoVivo["flags"];

export type AtalhoAoVivo = {
  id: string;
  icone: string;
  rotulo: string;
  dica: string;
  /** `null` = abre algo na própria tela (ex.: lista de participantes). */
  href: ((roleId: string) => string) | null;
  /** Só aparece com `config/{flag}.ativo = true` (SPECs 072 e 073). */
  flag?: FlagAtalho;
  /** Some depois que o rolê encerra. */
  soDuranteORole?: boolean;
  /** Só aparece com o rolê encerrado. */
  soDepoisDoRole?: boolean;
  destaque?: boolean;
};

/**
 * Atalhos da central. 072 (comboio) e 073 (SOS) já têm lugar aqui, atrás da flag:
 * basta criar a rota (ou trocar o `href`).
 */
export const ATALHOS_AO_VIVO: AtalhoAoVivo[] = [
  // SPEC 073: o SOS virou o botão vermelho `BotaoSos` (só com rolê ao vivo + flag),
  // acima dos atalhos, com a faixa de SOS aberto no topo da central.
  {
    id: "comboio",
    icone: "groups",
    rotulo: "Mapa do comboio",
    dica: "Onde a turma está agora",
    href: (id) => `/roles/${encodeURIComponent(id)}/ao-vivo/comboio`,
    flag: "comboio",
    soDuranteORole: true,
  },
  {
    id: "gravar",
    icone: "radio_button_checked",
    rotulo: "Gravar telemetria",
    dica: "Distância, velocidade e traçado do rolê",
    href: (id) => `/gravar-role?roleId=${encodeURIComponent(id)}`,
    soDuranteORole: true,
  },
  {
    id: "resumo",
    icone: "summarize",
    rotulo: "Resumo do rolê",
    dica: "Quem foi, quanto rodou e o traçado de cada um",
    href: (id) => `/roles/${encodeURIComponent(id)}/resumo`,
    soDepoisDoRole: true,
    destaque: true,
  },
  {
    id: "minhas-gravacoes",
    icone: "timeline",
    rotulo: "Minhas gravações",
    dica: "As telemetrias que você gravou neste rolê",
    href: (id) => `/roles/${encodeURIComponent(id)}/telemetria`,
  },
  {
    id: "mapa",
    icone: "map",
    rotulo: "Mapa da viagem",
    dica: "Saída, paradas e destino",
    href: (id) => `/roles/${encodeURIComponent(id)}/mapa`,
  },
  {
    id: "participantes",
    icone: "group",
    rotulo: "Participantes",
    dica: "Quem está no rolê",
    href: null,
  },
];
