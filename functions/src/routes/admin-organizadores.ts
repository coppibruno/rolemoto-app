import {Router, Request, Response} from "express";
import {autenticar} from "../middleware/auth";
import {exigirAdmin} from "../middleware/exigir-admin";
import {responderErro} from "../middleware/errors";
import {rateLimitAutenticado} from "../middleware/rate-limit";
import {apelidoExibicao} from "../lib/apelido";
import {log} from "../lib/log";
import {param} from "../lib/params";
import {ehStatusOrganizador, validarDecisaoAdmin} from "../lib/organizador";
import {avisarDecisaoOrganizador} from "../lib/organizador-servico";
import {soltarItensDoUsuario} from "../lib/pedido-dono-servico";
import {usuarioRepository} from "../repositories";
import type {Organizador} from "../types/organizador";
import type {Usuario} from "../types/usuario";

/**
 * SPEC 080 — aprovação de organizadores. Só admin.
 *
 * GET /admin/organizadores?status=pendente|aprovado|recusado
 * GET /admin/organizadores/contagem          → {pendentes}
 * PUT /admin/organizadores/:uid   → status, permissões, empresa, instagram, motivo, aoVivo
 */
export const adminOrganizadoresRouter = Router();

adminOrganizadoresRouter.use(autenticar);
adminOrganizadoresRouter.use(rateLimitAutenticado);
adminOrganizadoresRouter.use(exigirAdmin);

type ItemOrganizador = {
  uid: string;
  nome: string;
  apelido: string;
  fotoUrl: string;
  tipoConta: string;
  moto: string;
  organizador: Organizador;
  /** `verificadoLocalizacaoAoVivo` — a 4ª caixa da tela. */
  aoVivo: boolean;
};

const paraItem = (u: Usuario): ItemOrganizador | null =>
  u.organizador ?
    {
      uid: u.uid,
      nome: u.nome,
      apelido: apelidoExibicao(u),
      fotoUrl: u.fotoUrl,
      tipoConta: u.tipoConta ?? "piloto",
      moto: u.moto,
      organizador: u.organizador,
      aoVivo: u.verificadoLocalizacaoAoVivo === true,
    } :
    null;

const maisRecente = (o: Organizador): number =>
  Date.parse(o.decididoEm ?? o.pedidoEm ?? "") || 0;

adminOrganizadoresRouter.get("/", async (req: Request, res: Response) => {
  try {
    const status = req.query.status ?? "pendente";
    if (!ehStatusOrganizador(status)) {
      res.status(400).json({erro: "status inválido"});
      return;
    }
    const lista = await usuarioRepository.listarOrganizadores(status);
    const itens = lista
      .map(paraItem)
      .filter((i): i is ItemOrganizador => i !== null)
      .sort((a, b) => maisRecente(b.organizador) - maisRecente(a.organizador));
    res.json({itens});
  } catch (error) {
    responderErro(res, error);
  }
});

adminOrganizadoresRouter.get("/contagem", async (_req: Request, res: Response) => {
  try {
    res.json({pendentes: await usuarioRepository.contarOrganizadores("pendente")});
  } catch (error) {
    responderErro(res, error);
  }
});

adminOrganizadoresRouter.put("/:uid", async (req: Request, res: Response) => {
  try {
    const adminUid = req.usuario?.uid as string;
    const alvo = param(req, "uid");
    const atual = await usuarioRepository.buscarPorId(alvo);
    if (!atual || !atual.organizador) {
      res.status(404).json({erro: "Organizador não encontrado"});
      return;
    }
    const v = validarDecisaoAdmin(req.body);
    if (!v.ok) {
      res.status(400).json({erro: v.erro});
      return;
    }
    const d = v.valor;
    const antes = atual.organizador;
    const mudouStatus = antes.status !== d.status;
    // eslint-disable-next-line @typescript-eslint/no-unused-vars
    const {pedePermissoes: _pedido, ...restoAntes} = antes;
    const proximo: Organizador = {
      ...restoAntes,
      status: d.status,
      empresa: d.empresa,
      instagram: d.instagram,
      permissoes: d.permissoes,
      motivo: d.motivo,
      decididoEm: mudouStatus ? new Date().toISOString() : antes.decididoEm,
      decididoPor: mudouStatus ? adminUid : antes.decididoPor,
      // Mexeu o admin, a permissão passa a ser manual (não sai com a liderança).
      origemLider: false,
    };
    await usuarioRepository.definirOrganizador(alvo, proximo);
    // Ao vivo só faz sentido aprovado; recusar desliga.
    const aoVivo = d.status === "aprovado" ? d.aoVivo : false;
    if (aoVivo !== null && aoVivo !== (atual.verificadoLocalizacaoAoVivo === true)) {
      await usuarioRepository.definirVerificadoLocalizacao(alvo, aoVivo, adminUid);
    }
    // Só o que passou a valer agora (AP4): aprovação nova ou permissão a mais.
    const liberadas = antes.status === "aprovado" ?
      proximo.permissoes.filter((p) => !antes.permissoes.includes(p)) :
      proximo.permissoes;
    // AP6 item 7: perdeu a permissão, o item que era dele volta a ficar sem dono.
    const perdidas = antes.status === "aprovado" ?
      antes.permissoes.filter((p) => !proximo.permissoes.includes(p)) :
      [];
    if (perdidas.length > 0) {
      await soltarItensDoUsuario(alvo, {
        locais: perdidas.includes("criarLocal"),
        servicos: perdidas.includes("criarServico"),
        eventos: perdidas.includes("criarEvento"),
      });
    }
    if (mudouStatus || liberadas.length > 0) {
      await avisarDecisaoOrganizador(alvo, proximo, adminUid, liberadas);
    }
    log.info("Organizador", "Decisão do admin", {
      adminUid,
      alvo,
      status: d.status,
      permissoes: d.permissoes,
      aoVivo,
    });
    const salvo = await usuarioRepository.buscarPorId(alvo);
    res.json(salvo ? paraItem(salvo) : null);
  } catch (error) {
    responderErro(res, error);
  }
});
