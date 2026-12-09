import {Router, Request, Response} from "express";
import {autenticar} from "../middleware/auth";
import {exigirAdmin} from "../middleware/exigir-admin";
import {responderErro} from "../middleware/errors";
import {rateLimitAutenticado} from "../middleware/rate-limit";
import {apelidoExibicao} from "../lib/apelido";
import {log} from "../lib/log";
import {
  baseSlug,
  clubeBateBusca,
  erroJaMembro,
  PAGINA_CLUBES,
  slugLivre,
  validarCadastro,
  validarEdicao,
} from "../lib/motoclube";
import {aposSaida, registrarEntrada} from "../lib/motoclube-servico";
import {sincronizarLiderOrganizador} from "../lib/organizador-servico";
import {motoclubeRepository, usuarioRepository} from "../repositories";
import type {Motoclube} from "../types/motoclube";

/**
 * SPEC 078 (MC3) — cadastro de motoclube. Só admin.
 *
 * GET  /admin/motoclubes?busca=&status=&semLider=&cursor=
 * GET  /admin/motoclubes/:id
 * POST /admin/motoclubes
 * PATCH /admin/motoclubes/:id           (qualquer campo, inclusive slug e liderId)
 * POST /admin/motoclubes/:id/arquivar
 */
export const adminMotoclubesRouter = Router();

adminMotoclubesRouter.use(autenticar);
adminMotoclubesRouter.use(rateLimitAutenticado);
adminMotoclubesRouter.use(exigirAdmin);

const corpo = (req: Request): Record<string, unknown> =>
  req.body && typeof req.body === "object" ? req.body as Record<string, unknown> : {};

const lerId = (req: Request): string =>
  typeof req.params.id === "string" ? req.params.id.trim() : "";

/** Item do admin: o clube com o líder hidratado. */
const paraItemAdmin = async (clubes: Motoclube[]) => {
  const lideres = await usuarioRepository.buscarPorIds(
    clubes.map((c) => c.liderId ?? "").filter(Boolean),
  );
  const porUid = new Map(lideres.map((u) => [u.uid, u]));
  return clubes.map((c) => {
    const lider = c.liderId ? porUid.get(c.liderId) : undefined;
    return {
      ...c,
      lider: lider ?
        {
          uid: lider.uid,
          nome: lider.nome,
          apelido: apelidoExibicao(lider),
          fotoUrl: lider.fotoUrl,
        } :
        null,
    };
  });
};

adminMotoclubesRouter.get("/", async (req: Request, res: Response) => {
  try {
    const busca = typeof req.query.busca === "string" ? req.query.busca : "";
    const status = req.query.status === "arquivado" || req.query.status === "ativo" ?
      req.query.status : undefined;
    const soSemLider = req.query.semLider === "1" || req.query.semLider === "true";
    const offset = Number(req.query.cursor) > 0 ? Math.floor(Number(req.query.cursor)) : 0;
    const todos = await motoclubeRepository.listar({status});
    const filtrados = todos
      .filter((c) => clubeBateBusca(c, busca))
      .filter((c) => !soSemLider || c.semLider || !c.liderId)
      .sort((a, b) => {
        // Sem líder primeiro (alerta), depois por nome.
        const sa = a.status === "ativo" && (a.semLider || !a.liderId) ? 0 : 1;
        const sb = b.status === "ativo" && (b.semLider || !b.liderId) ? 0 : 1;
        return sa - sb || a.nome.localeCompare(b.nome);
      });
    const pagina = filtrados.slice(offset, offset + PAGINA_CLUBES);
    res.json({
      itens: await paraItemAdmin(pagina),
      proximoCursor: offset + PAGINA_CLUBES < filtrados.length ?
        String(offset + PAGINA_CLUBES) : null,
      totalSemLider: todos.filter((c) => c.status === "ativo" && (c.semLider || !c.liderId)).length,
    });
  } catch (error) {
    responderErro(res, error);
  }
});

adminMotoclubesRouter.get("/:id", async (req: Request, res: Response) => {
  try {
    const clube = await motoclubeRepository.buscarPorId(lerId(req));
    if (!clube) {
      res.status(404).json({erro: "Motoclube não encontrado"});
      return;
    }
    const [item] = await paraItemAdmin([clube]);
    res.json(item);
  } catch (error) {
    responderErro(res, error);
  }
});

