import {haversineKm} from "./geo";
import type {Evento, EventoFeedItem} from "../types/evento";
import type {Local, LocalFeedItem} from "../types/local";
import type {Role} from "../types/role";
import type {UsuarioRole} from "../types/usuario-role";

const textoContem = (haystack: string, needle: string): boolean =>
  haystack.toLowerCase().includes(needle);

export const bateBuscaEvento = (evento: Evento, q: string): boolean => {
  const termo = q.toLowerCase();
  return (
    textoContem(evento.titulo, termo) ||
    textoContem(evento.informacoes, termo) ||
    textoContem(evento.local.endereco, termo) ||
    textoContem(evento.local.nome, termo)
  );
};

export const bateBuscaLocal = (local: Local, q: string): boolean => {
  const termo = q.toLowerCase();
  return (
    textoContem(local.nome, termo) || textoContem(local.endereco, termo)
  );
};

export const bateBuscaRole = (role: Role, q: string): boolean => {
  const termo = q.toLowerCase();
  // Rolê fechado: a busca não pode entregar o ponto de encontro em sigilo.
  const saidaVisivel = role.acesso !== "fechado";
  return (
    textoContem(role.titulo, termo) ||
    textoContem(role.descricao, termo) ||
    (saidaVisivel && textoContem(role.localSaida.endereco, termo)) ||
    textoContem(role.destinoFinal.endereco, termo) ||
    (saidaVisivel && textoContem(role.localSaida.nome, termo)) ||
    textoContem(role.destinoFinal.nome, termo)
  );
};

type Origem = {lat: number; lng: number; raioKm?: 25 | 50 | 100};

/** Rolês em que o piloto já pediu vaga (qualquer estado do vínculo). */
export const roleIdsComVinculoUsuario = (
  pedidos: UsuarioRole[],
): Set<string> => new Set(pedidos.map((p) => p.roleId));

/** Rolês em que o pedido do piloto foi recusado: só esses (e os próprios) saem do Explorar. */
export const roleIdsRecusadosUsuario = (
  pedidos: UsuarioRole[],
): Set<string> =>
  new Set(pedidos.filter((p) => !p.aceito && p.recusadoEm).map((p) => p.roleId));

/** Situação do piloto no rolê, para o card do Explorar. */
export const participacaoNoRole = (
  pedidos: UsuarioRole[],
): Map<string, "confirmado" | "pendente"> =>
  new Map(
    pedidos
      .filter((p) => p.aceito || !p.recusadoEm)
      .map((p) => [p.roleId, p.aceito ? "confirmado" : "pendente"] as const),
  );

export const deveOcultarRoleFeedDescoberta = (
  role: Role,
  uid: string,
  roleIdsComVinculo: Set<string>,
): boolean =>
  role.criadorId === uid || roleIdsComVinculo.has(role.id);

const filtrarRolesPorGeoBusca = (
  roles: Role[],
  origem: Origem,
  q?: string,
): Role[] => {
  const filtrados: Role[] = [];
  for (const role of roles) {
    const distancia = haversineKm(
      origem.lat,
      origem.lng,
      role.localSaida.lat,
      role.localSaida.lng,
    );
    if (origem.raioKm !== undefined && distancia > origem.raioKm) {
      continue;
    }
    if (q && !bateBuscaRole(role, q)) {
      continue;
    }
    filtrados.push(role);
  }
  return filtrados;
};

/** Mesma regra de `GET /roles` e `GET /feed/contagens` (aba Rolês). */
export const filtrarRolesFeedDescoberta = (
  roles: Role[],
  origem: Origem,
  uid: string,
  roleIdsComVinculo: Set<string>,
  q?: string,
): Role[] =>
  filtrarRolesPorGeoBusca(roles, origem, q).filter(
    (role) => !deveOcultarRoleFeedDescoberta(role, uid, roleIdsComVinculo),
  );

export const filtrarEventosFeed = (
  eventos: Evento[],
  origem: Origem,
  q?: string,
): EventoFeedItem[] => {
  const itens: EventoFeedItem[] = [];
  for (const evento of eventos) {
    const distanciaKm = Math.round(
      haversineKm(origem.lat, origem.lng, evento.local.lat, evento.local.lng),
    );
    if (origem.raioKm !== undefined && distanciaKm > origem.raioKm) {
      continue;
    }
    if (q && !bateBuscaEvento(evento, q)) {
      continue;
    }
    itens.push({
      ...evento,
      distanciaKm,
      inscrito: false,
      avaliado: false,
      participantes: {total: 0, destaques: []},
      aoVivo: false,
      recorrencia: null,
    });
  }
  itens.sort((a, b) => a.dataHoraAbertura.localeCompare(b.dataHoraAbertura));
  return itens;
};

export const filtrarLocaisFeed = (
  locais: Local[],
  origem: Origem,
  q?: string,
): LocalFeedItem[] => {
  const itens: LocalFeedItem[] = [];
  for (const local of locais) {
    const distanciaKm = Math.round(
      haversineKm(origem.lat, origem.lng, local.lat, local.lng),
    );
    if (origem.raioKm !== undefined && distanciaKm > origem.raioKm) {
      continue;
    }
    if (q && !bateBuscaLocal(local, q)) {
      continue;
    }
    itens.push({...local, distanciaKm, avaliado: false, favorito: false, ofertaVigente: null});
  }
  itens.sort((a, b) => a.distanciaKm - b.distanciaKm);
  return itens;
};

export const contarRolesFeed = (
  roles: Role[],
  origem: Origem,
  uid: string,
  roleIdsComVinculo: Set<string>,
  q?: string,
): number =>
  filtrarRolesFeedDescoberta(roles, origem, uid, roleIdsComVinculo, q).length;
