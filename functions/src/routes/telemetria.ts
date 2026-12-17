import {atualizarDesbravadoSilencioso} from "../lib/desbravado-servico";
import {trechoCortadoPorPausa} from "../lib/pausa-telemetria";
import {Router, Request, Response} from "express";
import {autenticar} from "../middleware/auth";
import {responderErro} from "../middleware/errors";
import {
  rateLimitAutenticado,
  rateLimitPontoTelemetria,
} from "../middleware/rate-limit";
import {param} from "../lib/params";
import {registrarAtividade, removerAtividade} from "../lib/atividade-gancho";
import {
  concederConquistas,
  gravarMedalhas,
  medalhasParaLeitor,
} from "../lib/conquistas";
import type {MedalhaTelemetria} from "../types/conquista";
import {
  parseAmostrasConquista,
  parseAmostrasTrecho,
  parseLimiteTelemetria,
  validarBodyRoleTelemetria,
  validarPatchTelemetria,
} from "../lib/role-telemetria";
import {
  HEADER_SESSAO_TOKEN,
  criarTelemetriaSessao,
  ingerirPontoSessao,
  sessaoParaResposta,
} from "../lib/telemetria-sessao";
import {ehParticipanteAceito} from "../lib/participante-role";
import {
  roleRepository,
  roleTelemetriaRepository,
  telemetriaSessaoRepository,
} from "../repositories";

/**
 * Telemetria GPS de passeio próprio (standalone).
 *
 * POST /telemetria/sessao/:id/ponto — Capgo native (token de sessão; com
 *      `roleId` na sessão, também alimenta o comboio — SPEC 072)
 * POST /telemetria/sessao — abre sessão ao vivo (Bearer). Body `{roleId?}`
 * GET  /telemetria/sessao/:id — agregados ao vivo (Bearer)
 * DELETE /telemetria/sessao/:id — encerra sessão ao vivo (Bearer)
 * POST /telemetria          — aceita `roleId` (SPEC 072)
 * GET  /telemetria          — `?roleId=` filtra as gravações do rolê
 * GET  /telemetria/:id
 * PATCH /telemetria/:id
 * DELETE /telemetria/:id
 */
export const telemetriaRouter = Router();

const uidAutenticado = (req: Request, res: Response): string | null => {
  const uid = req.usuario?.uid;
  if (!uid) {
    res.status(401).json({erro: "Não autenticado"});
    return null;
  }
  return uid;
};

const tokenDoHeader = (req: Request): string | null => {
  const bruto = req.headers[HEADER_SESSAO_TOKEN];
  if (typeof bruto === "string" && bruto.trim()) {
    return bruto.trim();
  }
  if (Array.isArray(bruto) && bruto[0]?.trim()) {
    return bruto[0].trim();
  }
  return null;
};

const ROLE_ID_MAX = 128;

/**
 * SPEC 072: `roleId` opcional. Só vale se o rolê existe e o uid é criador ou
 * aceito; senão a gravação segue avulsa (`null`), sem travar o envio pendente.
 */
const roleIdVinculado = async (bruto: unknown, uid: string): Promise<string | null> => {
  if (typeof bruto !== "string") return null;
  const roleId = bruto.trim();
  if (!roleId || roleId.length > ROLE_ID_MAX || roleId.includes("/")) return null;
  const role = await roleRepository.buscarPorId(roleId);
  if (!role) return null;
  return (await ehParticipanteAceito(role, uid)) ? role.id : null;
};

const registrarAtividadeTelemetria = (uid: string, id: string, createdAt: string) =>
  registrarAtividade({
    tipo: "telemetria",
    partes: [id],
    autorId: uid,
    alvoTipo: "telemetria",
    alvoId: id,
    refId: id,
    createdAt,
  });

/** Ingestão nativa Capgo — sem Bearer Firebase (JWT expira com tela off). */
telemetriaRouter.post(
  "/sessao/:id/ponto",
  rateLimitPontoTelemetria,
  async (req: Request, res: Response) => {
    try {
      const token = tokenDoHeader(req);
      if (!token) {
        res.status(401).json({erro: "Token de sessão ausente"});
        return;
      }
      const resultado = await ingerirPontoSessao(
        param(req, "id"),
        token,
        (req.body ?? {}) as Record<string, unknown>,
      );
      if (resultado === "ok") {
        res.status(204).send();
        return;
      }
      if (resultado === "body_invalido") {
        res.status(400).json({erro: "Ponto GPS inválido"});
        return;
      }
      if (resultado === "token_invalido") {
        res.status(401).json({erro: "Token de sessão inválido"});
        return;
      }
      if (resultado === "expirada") {
        res.status(410).json({erro: "Sessão expirada"});
        return;
      }
      res.status(404).json({erro: "Sessão não encontrada"});
    } catch (error) {
      responderErro(res, error);
    }
  },
);

telemetriaRouter.use(autenticar);
telemetriaRouter.use(rateLimitAutenticado);

telemetriaRouter.post("/sessao", async (req: Request, res: Response) => {
  try {
    const uid = uidAutenticado(req, res);
    if (!uid) {
      return;
    }
    const roleId = await roleIdVinculado((req.body ?? {}).roleId, uid);
    const criada = await criarTelemetriaSessao(uid, roleId);
    res.status(201).json(criada);
  } catch (error) {
    responderErro(res, error);
  }
});

telemetriaRouter.get("/sessao/:id", async (req: Request, res: Response) => {
  try {
    const uid = uidAutenticado(req, res);
    if (!uid) {
      return;
    }
    const doc = await telemetriaSessaoRepository.buscarPorId(param(req, "id"));
    if (!doc || doc.usuarioId !== uid) {
      res.status(404).json({erro: "Sessão não encontrada"});
      return;
    }
    res.json(sessaoParaResposta(doc));
  } catch (error) {
    responderErro(res, error);
  }
});

