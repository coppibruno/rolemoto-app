/**
 * SPEC 084 — orquestração do Marketplace: moderação, estados, DTOs e tarefas agendadas.
 */
import {randomUUID} from "crypto";
import {marketplaceRepository, usuarioRepository} from "../../repositories";
import {apelidoExibicao} from "../apelido";
import {erroDe, log} from "../log";
import {
  notificarAdminsAnuncio,
  notificarAnuncioAprovado,
  notificarAnuncioExpirando,
  notificarAnuncioRecusado,
} from "../notificacoes";
import {carregarConfigMarketplace} from "./config";
import {moderarComIa} from "./moderacao-ia";
import {
  DIA_MS,
  DIAS_APAGAR,
  DIAS_AVISO_EXPIRACAO,
  normalizar,
  visivelPeloLink,
} from "./regras";
import {MARCAS_TOPO} from "./categorias";
import type {
  Anuncio,
  ConversaMarketplace,
  EstadoAnuncio,
  MarcaMoto,
  ModeloMoto,
  MotivoFila,
} from "../../types/marketplace";
import type {Usuario} from "../../types/usuario";

const ROTULO_FILA: Record<MotivoFila, string> = {
  ia_recusou: "IA recusou",
  ia_falhou: "IA falhou",
  denuncia: "denúncia",
  edicao_recusada: "edição recusada",
};

// ---------- DTOs ----------

export type VendedorResumo = {
  uid: string;
  nome: string;
  apelido: string;
  fotoUrl: string;
  cidade: string;
  desde: string;
  motoclube: {nome: string; slug: string} | null;
  anunciosAtivos: number;
};

export type AnuncioCliente = Omit<Anuncio, "palavras" | "geohash" | "moderacao"> & {
  moderacao?: Anuncio["moderacao"];
  distanciaKm?: number | null;
};

/** O vendedor e os admins veem a moderação; os outros, não. */
export const paraCliente = (
  a: Anuncio,
  verModeracao: boolean,
  distanciaKm?: number | null,
): AnuncioCliente => {
  // eslint-disable-next-line @typescript-eslint/no-unused-vars
  const {palavras, geohash, moderacao, ...resto} = a;
  return {
    ...resto,
    // O vendedor nunca sabe da recusa da IA (Q11): só vê "Em análise".
    ...(verModeracao ? {moderacao} : {}),
    ...(distanciaKm !== undefined ? {distanciaKm} : {}),
  };
};

/** O vendedor não vê o veredito da IA nem a fila; só o admin. */
export const paraVendedor = (a: Anuncio): AnuncioCliente => {
  const dto = paraCliente(a, false);
  return dto;
};

export const resumoVendedor = async (uid: string): Promise<VendedorResumo | null> => {
  const [u, ativos] = await Promise.all([
    usuarioRepository.buscarPorId(uid),
    marketplaceRepository.contarVitrineDoVendedor(uid),
  ]);
  if (!u) return null;
  return {
    uid: u.uid,
    nome: u.nome,
    apelido: u.apelido,
    fotoUrl: u.fotoUrl,
    cidade: u.cidade,
    desde: u.createdAt,
    motoclube: u.motoclube ? {nome: u.motoclube.nome, slug: u.motoclube.slug} : null,
    anunciosAtivos: ativos,
  };
};

export const resumoConversa = (a: Anuncio): ConversaMarketplace["anuncioResumo"] => ({
  titulo: a.titulo,
  preco: a.preco,
  capaUrl: a.fotos[0]?.url ?? "",
  estado: a.estado,
});

// ---------- Moderação ----------

/** Pede (nova) análise da IA. O trigger `marketplaceModerar` faz o resto. */
export const camposSolicitarAnalise = (
  contexto: "criacao" | "edicao",
  agoraIso: string,
): Record<string, unknown> => ({
  "moderacao.pendenteIa": true,
  "moderacao.contexto": contexto,
  "moderacao.solicitacaoId": randomUUID(),
  "moderacao.solicitadaEm": agoraIso,
});

