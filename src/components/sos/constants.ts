import type { TipoSos } from "@/types/sos";

/** SPEC 073 — textos e opções do SOS. */

export const OPCOES_SOS: { tipo: TipoSos; rotulo: string; icone: string }[] = [
  { tipo: "pane_moto", rotulo: "Pane na moto", icone: "build" },
  { tipo: "acidente", rotulo: "Acidente", icone: "car_crash" },
  { tipo: "mal_estar", rotulo: "Mal-estar", icone: "sick" },
  { tipo: "perdido", rotulo: "Me perdi", icone: "wrong_location" },
  { tipo: "outro", rotulo: "Outro", icone: "sos" },
];

export const ROTULO_TIPO_SOS: Record<TipoSos, string> = {
  pane_moto: "Pane na moto",
  acidente: "Acidente",
  mal_estar: "Mal-estar",
  perdido: "Me perdi",
  outro: "Preciso de ajuda",
};

export const MENSAGEM_MAX = 280;
/** A faixa e o alerta recarregam de tempos em tempos. */
export const INTERVALO_SOS_MS = 20 * 1000;
export const TIMEOUT_POSICAO_MS = 10 * 1000;

export const COPY_SOS = {
  titulo: "Pedir ajuda",
  tituloAlerta: "SOS no rolê",
  escolhaTipo: "O que aconteceu?",
  mensagem: "Mensagem (opcional)",
  placeholder: "Ex.: km 32, sentido serra, pneu furado",
  avisoLocalizacao: "Sua localização atual será enviada a todos do rolê.",
  enviar: "Enviar SOS",
  enviando: "Enviando...",
  obtendoPosicao: "Pegando sua localização...",
  semPosicao: "Localização indisponível",
  foraDoAoVivo: "O SOS só funciona com o rolê ao vivo.",
  erroEnviar: "Não foi possível enviar o SOS. Tente de novo ou ligue 192.",
  erroCarregar: "Não foi possível carregar o SOS.",
  estouIndo: "Estou indo",
  vouAjudar: "Você está indo",
  resolver: "Marcar como resolvido",
  resolvido: "Resolvido",
  ligar192: "Ligar 192",
  ligar190: "Ligar 190",
  dica192: "SAMU",
  dica190: "Polícia",
  ninguemIndo: "Ninguém confirmou ainda.",
  quemEstaIndo: "Quem está indo",
  faixaUm: (nome: string, tipo: string) => `SOS de ${nome}: ${tipo}`,
  faixaVer: "Ver",
} as const;

export const urlAlertaSos = (roleId: string, sosId: string) =>
  `/roles/${encodeURIComponent(roleId)}/ao-vivo/sos/${encodeURIComponent(sosId)}`;

export const urlEnviarSos = (roleId: string) =>
  `/roles/${encodeURIComponent(roleId)}/ao-vivo/sos`;

/** "agora", "há 3 min", "há 1 h 05 min". */
export const tempoDesde = (iso: string, agora: number = Date.now()): string => {
  const ms = agora - Date.parse(iso);
  if (Number.isNaN(ms) || ms < 60 * 1000) return "agora";
  const totalMin = Math.floor(ms / 60000);
  const horas = Math.floor(totalMin / 60);
  const min = totalMin % 60;
  if (horas > 0) return `há ${horas} h ${String(min).padStart(2, "0")} min`;
  return `há ${min} min`;
};