adminMotoclubesRouter.post("/", async (req: Request, res: Response) => {
  try {
    const adminUid = req.usuario?.uid as string;
    const v = validarCadastro(corpo(req), new Date());
    if (!v.ok) {
      res.status(v.status).json({erro: v.erro});
      return;
    }
    const base = baseSlug(v.dados.sigla, v.dados.nome);
    // Duas tentativas: se outro admin pegou o slug no meio, recalcula.
    for (let tentativa = 0; tentativa < 2; tentativa += 1) {
      const slug = slugLivre(base, await motoclubeRepository.slugsComPrefixo(base));
      const r = await motoclubeRepository.criar({...v.dados, slug, criadoPor: adminUid});
      if (r.ok) {
        await registrarEntrada(v.dados.liderId, r.clube.id);
        await sincronizarLiderOrganizador(v.dados.liderId, null, r.clube.nome);
        log.info("Motoclube", "Clube criado", {adminUid, clubeId: r.clube.id, slug});
        const [item] = await paraItemAdmin([r.clube]);
        res.status(201).json(item);
        return;
      }
      if (r.motivo === "lider_ausente") {
        res.status(404).json({erro: "Líder não encontrado"});
        return;
      }
      if (r.motivo === "lider_com_clube") {
        res.status(409).json({erro: erroJaMembro(r.clubeDoLider ?? "outro clube")});
        return;
      }
    }
    res.status(409).json({erro: "slug em uso; tente de novo"});
  } catch (error) {
    responderErro(res, error);
  }
});

adminMotoclubesRouter.patch("/:id", async (req: Request, res: Response) => {
  try {
    const adminUid = req.usuario?.uid as string;
    const id = lerId(req);
    const clube = await motoclubeRepository.buscarPorId(id);
    if (!clube || clube.status !== "ativo") {
      res.status(404).json({erro: "Motoclube não encontrado"});
      return;
    }
    const body = corpo(req);
    const v = validarEdicao(body, true, new Date());
    if (!v.ok) {
      res.status(v.status).json({erro: v.erro});
      return;
    }
    if (Object.keys(v.patch).length > 0) {
      const r = await motoclubeRepository.atualizar(id, v.patch);
      if (r === "slug") {
        res.status(409).json({erro: "slug em uso"});
        return;
      }
    }
    const novoLider = typeof body.liderId === "string" ? body.liderId.trim() : "";
    if (novoLider && novoLider !== clube.liderId) {
      const agoraIso = new Date().toISOString();
      const r = await motoclubeRepository.definirLiderAdmin(id, novoLider, agoraIso);
      if (!r.ok) {
        res.status(r.motivo === "ausente" ? 404 : 409).json({
          erro: r.motivo === "ausente" ?
            "Líder não encontrado" :
            erroJaMembro(r.clubeDoUsuario ?? "outro clube"),
        });
        return;
      }
      await sincronizarLiderOrganizador(novoLider, clube.liderId, clube.nome);
      const membro = await motoclubeRepository.membro(id, novoLider);
      if (membro && Date.now() - Date.parse(membro.entrouEm) < 60_000) {
        await registrarEntrada(novoLider, id);
      }
    }
    log.info("Motoclube", "Clube editado pelo admin", {adminUid, clubeId: id});
    const [item] = await paraItemAdmin([(await motoclubeRepository.buscarPorId(id)) as Motoclube]);
    res.json(item);
  } catch (error) {
    responderErro(res, error);
  }
});

adminMotoclubesRouter.post("/:id/arquivar", async (req: Request, res: Response) => {
  try {
    const adminUid = req.usuario?.uid as string;
    const id = lerId(req);
    const clube = await motoclubeRepository.buscarPorId(id);
    if (!clube || clube.status !== "ativo") {
      res.status(404).json({erro: "Motoclube não encontrado"});
      return;
    }
    const membros = await motoclubeRepository.listarMembrosAtivos(id);
    const arquivado = await motoclubeRepository.arquivar(id, new Date().toISOString());
    await Promise.all(membros.map((m) => aposSaida(id, m.usuarioId)));
    await sincronizarLiderOrganizador(null, clube.liderId, clube.nome);
    log.info("Motoclube", "Clube arquivado pelo admin", {
      adminUid,
      clubeId: id,
      membros: membros.length,
    });
    res.json(arquivado);
  } catch (error) {
    responderErro(res, error);
  }
});
