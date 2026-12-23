/**
 * Firebase Cloud Functions — Backend do Rolemoto
 *
 * Uma única function `api` com Express. Os recursos ficam em routers:
 * - /auth/resolver → POST (público, sem Bearer)
 * - /auth/recuperar-senha → POST (público, sem Bearer)
 * - /publico/roles/:id → GET (público, sem Bearer)
 * - /publico/eventos/:id → GET (público, sem Bearer)
 * - /publico/locais/:id → GET (público, sem Bearer)
 * - /meus-roles → GET
 * - /meus-roles/eventos → GET
 * - /meus-roles/locais → GET
 * - /roles   → GET, POST, PUT, DELETE
 * - /roles/:id/participacao → GET, POST, PATCH, DELETE
 * - /roles/:id/feedback → POST
 * - /roles/:id/feedbacks → GET
 * - /telemetria → GET, POST
 * - /telemetria/sessao → POST
 * - /telemetria/sessao/:id → GET, DELETE
 * - /telemetria/sessao/:id/ponto → POST (token de sessão Capgo)
 * - /telemetria/:id → GET, PATCH, DELETE
 * - /feedback/pendente → GET
 * - /aprovacoes → GET, PATCH
 * - /dispositivos → POST, DELETE
 * - /lembretes/enviar → POST (Cloud Tasks, OIDC)
 * - /perfil  → GET, POST, PUT, DELETE
 * - /perfil/historico → GET
 * - /perfil/historico/ocultar → POST
 * - /mochilinha/vinculos → GET, POST
 * - /mochilinha/vinculos/:id → PATCH, DELETE
 * - /mochilinha/vinculos/:id/relacao → POST, PATCH
 * - /usuarios/busca → GET
 * - /usuarios/:uid → GET
 * - /usuarios/:uid/historico → GET
 * - /usuarios/:uid/telemetria → GET
 * - /usuarios/:uid/seguir → POST, DELETE
 * - /usuarios/:uid/bloqueio → POST, DELETE
 * - /usuarios/:uid/seguindo → GET
 * - /usuarios/:uid/seguidores → GET
 * - /bloqueios → GET
 * - /denuncias → POST
 * - /eventos → GET, POST, PATCH, DELETE (DELETE só admin)
 * - /eventos/:id/inscricao → GET, POST, DELETE
 * - /eventos/:id/convites/situacao → POST
 * - /eventos/:id/convites → POST
 * - /eventos/:id/avaliacoes → GET, POST
 * - /eventos/:id/avaliacao → GET, PATCH
 * - /locais  → GET, POST, DELETE (DELETE só admin; só tipo local, SPEC 075)
 * - /locais/proximo → GET
 * - /locais/:id/avaliacoes → GET, POST
 * - /locais/:id/avaliacao → GET, PATCH
 * - /locais/:id/favorito → POST, DELETE
 * - /locais/:id/dono → PUT (admin)
 * - /locais/:id/ofertas → GET, POST
 * - /locais/:id/ofertas/:ofertaId → PUT, PATCH, DELETE
 * - /locais/:id/ofertas/:ofertaId/cupom → POST
 * - /locais/:id/balcao → GET
 * - /locais/:id/stories → GET, POST, DELETE
 * - /servicos → GET (?categoria&q&lat&lng), POST (admin)
 * - /servicos/sugestoes → POST
 * - /servicos/:id → GET, PUT (admin), DELETE (admin)
 * - /eventos/:id/stories → GET, POST, DELETE
 * - /stories/ao-vivo → GET
 * - /interno/stories/expirar → POST (Scheduler, sem Bearer)
 * - /interno/series-evento/gerar → POST (Scheduler, sem Bearer)
 * - /interno/negocios/resumo-semanal → POST (Scheduler, sem Bearer)
 * - /series-evento → GET, POST, PUT, pausar, retomar, encerrar, excecoes
 * - /interno/sugestoes-locais/buscar → POST (Scheduler, sem Bearer)
 * - /interno/sugestoes-eventos/buscar → POST (Scheduler, sem Bearer)
 * - /sugestoes-locais → GET (?tipo=local|servico), POST /buscar, POST /:id/aprovar|recusar
 * - /sugestoes-eventos → GET, POST /buscar, POST /:id/aprovar|recusar
 * - /feed/contagens → GET
 * - /mapas/carga → POST
 * - /conquistas → GET, POST
 * - /conquistas/admin → GET
 * - /conquistas/:id → PATCH
 * - /posts → POST
 * - /posts/:id → GET, DELETE
 * - /posts/:id/comentarios → GET, POST
 * - /posts/:id/comentarios/:comentarioId → DELETE
 * - /posts/:id/story → POST
 * - /admin/metricas → GET (admin)
 * - /usuarios/:uid/posts → GET
 * - /roles/:id/fixado → PATCH (só o criador)
 * - /roles/:id/encerrar → POST (só o líder; 409 fora do ao vivo)
 * - /roles/:id/ao-vivo → GET (criador ou aceito; status, flags comboio/sos)
 * - /roles/:id/sos → GET, POST (SPEC 073; 404 flag off, 403 não participante,
 *   409 fora do ao vivo, 429 retryEmSeg)
 * - /sos/:id → GET; /sos/:id/indo, /sos/:id/resolver → POST (SPEC 073)
 * - /interno/roles/:id/ao-vivo → POST (Cloud Tasks, OIDC — push role_ao_vivo)
 * - /interno/roles/:id/fim → POST (Cloud Tasks, OIDC — aoEncerrarRole)
 * - /roles/:id/comboio → GET (SPEC 072; flag config/comboio, criador ou aceito)
 * - /roles/:id/comboio/compartilhar → POST
 * - /roles/:id/comboio/posicao → POST (429 abaixo de 5 s)
 * - /interno/roles/:id/limpar-presenca → POST (Cloud Tasks, OIDC — fim + 15 min)
 * - /conquistas/minhas → GET
 * - /conversas → GET, POST
 * - /conversas/:id/mensagens → GET
 * - /conversas/:id/mensagens/:mensagemId/curtida → PUT, DELETE
 * - /afiliados → GET, POST (admin)
 * - /afiliados/:codigo → PATCH (admin)
 * - /afiliados/:codigo/contas → GET (admin)
 * - /publico/afiliados/:codigo/clique → POST (público, sem Bearer)
 * - /mapa → GET (SPEC 082)
 * - /mapa/item/:tipo/:id → GET (SPEC 082)
 * - /desbravado → GET (SPEC 082 E2, só o próprio usuário)
 * - /feed/amigos → GET
 * - /feed/amigos/novidades → GET
 * - /atividades/:id → GET
 * - /atividades/:id/curtida → POST, DELETE
 * - /atividades/:id/comentarios → GET, POST
 * - /atividades/:id/comentarios/:comentarioId → DELETE
 * - /notificacoes → GET
 * - /notificacoes/nao-lidas → GET
 * - /notificacoes/lidas → POST
 * - /notificacoes/:id/lida → POST
 * - /interno/feed/roles-realizados → POST (Scheduler, sem Bearer)
 * - /interno/feed/carga → POST (uma vez no deploy, sem Bearer)
 * - /motoclubes, /motoclubes/:slug/... → SPEC 078 (página, membros, convites)
 * - /motoclube/convites → GET, PATCH (meus convites de motoclube)
 * - /admin/motoclubes → GET, POST, PATCH, arquivar (admin)
 * - /marketplace/... → SPEC 084 (anúncios, salvos, chat); /admin/marketplace (fila)
 * - /publico/marketplace/:id → GET (público, sem Bearer)
 * - /interno/marketplace/{expirar,limpeza,importar-fipe,reprocessar-ia} → Scheduler
 *
 * Local:  http://127.0.0.1:5001/rolemoto-bc47f/us-central1/api
 * Prod:   https://us-central1-rolemoto-bc47f.cloudfunctions.net/api
 *
 * Acesso a dados passa por repositórios (interfaces), não pelo Firestore
 * direto nas rotas.
 */