const avisarAdmins = async (titulo: string, motivo: MotivoFila): Promise<void> => {
  try {
    const admins = await usuarioRepository.listarAdmins();
    await notificarAdminsAnuncio(admins, titulo, ROTULO_FILA[motivo]);
  } catch (error) {
    log.warn("Marketplace", "Falha ao avisar admins", erroDe(error));
  }
};

const publicar = (agora: number, dias: number): Record<string, unknown> => ({
  estado: "ativo",
  publicadoEm: new Date(agora).toISOString(),
  expiraEm: new Date(agora + dias * DIA_MS).toISOString(),
  motivoRecusa: undefined,
  apagarEm: undefined,
  avisoExpiracaoEm: undefined,
});

/**
 * Roda a IA para o pedido de análise pendente. Idempotente por `solicitacaoId`.
 * Chamado pelo trigger e pela reprocessamento. Não lança.
 */
export const processarModeracao = async (
  anuncioId: string,
  solicitacaoId: string,
): Promise<void> => {
  const ctx = {anuncioId, solicitacaoId};
  try {
    const anuncio = await marketplaceRepository.buscarAnuncio(anuncioId);
    if (
      !anuncio || !anuncio.moderacao.pendenteIa ||
      anuncio.moderacao.solicitacaoId !== solicitacaoId
    ) {
      return;
    }
    const config = await carregarConfigMarketplace();
    const resultado = await moderarComIa(anuncio, anuncio.fotos.map((f) => f.url), config.modeloIa);

    // O anúncio pode ter mudado durante a chamada.
    const atual = await marketplaceRepository.buscarAnuncio(anuncioId);
    if (!atual || atual.moderacao.solicitacaoId !== solicitacaoId) return;

    const agora = Date.now();
    const agoraIso = new Date(agora).toISOString();
    const edicao = atual.moderacao.contexto === "edicao";
    const base: Record<string, unknown> = {
      "moderacao.pendenteIa": false,
      "moderacao.origem": "ia",
      "moderacao.modelo": resultado.modelo,
      "moderacao.avaliadoEm": agoraIso,
      "atualizadoEm": agoraIso,
    };

    if (!resultado.ok) {
      log.warn("Marketplace", "IA falhou; anúncio vai para a fila", {...ctx, erro: resultado.erro});
      await marketplaceRepository.atualizarAnuncio(anuncioId, {
        ...base,
        "moderacao.veredito": "falhou",
        "moderacao.motivo": resultado.erro,
        "moderacao.pendenteAdmin": true,
        "moderacao.motivoFila": "ia_falhou",
      });
      await avisarAdmins(atual.titulo, "ia_falhou");
      return;
    }

    const {veredito, motivo, categoriaSugerida} = resultado.resultado;
    const sugestao = categoriaSugerida && categoriaSugerida !== atual.categoria ?
      categoriaSugerida :
      undefined;
    const campos: Record<string, unknown> = {
      ...base,
      "moderacao.veredito": veredito,
      "moderacao.motivo": motivo,
      "moderacao.categoriaSugerida": sugestao,
    };

    if (veredito === "aprovado") {
      // Edição aprovada: nada muda. Criação aprovada: vai ao ar.
      if (!edicao && atual.estado === "em_analise") {
        Object.assign(campos, publicar(agora, config.diasExpiracao));
        // Mantém na fila se houver denúncia aberta; senão sai.
        if (atual.moderacao.motivoFila !== "denuncia") {
          campos["moderacao.pendenteAdmin"] = false;
          campos["moderacao.motivoFila"] = undefined;
        }
        await marketplaceRepository.atualizarAnuncio(anuncioId, campos);
        await notificarAnuncioAprovado(atual.vendedorId, anuncioId, atual.titulo);
      } else {
        await marketplaceRepository.atualizarAnuncio(anuncioId, campos);
      }
      log.info("Marketplace", "IA aprovou", {...ctx, edicao});
      return;
    }

    const motivoFila: MotivoFila = edicao ? "edicao_recusada" : "ia_recusou";
    await marketplaceRepository.atualizarAnuncio(anuncioId, {
      ...campos,
      "moderacao.pendenteAdmin": true,
      "moderacao.motivoFila": motivoFila,
    });
    log.info("Marketplace", "IA recusou; anúncio vai para a fila", {...ctx, motivoFila});
    await avisarAdmins(atual.titulo, motivoFila);
  } catch (error) {
    log.error("Marketplace", "Falha ao processar moderação", {...ctx, ...erroDe(error)});
  }
};

