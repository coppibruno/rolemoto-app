import {haversineKm} from "./geo";
import {roleVisivelPara, type ClubesDoLeitor} from "./motoclube";
import {
  diaDaSaida,
  primeiroPontoVisivel,
  saidaReservada,
} from "./sigilo-saida";
import {
  diaSemanaDoYmd,
  escolherUmaPorSerie,
  rotuloDiaSemana,
  ymdSaoPaulo,
} from "./serie-evento";
import {statusRole, type ConfigRoleAoVivo} from "./status-role";
import {tipoDoDocumento} from "./tipo-local";
import type {Evento} from "../types/evento";
import type {RelampagoMapa} from "../types/relampago";
import type {Local} from "../types/local";
import type {Role} from "../types/role";

/**
 * SPEC 082 — Mapa. Lib pura: transforma o que o feed já lê em pinos leves.
 * Os sigilos de hoje valem aqui: rolê `soMembros`, rolê fechado e evento
 * restrito. Nunca existe pino "privado" vazio: sem ponto liberado, sem pino.
 */

export const RAIOS_MAPA_KM = [25, 50, 100, 250, 500] as const;
export type RaioMapaKm = (typeof RAIOS_MAPA_KM)[number];
export const RAIO_PADRAO_MAPA_KM: RaioMapaKm = 100;

/** `rotabiker` = locais marcados como Rota Biker; o filtro "Locais" também os mostra. */
export const TIPOS_MAPA = ["role", "evento", "local", "rotabiker", "servico"] as const;
export type TipoMapa = (typeof TIPOS_MAPA)[number];

/** Rolê e evento entram quando começam em até N dias (padrão 10; a pessoa pode ampliar). */
export const JANELA_MAPA_DIAS = 10;
export const JANELAS_MAPA_DIAS = [10, 20, 30, 60] as const;
export type JanelaMapaDias = (typeof JANELAS_MAPA_DIAS)[number];
export const LIMITE_PINOS_MAPA = 1500;
/** Evento sem encerramento dura isto no mapa (fica "ao vivo" por esse tempo). */
export const DURACAO_PADRAO_EVENTO_MS = 4 * 60 * 60 * 1000;

const DIA_MS = 24 * 60 * 60 * 1000;

type Coord = {lat: number; lng: number};

export type PinoMapa = {
  id: string;
  tipo: TipoMapa;
  lat: number;
  lng: number;
  titulo: string;
  categoria?: string;
  inicio?: string;
  aoVivo?: boolean;
  serieDia?: string;
  destino?: Coord;
  saidaOculta?: boolean;
};

export type RespostaMapa = {
  pinos: PinoMapa[];
  geradoEm: string;
  truncado?: boolean;
  /** SPEC 083 — rolês relâmpago ativos no raio (independem do filtro de tipo). */
  relampagos?: RelampagoMapa[];
};

export type OrigemMapa = Coord & {raioKm: RaioMapaKm};

export type QueryMapa = OrigemMapa & {tipos: TipoMapa[]; dias: JanelaMapaDias};

const texto = (valor: unknown): string | undefined => {
  if (typeof valor === "string") return valor;
  if (Array.isArray(valor) && typeof valor[0] === "string") return valor[0];
  return undefined;
};

/** `lat`, `lng`, `raioKm` (padrão 100) e `tipos` (padrão: os quatro). */
export const validarQueryMapa = (
  query: Record<string, unknown>,
): QueryMapa | {erro: string} => {
  const latRaw = texto(query.lat);
  const lngRaw = texto(query.lng);
  if (!latRaw || !lngRaw) return {erro: "lat e lng são obrigatórios"};
  const lat = Number(latRaw);
  const lng = Number(lngRaw);
  if (
    !Number.isFinite(lat) || !Number.isFinite(lng) ||
    Math.abs(lat) > 90 || Math.abs(lng) > 180
  ) {
    return {erro: "lat e lng são obrigatórios"};
  }
  const raioRaw = texto(query.raioKm);
  let raioKm: RaioMapaKm = RAIO_PADRAO_MAPA_KM;
  if (raioRaw !== undefined && raioRaw !== "") {
    const achado = RAIOS_MAPA_KM.find((r) => r === Number(raioRaw));
    if (!achado) return {erro: "raioKm deve ser 25, 50, 100, 250 ou 500"};
    raioKm = achado;
  }
  const diasRaw = texto(query.dias);
  let dias: JanelaMapaDias = JANELA_MAPA_DIAS;
  if (diasRaw !== undefined && diasRaw !== "") {
    const achada = JANELAS_MAPA_DIAS.find((d) => d === Number(diasRaw));
    if (!achada) return {erro: "dias deve ser 10, 20, 30 ou 60"};
    dias = achada;
  }
  const tiposRaw = texto(query.tipos);
  let tipos: TipoMapa[] = [...TIPOS_MAPA];
  if (tiposRaw !== undefined && tiposRaw !== "") {
    const pedidos = tiposRaw.split(",").map((t) => t.trim()).filter(Boolean);
    if (
      pedidos.length === 0 ||
      pedidos.some((t) => !(TIPOS_MAPA as readonly string[]).includes(t))
    ) {
      return {erro: "tipos inválidos"};
    }
    tipos = [...new Set(pedidos)] as TipoMapa[];
  }
  return {lat, lng, raioKm, tipos, dias};
};

