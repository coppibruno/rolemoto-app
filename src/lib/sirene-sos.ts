import { Capacitor, registerPlugin } from "@capacitor/core";

/** SPEC 079 — plugin nativo `SireneSos` (Android: canal `sos_alerta`; iOS: som no bundle). */
export type EstadoSirene = {
  canalCriado: boolean;
  /** Android: a chave "Ignorar Não perturbe" do canal está ligada. */
  ignoraNaoPerturbe: boolean;
  notificacoesAtivas: boolean;
};

type SireneSosPlugin = {
  criarCanal: () => Promise<{ canalCriado: boolean; receptorNativo?: boolean }>;
  abrirAjustesCanal: () => Promise<void>;
  estado: () => Promise<EstadoSirene>;
  testar: () => Promise<void>;
};

const plugin = registerPlugin<SireneSosPlugin>("SireneSos");

/** Só no app nativo que já traz o plugin (build antigo não tem). */
export const sireneDisponivel = (): boolean =>
  Capacitor.isNativePlatform() && Capacitor.isPluginAvailable("SireneSos");

export const ehAndroidNativo = (): boolean => Capacitor.getPlatform() === "android";

let canalPromise: Promise<boolean> | null = null;
let receptorNativo = false;

/** Idempotente. `true` = o aparelho tem canal/som da sirene (vira `sirene: true` no registro). */
export const prepararSirene = (): Promise<boolean> => {
  if (!sireneDisponivel()) {
    return Promise.resolve(false);
  }
  canalPromise ??= plugin
    .criarCanal()
    .then((r) => {
      receptorNativo = r.receptorNativo === true;
      return r.canalCriado === true;
    })
    .catch(() => false);
  return canalPromise;
};

/** O build tem o serviço nativo que monta a notificação do SOS como alarme. */
export const sireneNativaDisponivel = async (): Promise<boolean> => {
  await prepararSirene();
  return receptorNativo;
};

export const estadoSirene = async (): Promise<EstadoSirene | null> => {
  if (!sireneDisponivel()) return null;
  try {
    await prepararSirene();
    return await plugin.estado();
  } catch {
    return null;
  }
};

export const testarSirene = async (): Promise<boolean> => {
  if (!sireneDisponivel()) return false;
  try {
    await prepararSirene();
    await plugin.testar();
    return true;
  } catch {
    return false;
  }
};

export const abrirAjustesSirene = async (): Promise<boolean> => {
  if (!sireneDisponivel() || !ehAndroidNativo()) return false;
  try {
    await plugin.abrirAjustesCanal();
    return true;
  } catch {
    return false;
  }
};
