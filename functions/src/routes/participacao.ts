import {Router, Request, Response} from "express";
import {responderErro} from "../middleware/errors";
import {erroDe, log} from "../lib/log";
import {registrarAtividade, removerAtividade} from "../lib/atividade-gancho";
import {param} from "../lib/params";
import {
  presencaComboioRepository,
  roleRepository,
  usuarioRoleRepository,
  usuarioRepository,
} from "../repositories";
import {agendarLembrete, cancelarLembrete} from "../lib/lembretes";
import {notificarEntradaRole, notificarPedidoVaga} from "../lib/notificacoes";
import {carregarConfigRoleAoVivo} from "../lib/config-role-ao-vivo";
import {statusRole} from "../lib/status-role";
import {clubesDoUsuario, ERRO_NAO_MEMBRO, roleVisivelPara} from "../lib/motoclube";
import {recalcularEstatisticas} from "../lib/motoclube-servico";
import type {UsuarioRole} from "../types/usuario-role";

/**
 * REST de participação no rolê (coleção `usersrole`).
 *
 * GET    /roles/:id/participacao
 * POST   /roles/:id/participacao
 * PATCH  /roles/:id/participacao
 * DELETE /roles/:id/participacao
 */
export const participacaoRouter = Router();

const idPedido = (usuarioId: string, roleId: string): string =>
  `${usuarioId}_${roleId}`;

const estaRecusado = (pedido: UsuarioRole): boolean =>
  pedido.recusadoEm !== null;

const uidAutenticado = (req: Request, res: Response): string | null => {
  const uid = req.usuario?.uid;
  if (!uid) {
    res.status(401).json({erro: "Não autenticado"});
    return null;
  }
  return uid;
};

participacaoRouter.get(
  "/:id/participacao",
  async (req: Request, res: Response) => {
    try {
      const uid = uidAutenticado(req, res);
      if (!uid) {
        return;
      }

      const roleId = param(req, "id");
      const pedido = await usuarioRoleRepository.buscarPorUsuarioERole(
        uid,
        roleId,
      );
      if (!pedido) {
        res.status(404).json({erro: "Participação não encontrada"});
        return;
      }
      res.json(pedido);
    } catch (error) {
      responderErro(res, error);
    }
  },
);

participacaoRouter.post(
  "/:id/participacao",
  async (req: Request, res: Response) => {
    try {
      const uid = uidAutenticado(req, res);
      if (!uid) {
        return;
      }

      const roleId = param(req, "id");
      const role = await roleRepository.buscarPorId(roleId);
      if (!role) {
        res.status(404).json({erro: "Rolê não encontrado"});
        return;
      }
      if (role.criadorId === uid) {
        res.status(403).json({
          erro: "O organizador não solicita vaga no próprio rolê",
        });
        return;
      }
      // SPEC 078 (MC18): rolê exclusivo do clube só aceita membro.
      if (role.soMembros === true && role.motoclubeId) {
        const eu = await usuarioRepository.buscarPorId(uid);
        if (!roleVisivelPara(role, clubesDoUsuario(eu))) {
          res.status(403).json({erro: ERRO_NAO_MEMBRO});
          return;
        }
      }
      // SPEC 076 — quem chega atrasado ainda entra; só o rolê encerrado fecha.
      if (
        statusRole(role, Date.now(), await carregarConfigRoleAoVivo()) ===
        "encerrado"
      ) {
        res.status(400).json({erro: "este rolê já aconteceu"});
        return;
      }

      const existente = await usuarioRoleRepository.buscarPorUsuarioERole(
        uid,
        roleId,
      );
      if (existente) {
        if (estaRecusado(existente)) {
          res.status(409).json({erro: "solicitação recusada"});
          return;
        }
        res.json(existente);
        return;
      }

      const aberto = role.acesso === "aberto";
      const criado = await usuarioRoleRepository.criar({
        usuarioId: uid,
        roleId,
        criadorId: role.criadorId,
        aceito: aberto,
      });
      log.info("Participacao", aberto ? "Entrada em rolê aberto" : "Solicitação criada", {
        roleId,
        usuarioId: uid,
        criadorId: role.criadorId,
      });
      if (aberto) {
        await registrarAtividade({
          tipo: "entrada_role",
          partes: [uid, roleId],
          autorId: uid,
          alvoTipo: "role",
          alvoId: roleId,
          refId: criado.id,
          createdAt: criado.aceitoEm ?? criado.createdAt,
        });
        await agendarLembrete(
          {roleId: role.id, userId: uid, titulo: role.titulo},
          role.dataHoraSaida,
        );
        await notificarEntradaRole(role.criadorId, role.id, role.titulo, uid)
          .catch((error) => {
            log.warn("Participacao", "Push de entrada falhou", {
              roleId,
              criadorId: role.criadorId,
              ...erroDe(error),
            });
          });
      } else {
        await notificarPedidoVaga(role.criadorId, role.id, role.titulo, uid);
      }
      if (aberto) await recalcularEstatisticas(role.motoclubeId);
      res.status(201).json(criado);
    } catch (error) {
      responderErro(res, error);
    }
  },
);

