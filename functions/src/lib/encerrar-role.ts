import {erroDe, log} from "./log";
import {presencaComboioRepository, roleRepository, sosRepository} from "../repositories";
import {recalcularEstatisticas} from "./motoclube-servico";

/**
 * SPEC 071 — ponto de extensão do fim do rolê ao vivo.
 *
 * Chamado:
 * - por `POST /roles/:id/encerrar` (o líder encerrou antes do fim);
 * - pela tarefa de fim (`POST /interno/roles/:id/fim`, Cloud Tasks), quando a
 *   janela fecha sozinha.
 *
 * Pode rodar mais de uma vez para o mesmo rolê: cada passo precisa ser idempotente.
 * Falha de um passo é logada e não impede os outros nem a resposta da rota.
 *
 * Onde plugar:
 * - SPEC 072 (comboio): apagar as presenças/localizações do rolê.
 * - SPEC 073 (SOS): resolver os SOS ainda abertos do rolê.
 */
export type MotivoEncerramento = "lider" | "fim_da_janela";

type PassoEncerramento = {
  nome: string;
  executar: (roleId: string, motivo: MotivoEncerramento) => Promise<unknown>;
};

const PASSOS: PassoEncerramento[] = [
  // SPEC 072: presenças do comboio (e a trava de avaliação) saem quando o rolê acaba.
  {nome: "presencas", executar: (roleId) => presencaComboioRepository.apagarPorRole(roleId)},
  // SPEC 073: SOS abertos viram resolvido; coordenadas dos SOS do rolê são apagadas.
  {nome: "sos", executar: (roleId) => sosRepository.resolverAbertosDoRole(roleId)},
  {nome: "sos_coordenadas", executar: (roleId) => sosRepository.apagarCoordenadasDoRole(roleId)},
  // SPEC 078 (MC19): rolê do clube realizado entra em rolês e km juntos.
  {
    nome: "motoclube_estatisticas",
    executar: async (roleId) =>
      recalcularEstatisticas((await roleRepository.buscarPorId(roleId))?.motoclubeId),
  },
];

export const aoEncerrarRole = async (
  roleId: string,
  motivo: MotivoEncerramento,
): Promise<void> => {
  for (const passo of PASSOS) {
    try {
      await passo.executar(roleId, motivo);
    } catch (error) {
      log.error("RoleAoVivo", "Falha em passo do encerramento", {
        roleId,
        motivo,
        passo: passo.nome,
        ...erroDe(error),
      });
    }
  }
  log.info("RoleAoVivo", "Encerramento processado", {
    roleId,
    motivo,
    passos: PASSOS.length,
  });
};