import {setGlobalOptions} from "firebase-functions";
import {onRequest} from "firebase-functions/https";
import express, {Request, Response} from "express";
import {authRouter} from "./routes/auth";
import {rolesRouter} from "./routes/roles";
import {aprovacoesRouter} from "./routes/aprovacoes";
import {dispositivosRouter} from "./routes/dispositivos";
import {lembretesRouter} from "./routes/lembretes";
import {perfilRouter} from "./routes/perfil";
import {usuariosRouter} from "./routes/usuarios";
import {feedbackRouter} from "./routes/feedback";
import {rolesPublicoRouter} from "./routes/roles-publico";
import {eventosPublicoRouter} from "./routes/eventos-publico";
import {locaisPublicoRouter} from "./routes/locais-publico";
import {meusRolesRouter} from "./routes/meus-roles";
import {eventosRouter} from "./routes/eventos";
import {seriesEventoRouter} from "./routes/series-evento";
import {locaisRouter} from "./routes/locais";
import {servicosRouter} from "./routes/servicos";
import {feedRouter} from "./routes/feed";
import {fotosRouter} from "./routes/fotos";
import {albunsRouter, albunsPublicoRouter} from "./routes/albuns";
import {mapaRouter} from "./routes/mapa";
import {desbravadoRouter} from "./routes/desbravado";
import {rankingPublicoRouter} from "./routes/ranking-publico";
import {telemetriaRouter} from "./routes/telemetria";
import {storiesAoVivoRouter} from "./routes/stories-ao-vivo";
import {internoRouter} from "./routes/stories-expirar";
import {rolesAoVivoInternoRouter} from "./routes/roles-ao-vivo-interno";
import {comboioInternoRouter, comboioRouter} from "./routes/comboio";
import {sugestoesLocaisRouter} from "./routes/sugestoes-locais";
import {sugestoesEventosRouter} from "./routes/sugestoes-eventos";
import {mapasRouter} from "./routes/mapas";
import {geocodeRouter} from "./routes/geocode";
import {rotaViagemRouter} from "./routes/rota-viagem";
import {conquistasRouter} from "./routes/conquistas";
import {postsRouter} from "./routes/posts";
import {conversasRouter} from "./routes/conversas";
import {afiliadosRouter} from "./routes/afiliados";
import {afiliadosPublicoRouter} from "./routes/afiliados-publico";
import {atividadesRouter} from "./routes/atividades";
import {notificacoesRouter} from "./routes/notificacoes";
import {bloqueiosRouter, denunciasRouter} from "./routes/moderacao";
import {mochilinhaRouter} from "./routes/mochilinha";
import {adminUsuariosRouter} from "./routes/admin-usuarios";
import {adminOrganizadoresRouter} from "./routes/admin-organizadores";
import {adminPedidosDonoRouter} from "./routes/admin-pedidos-dono";
import {pedidosDonoRouter} from "./routes/pedidos-dono";
import {adminLiberacoesRouter} from "./routes/admin-liberacoes";
import {liberacoesRouter} from "./routes/liberacoes";
import {adminMetricasRouter} from "./routes/admin-metricas";
import {meuMotoclubeRouter, motoclubesRouter} from "./routes/motoclubes";
import {adminMotoclubesRouter} from "./routes/admin-motoclubes";
import {clubeChatRouter} from "./routes/clube-chat";
import {sosRolesRouter, sosRouter} from "./routes/sos";
import {corsDaApi} from "./lib/cors-origins";
import {
  adminMarketplaceRouter,
  marketplaceInternoRouter,
  marketplacePublicoRouter,
  marketplaceRouter,
} from "./routes/marketplace";
import {onDocumentWritten} from "firebase-functions/firestore";
import {onObjectDeleted, onObjectFinalized} from "firebase-functions/v2/storage";
import {aoApagarFoto, criarVersoes} from "./lib/versoes-foto";
import {processarModeracao} from "./lib/marketplace/servico";
import {
  relampagoFotoRouter,
  relampagoInternoRouter,
  relampagosRouter,
} from "./routes/relampagos";