export type DecisaoAdmin = "aprovar" | "recusar" | "manter" | "tirar_do_ar";

export const decidirComoAdmin = async (
  anuncio: Anuncio,
  adminId: string,
  decisao: DecisaoAdmin,
  motivo: string,
  categoria: string | undefined,
): Promise<Anuncio | null> => {
  const config = await carregarConfigMarketplace();
  const agora = Date.now();
  const agoraIso = new Date(agora).toISOString();
  const campos: Record<string, unknown> = {
    "moderacao.origem": "admin",
    "moderacao.adminId": adminId,
    "moderacao.avaliadoEm": agoraIso,
    "moderacao.pendenteAdmin": false,
    "moderacao.pendenteIa": false,
    "moderacao.motivoFila": undefined,
    "moderacao.denuncias": 0,
    "atualizadoEm": agoraIso,
  };
  if (categoria && categoria !== anuncio.categoria) {
    campos.categoria = categoria;
    campos["moderacao.categoriaSugerida"] = undefined;
  }

  if (decisao === "aprovar" || decisao === "manter") {
    campos["moderacao.veredito"] = "aprovado";
    if (anuncio.estado === "em_analise") {
      Object.assign(campos, publicar(agora, config.diasExpiracao));
    }
    await marketplaceRepository.atualizarAnuncio(anuncio.id, campos);
    if (anuncio.estado === "em_analise") {
      await notificarAnuncioAprovado(anuncio.vendedorId, anuncio.id, anuncio.titulo);
    }
  } else {
    campos["moderacao.veredito"] = "recusado";
    campos["moderacao.motivo"] = motivo;
    campos.estado = "recusado";
    campos.motivoRecusa = motivo;
    campos.apagarEm = new Date(agora + DIAS_APAGAR * DIA_MS).toISOString();
    await marketplaceRepository.atualizarAnuncio(anuncio.id, campos);
    const atualizado = await marketplaceRepository.buscarAnuncio(anuncio.id);
    if (atualizado) await sincronizarConversas(atualizado, "");
    await notificarAnuncioRecusado(anuncio.vendedorId, anuncio.id, motivo);
  }
  return marketplaceRepository.buscarAnuncio(anuncio.id);
};

/** Denúncia de anúncio: entra na fila sem ocultar (Q20). */
export const registrarDenunciaAnuncio = async (anuncioId: string): Promise<void> => {
  const anuncio = await marketplaceRepository.buscarAnuncio(anuncioId);
  if (!anuncio) return;
  const jaNaFila = anuncio.moderacao.pendenteAdmin;
  await marketplaceRepository.atualizarAnuncio(anuncioId, {
    "moderacao.pendenteAdmin": true,
    "moderacao.motivoFila": jaNaFila && anuncio.moderacao.motivoFila ?
      anuncio.moderacao.motivoFila :
      "denuncia",
    "moderacao.denuncias": (anuncio.moderacao.denuncias ?? 0) + 1,
  });
  if (!jaNaFila) await avisarAdmins(anuncio.titulo, "denuncia");
};

// ---------- Estados ----------

