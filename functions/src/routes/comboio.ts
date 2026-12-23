import {Router, Request, Response} from "express";
import {autenticar} from "../middleware/auth";
import {autenticarCloudTasks} from "../middleware/cloud-tasks-oidc";
import {responderErro} from "../middleware/errors";
import {rateLimitAutenticado} from "../middleware/rate-limit";
import {parsePosicaoComboio} from "../lib/comboio";
import {cobrarLocalizacaoPendente} from "../lib/cobranca-localizacao";
import {agendarLimpezaComboio} from "../lib/comboio-limpeza";
import {
  apagarPresencasDoRole,
  carregarConfigComboio,
  definirPausaComboio,
  montarComboio,
  pararCompartilhamento,
  registrarPosicao,
  type ResultadoPosicao,
} from "../lib/comboio-servico";
import {carregarConfigRoleAoVivo} from "../lib/config-role-ao-vivo";
import {erroDe, log} from "../lib/log";
import {param} from "../lib/params";
import {ehParticipanteAceito} from "../lib/participante-role";
import {statusRole} from "../lib/status-role";
import {presencaComboioRepository, roleRepository} from "../repositories";

/**
 * SPEC 072 — comboio (localização ao vivo no rolê). Montado em `/roles`.
 *
 * POST /roles/:id/comboio/compartilhar  {ativo}  liga/desliga (desligar apaga a presença)
 * POST /roles/:id/comboio/posicao       {lat, lng, precisaoM?, velocidadeKmh?, rumo?}
 * POST /roles/:id/comboio/pausa         {pausado}  SPEC 088: "Pausado" para o grupo
 * GET  /roles/:id/comboio               lista com estado e acompanhante
 *
 * 404 com a flag `config/comboio.ativo` desligada, 403 para quem não é criador
 * nem aceito, 409 fora do ao vivo (a posição também apaga a presença),
 * 429 em posição a menos de 5 s da anterior.
 *
 * `comboioInternoRouter` (montado em `/interno/roles`):
 * POST /interno/roles/:id/limpar-presenca  Cloud Tasks (OIDC), fim + 15 min
 */
export const comboioRouter = Router();
export const comboioInternoRouter = Router();

const protegido = [autenticar, rateLimitAutenticado];

const ERRO_FLAG = "Comboio indisponível";
const ERRO_PARTICIPANTE = "Só o líder e os pilotos confirmados usam o comboio";
const ERRO_AO_VIVO = "O rolê não está ao vivo";

const RESPOSTA_POSICAO: Record<
  Exclude<ResultadoPosicao, "ok">,
  {status: number; erro: string; codigo: string}
> = {
  flag_desligada: {status: 404, erro: ERRO_FLAG, codigo: "flag_desligada"},
  nao_encontrado: {status: 404, erro: "Rolê não encontrado", codigo: "nao_encontrado"},
  nao_participante: {status: 403, erro: ERRO_PARTICIPANTE, codigo: "nao_participante"},
  fora_do_ao_vivo: {status: 409, erro: ERRO_AO_VIVO, codigo: "fora_do_ao_vivo"},
  nao_compartilhando: {
    status: 409,
    erro: "Ligue o compartilhamento antes de enviar a posição",
    codigo: "nao_compartilhando",
  },
  muito_rapido: {status: 429, erro: "Posição enviada cedo demais", codigo: "muito_rapido"},
};

comboioRouter.post(
  "/:id/comboio/compartilhar",
  ...protegido,
  async (req: Request, res: Response) => {
    try {
      const uid = req.usuario?.uid;
      if (!uid) {
        res.status(401).json({erro: "Não autenticado"});
        return;
      }
      const ativo = (req.body ?? {}).ativo;
      if (typeof ativo !== "boolean") {
        res.status(400).json({erro: "ativo é obrigatório"});
        return;
      }
      const config = await carregarConfigComboio();
      if (!config.ativo) {
        res.status(404).json({erro: ERRO_FLAG});
        return;
      }
      const roleId = param(req, "id");
      if (!ativo) {
        // Desligar sempre funciona (até fora do ao vivo): só apaga.
        await pararCompartilhamento(roleId, uid);
        res.json({compartilhando: false});
        return;
      }
      const role = await roleRepository.buscarPorId(roleId);
      if (!role) {
        res.status(404).json({erro: "Rolê não encontrado"});
        return;
      }
      if (!role.localizacaoAoVivo) {
        res.status(404).json({erro: ERRO_FLAG});
        return;
      }
      if (!(await ehParticipanteAceito(role, uid))) {
        res.status(403).json({erro: ERRO_PARTICIPANTE});
        return;
      }
      const configRole = await carregarConfigRoleAoVivo();
      if (statusRole(role, Date.now(), configRole) !== "ao_vivo") {
        await pararCompartilhamento(roleId, uid);
        res.status(409).json({erro: ERRO_AO_VIVO});
        return;
      }
      await presencaComboioRepository.ativar(roleId, uid, new Date().toISOString());
      await agendarLimpezaComboio(roleId, role, configRole);
      log.info("Comboio", "Compartilhamento ligado", {roleId, uid});
      res.json({compartilhando: true, intervaloEnvioSeg: config.intervaloEnvioSeg});
    } catch (error) {
      responderErro(res, error);
    }
  },
);