participacaoRouter.patch(
  "/:id/participacao",
  async (req: Request, res: Response) => {
    try {
      const uid = uidAutenticado(req, res);
      if (!uid) {
        return;
      }

      const notificar = (req.body ?? {}).notificar;
      if (typeof notificar !== "boolean") {
        res.status(400).json({erro: "notificar é obrigatório"});
        return;
      }

      const roleId = param(req, "id");
      const pedido = await usuarioRoleRepository.buscarPorUsuarioERole(
        uid,
        roleId,
      );
      if (!pedido) {
        res.status(404).json({erro: "Participação não encontrada"});
        return;
      }
      if (estaRecusado(pedido)) {
        res.status(409).json({erro: "solicitação recusada"});
        return;
      }

      const atualizado = await usuarioRoleRepository.atualizarNotificar(
        idPedido(uid, roleId),
        {notificar},
      );
      log.info("Participacao", "Preferência de notificação atualizada", {
        roleId,
        usuarioId: uid,
        notificar,
      });
      res.json(atualizado);
    } catch (error) {
      responderErro(res, error);
    }
  },
);

/**
 * SPEC 076 — consentimento de localização ao vivo. Só em rolê marcado.
 * O líder não tem doc de participação: responde 200 e o app guarda a escolha.
 */
participacaoRouter.put(
  "/:id/participacao/localizacao",
  async (req: Request, res: Response) => {
    try {
      const uid = uidAutenticado(req, res);
      if (!uid) {
        return;
      }
      const ativo = (req.body ?? {}).ativo;
      if (typeof ativo !== "boolean") {
        res.status(400).json({erro: "ativo é obrigatório"});
        return;
      }
      const roleId = param(req, "id");
      const role = await roleRepository.buscarPorId(roleId);
      if (!role) {
        res.status(404).json({erro: "Rolê não encontrado"});
        return;
      }
      if (!role.localizacaoAoVivo) {
        res.status(409).json({erro: "Este rolê não tem localização ao vivo"});
        return;
      }
      if (role.criadorId === uid) {
        res.json({compartilharLocalizacao: ativo});
        return;
      }
      const pedido = await usuarioRoleRepository.buscarPorUsuarioERole(uid, roleId);
      if (!pedido) {
        res.status(404).json({erro: "Participação não encontrada"});
        return;
      }
      if (estaRecusado(pedido)) {
        res.status(409).json({erro: "solicitação recusada"});
        return;
      }
      const atualizado = await usuarioRoleRepository.atualizarCompartilhar(
        idPedido(uid, roleId),
        ativo,
      );
      log.info("Participacao", "Consentimento de localização atualizado", {
        roleId,
        usuarioId: uid,
        ativo,
      });
      res.json(atualizado);
    } catch (error) {
      responderErro(res, error);
    }
  },
);

participacaoRouter.delete(
  "/:id/participacao",
  async (req: Request, res: Response) => {
    try {
      const uid = uidAutenticado(req, res);
      if (!uid) {
        return;
      }

      const roleId = param(req, "id");
      const role = await roleRepository.buscarPorId(roleId);
      await usuarioRoleRepository.remover(idPedido(uid, roleId));
      await removerAtividade("entrada_role", [uid, roleId]);
      await cancelarLembrete(roleId, uid, role?.dataHoraSaida ?? "");
      await recalcularEstatisticas(role?.motoclubeId);
      // SPEC 072: quem sai do rolê para de compartilhar a posição com o comboio.
      try {
        await presencaComboioRepository.apagar(roleId, uid);
      } catch (error) {
        log.warn("Participacao", "Falha ao apagar presença do comboio", {
          roleId,
          usuarioId: uid,
          ...erroDe(error),
        });
      }
      log.info("Participacao", "Solicitação removida", {roleId, usuarioId: uid});
      res.status(204).send();
    } catch (error) {
      responderErro(res, error);
    }
  },
);