const TEXTO_SISTEMA: Partial<Record<EstadoAnuncio, string>> = {
  vendido: "Anúncio marcado como vendido",
  reservado: "Anúncio marcado como reservado",
  pausado: "Anúncio pausado pelo vendedor",
  ativo: "Anúncio disponível de novo",
  expirado: "Anúncio expirou",
};

/** Atualiza `anuncioResumo` e grava a mensagem de sistema nas conversas. Não lança. */
export const sincronizarConversas = async (
  a: Anuncio,
  texto: string | undefined,
): Promise<void> => {
  try {
    await marketplaceRepository.avisarConversasDoAnuncio(
      a.id,
      texto ?? TEXTO_SISTEMA[a.estado] ?? "",
      new Date().toISOString(),
      resumoConversa(a),
    );
  } catch (error) {
    log.warn("Marketplace", "Falha ao sincronizar conversas", {anuncioId: a.id, ...erroDe(error)});
  }
};

export const camposDeEstado = (
  para: EstadoAnuncio,
  agora: number,
  vendidoPara?: string,
): Record<string, unknown> => {
  const agoraIso = new Date(agora).toISOString();
  const campos: Record<string, unknown> = {estado: para, atualizadoEm: agoraIso};
  if (para === "vendido") {
    campos.vendidoEm = agoraIso;
    campos.vendidoPara = vendidoPara;
    campos.apagarEm = new Date(agora + DIAS_APAGAR * DIA_MS).toISOString();
  } else {
    campos.vendidoEm = undefined;
    campos.vendidoPara = undefined;
    campos.apagarEm = undefined;
  }
  return campos;
};

// ---------- Tarefas agendadas ----------

export const expirarAnuncios = async (
  agora = Date.now(),
): Promise<{expirados: number; avisados: number}> => {
  const agoraIso = new Date(agora).toISOString();
  let expirados = 0;
  for (const estado of ["ativo", "reservado"] as EstadoAnuncio[]) {
    for (const a of await marketplaceRepository.listarExpirandoAte(estado, agoraIso)) {
      await marketplaceRepository.atualizarAnuncio(a.id, {
        estado: "expirado",
        atualizadoEm: agoraIso,
        apagarEm: new Date(agora + DIAS_APAGAR * DIA_MS).toISOString(),
      });
      await sincronizarConversas({...a, estado: "expirado"}, undefined);
      expirados++;
    }
  }
  let avisados = 0;
  const limiteAviso = new Date(agora + DIAS_AVISO_EXPIRACAO * DIA_MS).toISOString();
  for (const estado of ["ativo", "reservado"] as EstadoAnuncio[]) {
    for (const a of await marketplaceRepository.listarExpirandoAte(estado, limiteAviso)) {
      if (a.avisoExpiracaoEm) continue;
      await marketplaceRepository.atualizarAnuncio(a.id, {avisoExpiracaoEm: agoraIso});
      await notificarAnuncioExpirando(a.vendedorId, a.id, a.titulo);
      avisados++;
    }
  }
  return {expirados, avisados};
};

export const limparMarketplace = async (agora = Date.now()) => {
  const agoraIso = new Date(agora).toISOString();
  let anuncios = 0;
  for (const a of await marketplaceRepository.listarParaApagar(agoraIso)) {
    if (!["vendido", "expirado", "recusado"].includes(a.estado)) continue;
    await marketplaceRepository.apagarAnuncio(a);
    await sincronizarConversas({...a, estado: "removido" as EstadoAnuncio}, "Anúncio removido");
    anuncios++;
  }
  const conversas = await marketplaceRepository.limparConversasAbandonadas(
    new Date(agora - 365 * DIA_MS).toISOString(),
  );
  return {anuncios, ...conversas};
};