comboioRouter.post(
  "/:id/comboio/posicao",
  ...protegido,
  async (req: Request, res: Response) => {
    try {
      const uid = req.usuario?.uid;
      if (!uid) {
        res.status(401).json({erro: "Não autenticado"});
        return;
      }
      const lido = parsePosicaoComboio(req.body);
      if (!lido.ok) {
        res.status(400).json({erro: lido.erro});
        return;
      }
      const resultado = await registrarPosicao(param(req, "id"), uid, lido.posicao);
      if (resultado === "ok") {
        res.status(204).send();
        return;
      }
      const r = RESPOSTA_POSICAO[resultado];
      res.status(r.status).json({erro: r.erro, codigo: r.codigo});
    } catch (error) {
      responderErro(res, error);
    }
  },
);

comboioRouter.post(
  "/:id/comboio/pausa",
  ...protegido,
  async (req: Request, res: Response) => {
    try {
      const uid = req.usuario?.uid;
      if (!uid) {
        res.status(401).json({erro: "Não autenticado"});
        return;
      }
      const pausado = (req.body ?? {}).pausado;
      if (typeof pausado !== "boolean") {
        res.status(400).json({erro: "pausado é obrigatório"});
        return;
      }
      // Só mexe na presença do próprio piloto; sem presença não faz nada.
      await definirPausaComboio(param(req, "id"), uid, pausado);
      res.json({pausado});
    } catch (error) {
      responderErro(res, error);
    }
  },
);

comboioRouter.get(
  "/:id/comboio",
  ...protegido,
  async (req: Request, res: Response) => {
    try {
      const uid = req.usuario?.uid;
      if (!uid) {
        res.status(401).json({erro: "Não autenticado"});
        return;
      }
      const config = await carregarConfigComboio();
      if (!config.ativo) {
        res.status(404).json({erro: ERRO_FLAG});
        return;
      }
      const role = await roleRepository.buscarPorId(param(req, "id"));
      if (!role) {
        res.status(404).json({erro: "Rolê não encontrado"});
        return;
      }
      if (!role.localizacaoAoVivo) {
        res.status(404).json({erro: ERRO_FLAG});
        return;
      }
      if (!(await ehParticipanteAceito(role, uid))) {
        res.status(403).json({erro: ERRO_PARTICIPANTE});
        return;
      }
      res.json(await montarComboio(role, uid, config));
    } catch (error) {
      responderErro(res, error);
    }
  },
);

/** SPEC 076 CR7 — 1 min após o início. Após auth, sempre 2xx. */
comboioInternoRouter.post(
  "/:id/cobrar-localizacao",
  autenticarCloudTasks,
  async (req: Request, res: Response) => {
    const roleId = param(req, "id");
    try {
      const resultado = await cobrarLocalizacaoPendente(roleId, (req.body ?? {}).instante);
      log.info("Comboio", "Cobrança de localização concluída", {roleId, ...resultado});
      res.status(200).json(resultado);
    } catch (error) {
      log.error("Comboio", "Erro na cobrança de localização", {roleId, ...erroDe(error)});
      res.status(200).json({erro: "falha na cobrança, task consumida"});
    }
  },
);

/** Após auth, sempre 2xx para a task ser consumida. */
comboioInternoRouter.post(
  "/:id/limpar-presenca",
  autenticarCloudTasks,
  async (req: Request, res: Response) => {
    const roleId = param(req, "id");
    try {
      const role = await roleRepository.buscarPorId(roleId);
      if (role) {
        const configRole = await carregarConfigRoleAoVivo();
        if (statusRole(role, Date.now(), configRole) !== "encerrado") {
          // Horário remarcado: a limpeza nova foi agendada com o novo instante.
          res.status(200).json({ignorado: "rolê ainda não encerrou"});
          return;
        }
      }
      const removidas = await apagarPresencasDoRole(roleId);
      log.info("Comboio", "Presenças limpas pela tarefa", {roleId, removidas});
      res.status(200).json({removidas});
    } catch (error) {
      log.error("Comboio", "Erro na limpeza", {roleId, ...erroDe(error)});
      res.status(200).json({erro: "falha na limpeza, task consumida"});
    }
  },
);
