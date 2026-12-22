/** SPEC 085 — regras do botão flutuante do Mapa (funções puras, testadas). */

const PREFIXOS_SEM_BOTAO = [
  "/mapa",
  "/criar-role",
  "/criar-evento",
  "/criar-local",
  "/criar-servico",
  "/gravar-role",
  "/telemetria",
  "/stories",
] as const;

const ehOuComeca = (pathname: string, prefixo: string): boolean =>
  pathname === prefixo || pathname.startsWith(`${prefixo}/`);

/** Conversa aberta: `/mensagens/[id]` e `/marketplace/mensagens/[id]` (a lista não conta). */
const ehConversaAberta = (pathname: string): boolean =>
  /^\/(marketplace\/)?mensagens\/[^/]+/.test(pathname);

/** Formulário de oferta (`/locais/[id]/ofertas/nova` e `/ofertas/[ofertaId]`): o botão cobriria "Publicar". */
const ehFormularioOferta = (pathname: string): boolean => /\/ofertas\/[^/]+$/.test(pathname);

const ehEdicao = (pathname: string): boolean => /\/editar(\/|$)/.test(pathname);

/** Central do rolê e comboio: já têm mapa próprio e o botão cobria "Finalizar rolê". */
const ehRoleAoVivo = (pathname: string): boolean => /^\/roles\/[^/]+\/ao-vivo(\/|$)/.test(pathname);

export const mostrarBotaoMapa = (pathname: string | null, stories: boolean): boolean => {
  if (!pathname || stories) return false;
  if (PREFIXOS_SEM_BOTAO.some((p) => ehOuComeca(pathname, p))) return false;
  if (ehConversaAberta(pathname) || ehEdicao(pathname) || ehFormularioOferta(pathname)) return false;
  // Convidar: a barra fixa "Convidar" ocupa o mesmo canto.
  if (ehRoleAoVivo(pathname) || pathname.endsWith("/convidar")) return false;
  return true;
};

export type ContextoExplorar = { aba: string; raioKm: number | null };

export const destinoBotaoMapa = (
  pathname: string | null,
  contexto: ContextoExplorar | null,
): string => {
  if (pathname !== "/explorar" || !contexto) return "/mapa";
  // O Mapa sempre abre com todos os tipos (SPEC 092 AM8) e ignora `tipos`: só o raio vai.
  if (!contexto.raioKm) return "/mapa";
  return `/mapa?${new URLSearchParams({ raio: String(contexto.raioKm) }).toString()}`;
};

const CHAVE_FECHADO = "rolemoto:botaoMapaFechado";
const CHAVE_CONTEXTO = "rolemoto:botaoMapaContexto";
export const EVENTO_CONTEXTO = "rolemoto:botao-mapa-contexto";

export const lerFechado = (): boolean => {
  try {
    return sessionStorage.getItem(CHAVE_FECHADO) === "1";
  } catch {
    return false;
  }
};

export const gravarFechado = (): void => {
  try {
    sessionStorage.setItem(CHAVE_FECHADO, "1");
  } catch {
    /* ignore */
  }
};

export const lerContextoExplorar = (): ContextoExplorar | null => {
  try {
    const bruto = sessionStorage.getItem(CHAVE_CONTEXTO);
    if (!bruto) return null;
    const v = JSON.parse(bruto) as Partial<ContextoExplorar>;
    if (typeof v.aba !== "string") return null;
    return { aba: v.aba, raioKm: typeof v.raioKm === "number" ? v.raioKm : null };
  } catch {
    return null;
  }
};

/** O Explorar publica a aba e o raio atuais; o botão do Mapa usa na hora de abrir. */
export const publicarContextoExplorar = (contexto: ContextoExplorar): void => {
  try {
    sessionStorage.setItem(CHAVE_CONTEXTO, JSON.stringify(contexto));
  } catch {
    /* ignore */
  }
  window.dispatchEvent(new Event(EVENTO_CONTEXTO));
};