telemetriaRouter.delete("/sessao/:id", async (req: Request, res: Response) => {
  try {
    const uid = uidAutenticado(req, res);
    if (!uid) {
      return;
    }
    const doc = await telemetriaSessaoRepository.buscarPorId(param(req, "id"));
    if (!doc || doc.usuarioId !== uid) {
      res.status(404).json({erro: "Sessão não encontrada"});
      return;
    }
    await telemetriaSessaoRepository.excluir(doc.id);
    res.status(204).send();
  } catch (error) {
    responderErro(res, error);
  }
});

telemetriaRouter.post("/", async (req: Request, res: Response) => {
  try {
    const uid = uidAutenticado(req, res);
    if (!uid) {
      return;
    }

    const validado = validarBodyRoleTelemetria(
      (req.body ?? {}) as Record<string, unknown>,
      uid,
    );
    if (!validado.ok) {
      res.status(400).json({erro: validado.erro});
      return;
    }

    const roleId = await roleIdVinculado((req.body ?? {}).roleId, uid);
    const criado = await roleTelemetriaRepository.criar({
      usuarioId: uid,
      ...validado.dados,
      roleId,
    });
    const {conquistas, medalhas} = await concederConquistas(
      {
        usuarioId: uid,
        telemetriaId: criado.id,
        tracado: validado.dados.tracado,
        iniciadoEm: validado.dados.iniciadoEm,
        encerradoEm: validado.dados.encerradoEm,
      },
      parseAmostrasConquista((req.body as Record<string, unknown>)?.amostras),
      // SPEC 088 Q8: trecho cortado por pausa não vale (defesa contra app antigo).
      parseAmostrasTrecho((req.body as Record<string, unknown>)?.amostrasTrecho)
        .filter((a) => !trechoCortadoPorPausa(a, validado.dados.pausas ?? [])),
    );
    await gravarMedalhas(criado.id, medalhas);
    const bandeirasNovas = await atualizarDesbravadoSilencioso(uid);
    if (criado.publica) {
      await registrarAtividadeTelemetria(uid, criado.id, criado.createdAt);
    }
    res.status(201).json({...criado, medalhas: undefined, conquistas, bandeirasNovas});
  } catch (error) {
    responderErro(res, error);
  }
});

telemetriaRouter.get("/", async (req: Request, res: Response) => {
  try {
    const uid = uidAutenticado(req, res);
    if (!uid) {
      return;
    }

    const roleId = typeof req.query.roleId === "string" && req.query.roleId.trim() ?
      req.query.roleId.trim().slice(0, ROLE_ID_MAX) :
      undefined;
    const lista = await roleTelemetriaRepository.listarPorUsuario(uid, {
      limite: parseLimiteTelemetria(req.query.limite),
      roleId,
    });
    res.json(lista);
  } catch (error) {
    responderErro(res, error);
  }
});

telemetriaRouter.get("/:id", async (req: Request, res: Response) => {
  try {
    const uid = uidAutenticado(req, res);
    if (!uid) {
      return;
    }

    const doc = await roleTelemetriaRepository.buscarPorId(param(req, "id"));
    if (!doc || (!doc.publica && doc.usuarioId !== uid)) {
      res.status(404).json({erro: "Telemetria não encontrada"});
      return;
    }
    res.json({
      ...doc,
      medalhas: medalhasParaLeitor(
        (doc.medalhas ?? []) as MedalhaTelemetria[],
        doc.usuarioId === uid,
      ),
    });
  } catch (error) {
    responderErro(res, error);
  }
});

telemetriaRouter.patch("/:id", async (req: Request, res: Response) => {
  try {
    const uid = uidAutenticado(req, res);
    if (!uid) {
      return;
    }

    const validado = validarPatchTelemetria(
      (req.body ?? {}) as Record<string, unknown>,
      uid,
    );
    if (!validado.ok) {
      res.status(400).json({erro: validado.erro});
      return;
    }

    const id = param(req, "id");
    const atual = await roleTelemetriaRepository.buscarPorId(id);
    if (!atual || atual.usuarioId !== uid) {
      res.status(404).json({erro: "Telemetria não encontrada"});
      return;
    }

    const atualizado = await roleTelemetriaRepository.atualizar(id, validado.dados);
    if (!atualizado) {
      res.status(404).json({erro: "Telemetria não encontrada"});
      return;
    }
    if (validado.dados.publica === true) {
      await registrarAtividadeTelemetria(uid, id, atualizado.createdAt);
    } else if (validado.dados.publica === false) {
      await removerAtividade("telemetria", [id]);
    }
    res.json({
      ...atualizado,
      medalhas: medalhasParaLeitor(
        (atualizado.medalhas ?? []) as MedalhaTelemetria[],
        true,
      ),
    });
  } catch (error) {
    responderErro(res, error);
  }
});

telemetriaRouter.delete("/:id", async (req: Request, res: Response) => {
  try {
    const uid = uidAutenticado(req, res);
    if (!uid) {
      return;
    }

    const id = param(req, "id");
    const atual = await roleTelemetriaRepository.buscarPorId(id);
    if (!atual || atual.usuarioId !== uid) {
      res.status(404).json({erro: "Telemetria não encontrada"});
      return;
    }

    await roleTelemetriaRepository.excluir(id);
    await removerAtividade("telemetria", [id]);
    await atualizarDesbravadoSilencioso(uid);
    res.status(204).send();
  } catch (error) {
    responderErro(res, error);
  }
});
