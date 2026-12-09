import {haversineKm} from "./geo";
import {statusRole, type ConfigRoleAoVivo} from "./status-role";
import type {Role} from "../types/role";

/**
 * Banner "rolê ao vivo perto de você" — lib pura, sem Firestore.
 *
 * Entra só rolê aberto (o fechado não revela o ponto de encontro), ao vivo,
 * de outro piloto, sem vínculo do usuário e a até 100 km de algum ponto da
 * rota (saída, paradas ou destino: de manhã o comboio já pode ter andado).
 */
export const RAIO_AO_VIVO_PERTO_KM = 100;
export const LIMITE_AO_VIVO_PERTO = 3;

const HORA_MS = 60 * 60 * 1000;

/**
 * Faixa de `dataHoraSaida` que pode estar ao vivo agora. O líder inicia até
 * `inicioAntecipadoMaxMin` antes; quem inicia atrasado empurra o fim, então
 * a borda de trás tem folga de uma duração inteira.
 */
export const janelaBuscaAoVivo = (
  agora: number,
  config: ConfigRoleAoVivo,
): {dataInicioIso: string; dataFimIso: string} => ({
  dataInicioIso: new Date(
    agora - 2 * config.duracaoPadraoHoras * HORA_MS,
  ).toISOString(),
  dataFimIso: new Date(
    agora + config.inicioAntecipadoMaxMin * 60 * 1000,
  ).toISOString(),
});

export const distanciaAteRotaKm = (
  role: Pick<Role, "localSaida" | "paradas" | "destinoFinal">,
  origem: {lat: number; lng: number},
): number => {
  const pontos = [role.localSaida, ...(role.paradas ?? []), role.destinoFinal];
  return Math.min(
    ...pontos.map((p) => haversineKm(origem.lat, origem.lng, p.lat, p.lng)),
  );
};

export type CriteriosAoVivoPerto = {
  uid: string;
  origem: {lat: number; lng: number};
  /** Rolês em que o usuário já tem pedido (aceito, pendente ou recusado). */
  vinculos: ReadonlySet<string>;
  /** Quem bloqueou ou foi bloqueado pelo usuário. */
  bloqueados: ReadonlySet<string>;
  /** `roleVisivelPara` já resolvido com o clube do usuário. */
  visivel: (role: Role) => boolean;
  agora: number;
  config: ConfigRoleAoVivo;
};

export const filtrarAoVivoPerto = (
  roles: readonly Role[],
  c: CriteriosAoVivoPerto,
): Array<{role: Role; distanciaKm: number}> =>
  roles
    .filter((role) =>
      role.acesso === "aberto" &&
      role.criadorId !== c.uid &&
      !c.vinculos.has(role.id) &&
      !c.bloqueados.has(role.criadorId) &&
      c.visivel(role) &&
      statusRole(role, c.agora, c.config) === "ao_vivo")
    .map((role) => ({role, distanciaKm: distanciaAteRotaKm(role, c.origem)}))
    .filter(({distanciaKm}) => distanciaKm <= RAIO_AO_VIVO_PERTO_KM)
    .sort((a, b) => a.distanciaKm - b.distanciaKm)
    .slice(0, LIMITE_AO_VIVO_PERTO);