setGlobalOptions({maxInstances: 10});

const app = express();
// SPEC 095 PF7: antes de tudo, para a checagem do navegador nem passar pelas rotas.
app.use(corsDaApi());
// SPEC 083: a foto do relâmpago é binária; precisa vir antes do parser JSON global.
app.use("/relampagos/:id/foto", relampagoFotoRouter);
app.use(express.json());

app.get("/", (_req: Request, res: Response) => {
  res.json({
    status: "ok",
    mensagem: "API do Rolemoto",
    rotas: [
      "/auth/resolver",
      "/auth/recuperar-senha",
      "/publico/roles/:id",
      "/publico/eventos/:id",
      "/publico/locais/:id",
      "/meus-roles",
      "/meus-roles/eventos",
      "/meus-roles/locais",
      "/meus-roles/cupons/abertos",
      "/meus-roles/cupons/disponiveis",
      "/roles",
      "/roles/:id/modelo",
      "/roles/:id/participantes",
      "/roles/:id/feedback",
      "/roles/:id/feedbacks",
      "/telemetria",
      "/telemetria/sessao",
      "/telemetria/sessao/:id",
      "/telemetria/sessao/:id/ponto",
      "/telemetria/:id",
      "/feedback/pendente",
      "/aprovacoes",
      "/dispositivos",
      "/lembretes/enviar",
      "/perfil",
      "/perfil/historico",
      "/perfil/historico/ocultar",
      "/mochilinha/vinculos",
      "/mochilinha/vinculos/:id",
      "/mochilinha/vinculos/:id/relacao",
      "/usuarios/:uid",
      "/usuarios/:uid/historico",
      "/usuarios/:uid/telemetria",
      "/eventos",
      "/eventos/:id",
      "/eventos/:id/participantes",
      "/eventos/:id/inscricao",
      "/eventos/:id/convites/situacao",
      "/eventos/:id/convites",
      "/eventos/:id/avaliacoes",
      "/eventos/:id/avaliacao",
      "/locais",
      "/locais/proximo",
      "/locais/:id",
      "/locais/:id/avaliacoes",
      "/locais/:id/avaliacao",
      "/locais/:id/favorito",
      "/locais/:id/dono",
      "/locais/:id/ofertas",
      "/locais/:id/ofertas/:ofertaId",
      "/locais/:id/ofertas/:ofertaId/cupom",
      "/locais/:id/balcao",
      "/locais/:id/stories",
      "/servicos",
      "/servicos/sugestoes",
      "/servicos/:id",
      "/eventos/:id/stories",
      "/stories/ao-vivo",
      "/interno/stories/expirar",
      "/interno/series-evento/gerar",
      "/interno/negocios/resumo-semanal",
      "/series-evento",
      "/interno/sugestoes-locais/buscar",
      "/interno/sugestoes-eventos/buscar",
      "/sugestoes-locais",
      "/sugestoes-eventos",
      "/feed/contagens",
      "/mapa",
      "/relampagos",
      "/mapa/item/:tipo/:id",
      "/desbravado",
      "/mapas/carga",
      "/conquistas",
      "/conquistas/admin",
      "/conquistas/:id",
      "/posts",
      "/posts/:id",
      "/posts/:id/comentarios",
      "/posts/:id/story",
      "/usuarios/:uid/posts",
      "/roles/:id/fixado",
      "/roles/:id/encerrar",
      "/roles/:id/ao-vivo",
      "/roles/:id/sos",
      "/sos/:id",
      "/sos/:id/indo",
      "/sos/:id/resolver",
      "/interno/roles/:id/ao-vivo",
      "/interno/roles/:id/fim",
      "/roles/:id/comboio",
      "/roles/:id/comboio/compartilhar",
      "/roles/:id/comboio/posicao",
      "/interno/roles/:id/limpar-presenca",
      "/conquistas/minhas",
      "/conversas",
      "/conversas/:id/mensagens",
      "/conversas/:id/mensagens/:mensagemId/curtida",
      "/afiliados",
      "/afiliados/:codigo",
      "/afiliados/:codigo/contas",
      "/publico/afiliados/:codigo/clique",
      "/bloqueios",
      "/denuncias",
      "/feed/amigos",
      "/feed/amigos/novidades",
      "/atividades/:id",
      "/atividades/:id/curtida",
      "/atividades/:id/comentarios",
      "/atividades/:id/comentarios/:comentarioId",
      "/notificacoes",
      "/notificacoes/nao-lidas",
      "/notificacoes/lidas",
      "/notificacoes/:id/lida",
      "/interno/feed/roles-realizados",
      "/interno/feed/carga",
      "/motoclubes",
      "/motoclubes/:slug",
      "/motoclube/convites",
      "/clubes/:clubeId/chat",
      "/admin/motoclubes",
      "/marketplace",
      "/admin/marketplace",
      "/publico/marketplace/:id",
    ],
  });
});

