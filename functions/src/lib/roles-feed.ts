import {roleRepository} from "../repositories";
import type {Role} from "../types/role";
import {janelaBuscaAoVivo} from "./ao-vivo-perto";
import {carregarConfigRoleAoVivo} from "./config-role-ao-vivo";
import type {IntervaloQuando} from "./quando";
import {statusRole} from "./status-role";

/**
 * Rolês da aba Rolês do Explorar (`GET /roles` e `GET /feed/contagens`):
 * os que ainda vão sair e, quando o filtro inclui agora, os que já saíram e
 * seguem ao vivo, de qualquer piloto (dá para entrar atrasado, SPEC 076).
 * Somem quando o líder finaliza ou ao fim da duração padrão (12 h). Quem
 * chama continua tirando bloqueados, recusados, `soMembros` e fora do raio.
 */
export const listarRolesDoFeed = async (
  intervalo: IntervaloQuando,
  ritmo?: Role["ritmo"],
): Promise<Role[]> => {
  const futuros = roleRepository.listar({
    dataInicioIso: intervalo.dataInicioIso,
    dataFimIso: intervalo.dataFimIso,
    ritmo,
  });
  const agora = Date.now();
  if (Date.parse(intervalo.dataInicioIso) > agora) return futuros;

  const config = await carregarConfigRoleAoVivo();
  const [lista, jaSairam] = await Promise.all([
    futuros,
    roleRepository.listar({
      dataInicioIso: janelaBuscaAoVivo(agora, config).dataInicioIso,
      dataFimIso: intervalo.dataInicioIso,
      ritmo,
    }),
  ]);
  const ids = new Set(lista.map((r) => r.id));
  const aoVivo = jaSairam.filter((r) =>
    !ids.has(r.id) && statusRole(r, agora, config) === "ao_vivo");
  return [...aoVivo, ...lista];
};
