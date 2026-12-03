import type {Role, StatusRole} from "../types/role";

/**
 * SPEC 071/076 — status do rolê derivado do horário. Lib pura: sem Firestore.
 *
 * inicio  = iniciadoEm ?? dataHoraSaida
 * fimBase = inicio + duracaoPadraoHoras
 * fim     = min(fimBase, encerradoEm ?? ∞)
 * status  = encerrado se agora ≥ fim; ao_vivo se iniciadoEm existe ou
 *           agora ≥ saída; senão agendado
 *
 * A leitura do doc `config/roleAoVivo` fica em `config-role-ao-vivo.ts`.
 */

export type ConfigRoleAoVivo = {
  duracaoPadraoHoras: number;
  /** Quanto antes da saída o líder pode tocar em "Iniciar rolê". */
  inicioAntecipadoMaxMin: number;
};

export const CONFIG_ROLE_AO_VIVO_PADRAO: ConfigRoleAoVivo = {
  duracaoPadraoHoras: 12,
  inicioAntecipadoMaxMin: 60,
};

const MIN_MS = 60 * 1000;
const HORA_MS = 60 * MIN_MS;

export type RoleComJanela = Pick<
  Role,
  "dataHoraSaida" | "iniciadoEm" | "encerradoEm"
>;

const numeroPositivo = (valor: unknown, padrao: number): number =>
  typeof valor === "number" && Number.isFinite(valor) && valor > 0 ?
    valor :
    padrao;

/** Doc ausente ou campo fora do contrato cai no padrão (12 h / 60 min). */
export const lerConfigRoleAoVivo = (dados: unknown): ConfigRoleAoVivo => {
  const bruto = dados && typeof dados === "object" ?
    dados as Record<string, unknown> :
    {};
  const padrao = CONFIG_ROLE_AO_VIVO_PADRAO;
  return {
    duracaoPadraoHoras: numeroPositivo(
      bruto.duracaoPadraoHoras,
      padrao.duracaoPadraoHoras,
    ),
    inicioAntecipadoMaxMin: numeroPositivo(
      bruto.inicioAntecipadoMaxMin,
      padrao.inicioAntecipadoMaxMin,
    ),
  };
};

export type JanelaAoVivo = {
  /** ms epoch — `iniciadoEm` ou a saída. */
  inicio: number;
  /** ms epoch — início + duração padrão, sem o encerramento. */
  fimBase: number;
  /** ms epoch — fim efetivo (considera `encerradoEm`). */
  fim: number;
};

const msDe = (iso: string | null | undefined): number | null => {
  if (!iso) return null;
  const ms = Date.parse(iso);
  return Number.isNaN(ms) ? null : ms;
};

/** `null` se a saída não é uma data válida. */
export const janelaAoVivo = (
  role: RoleComJanela,
  config: ConfigRoleAoVivo = CONFIG_ROLE_AO_VIVO_PADRAO,
): JanelaAoVivo | null => {
  const saida = msDe(role.dataHoraSaida);
  if (saida === null) return null;
  const inicio = msDe(role.iniciadoEm) ?? saida;
  const fimBase = inicio + config.duracaoPadraoHoras * HORA_MS;
  const encerrado = msDe(role.encerradoEm);
  const fim = encerrado !== null && encerrado < fimBase ? encerrado : fimBase;
  return {inicio, fimBase, fim};
};

export const statusRole = (
  role: RoleComJanela,
  agora: number | Date = Date.now(),
  config: ConfigRoleAoVivo = CONFIG_ROLE_AO_VIVO_PADRAO,
): StatusRole => {
  const janela = janelaAoVivo(role, config);
  if (!janela) return "agendado";
  const instante = agora instanceof Date ? agora.getTime() : agora;
  if (instante >= janela.fim) return "encerrado";
  const saida = msDe(role.dataHoraSaida) ?? janela.inicio;
  if (role.iniciadoEm || instante >= saida) return "ao_vivo";
  return "agendado";
};