const dentro = (origem: OrigemMapa, p: Coord): boolean =>
  haversineKm(origem.lat, origem.lng, p.lat, p.lng) <= origem.raioKm;

export type ContextoRolesMapa = {
  uid: string;
  agora: number;
  config: ConfigRoleAoVivo;
  origem: OrigemMapa;
  /** Rolês em que o leitor foi aceito (o líder entra pelo `criadorId`). */
  aceitos: ReadonlySet<string>;
  meuClubeId: ClubesDoLeitor;
  bloqueados: ReadonlySet<string>;
  /** Janela de tempo; ausente = 10 dias. */
  dias?: number;
};

export const pinosDeRoles = (
  roles: readonly Role[],
  ctx: ContextoRolesMapa,
): PinoMapa[] => {
  const limite = ctx.agora + (ctx.dias ?? JANELA_MAPA_DIAS) * DIA_MS;
  const pinos: PinoMapa[] = [];
  for (const role of roles) {
    if (ctx.bloqueados.has(role.criadorId)) continue;
    if (role.criadorId !== ctx.uid && !roleVisivelPara(role, ctx.meuClubeId)) continue;
    const status = statusRole(role, ctx.agora, ctx.config);
    if (status === "encerrado") continue;
    const saidaMs = Date.parse(role.dataHoraSaida);
    if (!Number.isFinite(saidaMs) || saidaMs > limite) continue;

    const reservada = saidaReservada(role, ctx.uid, ctx.aceitos.has(role.id));
    const ponto = reservada ? primeiroPontoVisivel(role) : role.localSaida;
    if (!dentro(ctx.origem, ponto)) continue;
    pinos.push({
      id: role.id,
      tipo: "role",
      lat: ponto.lat,
      lng: ponto.lng,
      titulo: role.titulo,
      inicio: reservada ? diaDaSaida(role.dataHoraSaida) : role.dataHoraSaida,
      aoVivo: status === "ao_vivo",
      destino: {lat: role.destinoFinal.lat, lng: role.destinoFinal.lng},
      ...(reservada ? {saidaOculta: true} : {}),
    });
  }
  return pinos;
};

/** Evento já com o sigilo aplicado (`horarioOculto` marca o ponto em segredo). */
export type EventoParaMapa = Pick<
  Evento,
  | "id"
  | "titulo"
  | "tipo"
  | "local"
  | "dataHoraAbertura"
  | "dataHoraEncerramento"
  | "serieId"
  | "cancelada"
  | "criadorId"
> & {horarioOculto?: true};

export const fimDoEvento = (
  evento: Pick<Evento, "dataHoraAbertura" | "dataHoraEncerramento">,
): number => {
  const abertura = Date.parse(evento.dataHoraAbertura);
  const fim = evento.dataHoraEncerramento ?
    Date.parse(evento.dataHoraEncerramento) :
    abertura + DURACAO_PADRAO_EVENTO_MS;
  return Number.isFinite(fim) ? fim : abertura;
};

/** `true` quando o evento não terminou e abre em até 10 dias. */
export const eventoNaJanela = (
  evento: Pick<Evento, "dataHoraAbertura" | "dataHoraEncerramento" | "cancelada">,
  agora: number,
  dias: number = JANELA_MAPA_DIAS,
): boolean => {
  if (evento.cancelada) return false;
  const abertura = Date.parse(evento.dataHoraAbertura);
  if (!Number.isFinite(abertura)) return false;
  return fimDoEvento(evento) >= agora && abertura <= agora + dias * DIA_MS;
};