/** Pedidos de análise sem resposta há mais de 10 min (trigger perdido). */
export const reprocessarModeracao = async (agora = Date.now()): Promise<number> => {
  const antes = new Date(agora - 10 * 60 * 1000).toISOString();
  const pendentes = await marketplaceRepository.listarAnalisePendente(antes);
  for (const a of pendentes) {
    if (a.moderacao.solicitacaoId) await processarModeracao(a.id, a.moderacao.solicitacaoId);
  }
  return pendentes.length;
};

// ---------- Catálogo FIPE (Parallelum v2) ----------

const FIPE = "https://fipe.parallelum.com.br/api/v2/motorcycles";

type ItemFipe = {code: string; name: string};

const buscarFipe = async (caminho: string): Promise<ItemFipe[]> => {
  const token = (process.env.FIPE_TOKEN ?? "").trim();
  const resposta = await fetch(`${FIPE}${caminho}`, {
    headers: token ? {"X-Subscription-Token": token} : {},
    signal: AbortSignal.timeout(20_000),
  });
  if (!resposta.ok) throw new Error(`FIPE ${resposta.status} em ${caminho}`);
  const corpo = await resposta.json() as unknown;
  return Array.isArray(corpo) ?
    corpo.filter((i): i is ItemFipe =>
      Boolean(i && typeof i.code === "string" && typeof i.name === "string")) :
    [];
};

/** Ordem do seletor: marcas do topo primeiro, o resto alfabético. */
export const ordemDaMarca = (nome: string): number => {
  const i = MARCAS_TOPO.findIndex((m) => normalizar(m) === normalizar(nome));
  return i >= 0 ? i : 1000;
};

/** Normaliza nomes da FIPE ("HONDA" → "Honda"; mantém siglas curtas). */
export const nomeMarca = (nome: string): string => {
  const topo = MARCAS_TOPO.find((m) => normalizar(m) === normalizar(nome));
  if (topo) return topo;
  return nome.toLowerCase()
    .replace(/(^|[\s-])(\p{L})/gu, (_, sep, l) => `${sep}${l.toUpperCase()}`);
};

/** Upsert idempotente de marcas e modelos (sem preço, Q22). */
export const importarFipe = async (): Promise<{marcas: number; modelos: number}> => {
  const marcasFipe = await buscarFipe("/brands");
  const marcas: MarcaMoto[] = marcasFipe.map((m) => ({
    id: `fipe-${m.code}`,
    fipeCodigo: m.code,
    nome: nomeMarca(m.name),
    ordem: ordemDaMarca(m.name),
    ativa: true,
  }));
  await marketplaceRepository.gravarMarcas(marcas);
  let total = 0;
  for (const marca of marcas) {
    try {
      const modelosFipe = await buscarFipe(`/brands/${marca.fipeCodigo}/models`);
      const modelos: ModeloMoto[] = modelosFipe.map((m) => ({
        id: `fipe-${marca.fipeCodigo}-${m.code}`,
        marcaId: marca.id,
        fipeCodigo: m.code,
        nome: m.name,
        nomeNormalizado: normalizar(m.name),
      }));
      await marketplaceRepository.gravarModelos(modelos);
      total += modelos.length;
    } catch (error) {
      log.warn("Marketplace", "Falha ao importar modelos da marca", {
        marca: marca.nome,
        ...erroDe(error),
      });
    }
    // Plano gratuito: 500 chamadas/dia sem token; espaça as chamadas.
    await new Promise((r) => setTimeout(r, 250));
  }
  return {marcas: marcas.length, modelos: total};
};

export const ordenarMarcas = (marcas: MarcaMoto[]): MarcaMoto[] =>
  [...marcas].sort((a, b) => a.ordem - b.ordem || a.nome.localeCompare(b.nome, "pt-BR"));

export const podeVerAnuncio = (a: Anuncio, uid: string, admin: boolean, agora: number): boolean =>
  admin || a.vendedorId === uid || visivelPeloLink(a, agora);

export const nomeExibicao = (u: Pick<Usuario, "apelido" | "nome"> | null | undefined): string =>
  apelidoExibicao(u);