app.use("/auth", authRouter);
app.use("/publico/roles", rolesPublicoRouter);
app.use("/publico/eventos", eventosPublicoRouter);
app.use("/publico/locais", locaisPublicoRouter);
app.use("/publico/albuns", albunsPublicoRouter);
app.use("/meus-roles", meusRolesRouter);
// SPEC 073 — antes do rolesRouter; autentica só nas rotas de SOS.
app.use("/roles", sosRolesRouter);
app.use("/roles", comboioRouter);
app.use("/roles", rotaViagemRouter);
app.use("/roles", rolesRouter);
app.use("/sos", sosRouter);
app.use("/aprovacoes", aprovacoesRouter);
app.use("/dispositivos", dispositivosRouter);
app.use("/lembretes", lembretesRouter);
app.use("/perfil", perfilRouter);
app.use("/usuarios", usuariosRouter);
app.use("/feedback", feedbackRouter);
app.use("/eventos", eventosRouter);
app.use("/series-evento", seriesEventoRouter);
app.use("/locais", locaisRouter);
app.use("/servicos", servicosRouter);
app.use("/feed", feedRouter);
app.use("/fotos", fotosRouter);
app.use("/albuns", albunsRouter);
app.use("/mapa", mapaRouter);
app.use("/desbravado", desbravadoRouter);
app.use("/ranking-publico", rankingPublicoRouter);
app.use("/telemetria", telemetriaRouter);
app.use("/stories", storiesAoVivoRouter);
app.use("/sugestoes-locais", sugestoesLocaisRouter);
app.use("/sugestoes-eventos", sugestoesEventosRouter);
app.use("/interno/roles", rolesAoVivoInternoRouter);
app.use("/interno/roles", comboioInternoRouter);
app.use("/interno", internoRouter);
app.use("/mapas", mapasRouter);
app.use("/geocode", geocodeRouter);
app.use("/conquistas", conquistasRouter);
app.use("/posts", postsRouter);
app.use("/conversas", conversasRouter);
app.use("/afiliados", afiliadosRouter);
app.use("/publico/afiliados", afiliadosPublicoRouter);
app.use("/atividades", atividadesRouter);
app.use("/notificacoes", notificacoesRouter);
app.use("/bloqueios", bloqueiosRouter);
app.use("/denuncias", denunciasRouter);
app.use("/relampagos", relampagosRouter);
app.use("/interno/relampagos", relampagoInternoRouter);
app.use("/mochilinha", mochilinhaRouter);
app.use("/admin/usuarios", adminUsuariosRouter);
app.use("/admin/organizadores", adminOrganizadoresRouter);
app.use("/admin/pedidos-dono", adminPedidosDonoRouter);
app.use("/pedidos-dono", pedidosDonoRouter);
app.use("/admin/liberacoes", adminLiberacoesRouter);
app.use("/liberacoes", liberacoesRouter);
app.use("/admin/metricas", adminMetricasRouter);
app.use("/motoclubes", motoclubesRouter);
app.use("/motoclube", meuMotoclubeRouter);
// SPEC 086 — mesmo router, no caminho da spec; chat do clube.
app.use("/meu-motoclube", meuMotoclubeRouter);
app.use("/clubes/:clubeId/chat", clubeChatRouter);
app.use("/admin/motoclubes", adminMotoclubesRouter);
// SPEC 084 — Marketplace.
app.use("/marketplace", marketplaceRouter);
app.use("/admin/marketplace", adminMarketplaceRouter);
app.use("/publico/marketplace", marketplacePublicoRouter);
app.use("/interno/marketplace", marketplaceInternoRouter);