/** Eventos da janela, uma ocorrência por série, antes do sigilo. */
export const eventosDaJanela = <T extends Evento>(
  eventos: readonly T[],
  agora: number,
  dias: number = JANELA_MAPA_DIAS,
): T[] => {
  const porId = new Map(eventos.map((e) => [e.id, e]));
  const naJanela = eventos.filter((e) => eventoNaJanela(e, agora, dias));
  return escolherUmaPorSerie(naJanela, new Date(agora))
    .map((e) => porId.get(e.id) as T);
};

export const serieDiaDoEvento = (
  evento: Pick<EventoParaMapa, "serieId" | "dataHoraAbertura">,
): string | undefined => {
  if (!evento.serieId) return undefined;
  const dia = diaSemanaDoYmd(ymdSaoPaulo(new Date(evento.dataHoraAbertura)));
  return dia === null ? undefined : rotuloDiaSemana(dia) ?? undefined;
};

export const pinosDeEventos = (
  eventos: readonly EventoParaMapa[],
  origem: OrigemMapa,
  agora: number,
  bloqueados: ReadonlySet<string>,
  dias: number = JANELA_MAPA_DIAS,
): PinoMapa[] => {
  const pinos: PinoMapa[] = [];
  for (const evento of eventos) {
    if (evento.horarioOculto) continue;
    if (bloqueados.has(evento.criadorId)) continue;
    if (!eventoNaJanela(evento, agora, dias)) continue;
    if (!dentro(origem, evento.local)) continue;
    const abertura = Date.parse(evento.dataHoraAbertura);
    const serieDia = serieDiaDoEvento(evento);
    pinos.push({
      id: evento.id,
      tipo: "evento",
      lat: evento.local.lat,
      lng: evento.local.lng,
      titulo: evento.titulo,
      categoria: evento.tipo,
      inicio: evento.dataHoraAbertura,
      aoVivo: abertura <= agora && agora < fimDoEvento(evento),
      ...(serieDia ? {serieDia} : {}),
    });
  }
  return pinos;
};

/** Local marcado como Rota Biker (serviço nunca é). */
export const ehRotaBiker = (
  local: Pick<Local, "rotaBiker"> & {tipo?: unknown; categoria?: unknown},
): boolean =>
  local.rotaBiker === true && tipoDoDocumento(local) === "local";

export const pinosDeLocais = (
  locais: readonly Local[],
  origem: OrigemMapa,
  tipos: readonly TipoMapa[],
  bloqueados: ReadonlySet<string>,
): PinoMapa[] => {
  const pinos: PinoMapa[] = [];
  for (const local of locais) {
    const doc = tipoDoDocumento(local) === "servico" ? "servico" : "local";
    const rota = ehRotaBiker(local);
    // Rota Biker aparece em "Rota Biker" e também em "Locais" (é um local).
    const incluir = rota ?
      tipos.includes("rotabiker") || tipos.includes("local") :
      tipos.includes(doc);
    if (!incluir) continue;
    if (bloqueados.has(local.criadorId)) continue;
    // Com o filtro Rota Biker ligado o raio não vale: os monumentos são poucos e espalhados
    // pelo Brasil, e a pessoa quer ver todos.
    const semRaio = rota && tipos.includes("rotabiker");
    if (!semRaio && !dentro(origem, local)) continue;
    pinos.push({
      id: local.id,
      tipo: rota ? "rotabiker" : doc,
      lat: local.lat,
      lng: local.lng,
      titulo: local.nome,
      categoria: local.categoria,
    });
  }
  return pinos;
};

/** Passando de `limite`, fica com os mais próximos da origem. */
export const limitarPinos = (
  pinos: PinoMapa[],
  origem: Coord,
  limite = LIMITE_PINOS_MAPA,
): {pinos: PinoMapa[]; truncado: boolean} => {
  if (pinos.length <= limite) return {pinos, truncado: false};
  const ordenados = [...pinos].sort(
    (a, b) =>
      haversineKm(origem.lat, origem.lng, a.lat, a.lng) -
      haversineKm(origem.lat, origem.lng, b.lat, b.lng),
  );
  return {pinos: ordenados.slice(0, limite), truncado: true};
};

/** Cache em memória de leituras que não dependem de quem pergunta. */
export const criarCacheCurto = <T>(ttlMs: number) => {
  let guardado: {em: number; valor: Promise<T>} | null = null;
  return (carregar: () => Promise<T>, agora = Date.now()): Promise<T> => {
    if (guardado && agora - guardado.em < ttlMs) return guardado.valor;
    const valor = carregar().catch((erro) => {
      guardado = null;
      throw erro;
    });
    guardado = {em: agora, valor};
    return valor;
  };
};
