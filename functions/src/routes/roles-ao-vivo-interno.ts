import {Router, Request, Response} from "express";
import {autenticarCloudTasks} from "../middleware/cloud-tasks-oidc";
import {
  enviarPushRoleAoVivo,
  processarFimRoleAoVivo,
} from "../lib/envio-role-ao-vivo";
import {erroDe, log} from "../lib/log";
import {param} from "../lib/params";
import {lerPayloadTarefaAoVivo} from "../lib/role-ao-vivo";

/**
 * SPEC 071 — tarefas do rolê ao vivo, chamadas só pelo Cloud Tasks (OIDC).
 * Após auth, sempre 2xx para a task ser consumida.
 *
 * POST /interno/roles/:id/ao-vivo → push `role_ao_vivo` aos confirmados
 * POST /interno/roles/:id/fim     → `aoEncerrarRole` quando a janela fecha
 */
export const rolesAoVivoInternoRouter = Router();

rolesAoVivoInternoRouter.post(
  "/:id/ao-vivo",
  autenticarCloudTasks,
  async (req: Request, res: Response) => {
    try {
      const lido = lerPayloadTarefaAoVivo(param(req, "id"), "inicio", req.body);
      if (!lido.ok) {
        log.info("RoleAoVivo", "Tarefa ignorada", {motivo: lido.motivo});
        res.status(200).json({ignorado: lido.motivo});
        return;
      }
      const resultado = await enviarPushRoleAoVivo(lido.payload);
      log.info("RoleAoVivo", "Handler de início concluído", {
        roleId: lido.payload.roleId,
        ...resultado,
      });
      res.status(200).json(resultado);
    } catch (error) {
      log.error("RoleAoVivo", "Erro no handler de início", {...erroDe(error)});
      res.status(200).json({erro: "falha no envio, task consumida"});
    }
  },
);

rolesAoVivoInternoRouter.post(
  "/:id/fim",
  autenticarCloudTasks,
  async (req: Request, res: Response) => {
    try {
      const lido = lerPayloadTarefaAoVivo(param(req, "id"), "fim", req.body);
      if (!lido.ok) {
        log.info("RoleAoVivo", "Tarefa ignorada", {motivo: lido.motivo});
        res.status(200).json({ignorado: lido.motivo});
        return;
      }
      const resultado = await processarFimRoleAoVivo(lido.payload);
      log.info("RoleAoVivo", "Handler de fim concluído", {
        roleId: lido.payload.roleId,
        ...resultado,
      });
      res.status(200).json(resultado);
    } catch (error) {
      log.error("RoleAoVivo", "Erro no handler de fim", {...erroDe(error)});
      res.status(200).json({erro: "falha no processamento, task consumida"});
    }
  },
);