export const api = onRequest({
  // O CORS é do Express (`corsDaApi`): o do Firebase não deixa definir a validade da checagem.
  cors: false,
  timeoutSeconds: 300,
  // 256 MiB estourava na busca de sugestões de eventos (imagens do Instagram).
  memory: "512MiB",
  // Evita cold start no 1º acesso (instância sempre aquecida; custo ocioso ~US$5–6/mês).
  minInstances: 1,
}, app);

/**
 * SPEC 084 §4 — moderação por IA. Roda a cada pedido novo de análise
 * (`moderacao.pendenteIa` com `solicitacaoId` diferente do anterior).
 * A chave vem de `OPENAI_API_KEY` em `functions/.env` (como as outras chaves do projeto).
 * Só chama a IA com `config/marketplace.moderacaoIa = true`; sem isso, tudo vai ao admin.
 */
export const marketplaceModerar = onDocumentWritten({
  document: "marketplaceanuncios/{id}",
  timeoutSeconds: 120,
  memory: "256MiB",
}, async (evento) => {
  const depois = evento.data?.after.data() as
    {moderacao?: {pendenteIa?: boolean; solicitacaoId?: string}} | undefined;
  const antes = evento.data?.before.data() as
    {moderacao?: {solicitacaoId?: string}} | undefined;
  const pedido = depois?.moderacao;
  if (!pedido?.pendenteIa || !pedido.solicitacaoId) return;
  if (antes?.moderacao?.solicitacaoId === pedido.solicitacaoId) return;
  await processarModeracao(evento.params.id, pedido.solicitacaoId);
});

/** O gatilho tem de ficar na região do bucket das fotos (a API segue em us-central1). */
const REGIAO_FOTOS = "us-east1";

/** SPEC 095 PF4 — toda foto nova ganha as versões de 320 e 960 px. */
export const criarVersoesFoto = onObjectFinalized(
  {region: REGIAO_FOTOS, memory: "1GiB", timeoutSeconds: 120, concurrency: 1},
  async (evento) => {
    await criarVersoes(evento.data.bucket, evento.data.name);
  },
);

/** Foto apagada (por qualquer caminho: post, story, anúncio, conta) leva as versões junto. */
export const apagarVersoesFoto = onObjectDeleted({region: REGIAO_FOTOS}, async (evento) => {
  await aoApagarFoto(evento.data.bucket, evento.data.name);
});
