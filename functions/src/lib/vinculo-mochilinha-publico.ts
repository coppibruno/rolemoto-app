import {usuarioRepository, vinculoMochilinhaRepository} from "../repositories";
import type {Usuario} from "../types/usuario";
import type {
  PapelVinculo,
  ParceiroVinculo,
  RelacaoMochilinha,
  SubtipoNotificacaoVinculo,
  VinculoMochilinha,
  VinculoPublico,
} from "../types/vinculo-mochilinha";
import {apelidoExibicao} from "./apelido";
import {erroDe, log} from "./log";
import {notificarVinculoMochilinha} from "./notificacoes";
import {outroLado, papelNoVinculo, ROTULO_RELACAO} from "./vinculo-mochilinha";

/** Identidade curta do outro lado. Conta apagada vira "Piloto". */
export const parceiroDe = (uid: string, usuario: Usuario | undefined): ParceiroVinculo => ({
  uid,
  nome: usuario?.nome ?? "",
  apelido: usuario ? apelidoExibicao(usuario) : "",
  fotoUrl: usuario?.fotoUrl ?? "",
});

/**
 * Vínculos `ativo` de cada uid, com o parceiro hidratado.
 * `ocultar`: uids que o leitor não pode ver (bloqueio 069). Falha → mapa vazio.
 */
export const vinculosPublicosDe = async (
  uids: string[],
  ocultar: ReadonlySet<string> = new Set(),
): Promise<Map<string, VinculoPublico[]>> => {
  const mapa = new Map<string, VinculoPublico[]>();
  const unicos = [...new Set(uids)].filter(Boolean);
  if (unicos.length === 0) {
    return mapa;
  }
  try {
    const ativos = await vinculoMochilinhaRepository.ativosDe(unicos);
    if (ativos.length === 0) {
      return mapa;
    }
    const parceiros = new Set<string>();
    for (const vinculo of ativos) {
      parceiros.add(vinculo.mochilinhaId);
      parceiros.add(vinculo.pilotoId);
    }
    const usuarios = await usuarioRepository.buscarPorIds([...parceiros]);
    const porUid = new Map(usuarios.map((u) => [u.uid, u]));
    const alvo = new Set(unicos);
    for (const vinculo of ativos) {
      for (const uid of [vinculo.mochilinhaId, vinculo.pilotoId]) {
        if (!alvo.has(uid)) {
          continue;
        }
        const outro = outroLado(vinculo, uid) as string;
        if (ocultar.has(outro) || !porUid.has(outro)) {
          continue;
        }
        const item: VinculoPublico = {
          papel: papelNoVinculo(vinculo, uid) as PapelVinculo,
          relacao: vinculo.relacao,
          parceiro: parceiroDe(outro, porUid.get(outro)),
        };
        mapa.set(uid, [...(mapa.get(uid) ?? []), item]);
      }
    }
  } catch (error) {
    log.warn("Mochilinha", "Vínculos públicos indisponíveis", {
      uids: unicos.length,
      ...erroDe(error),
    });
  }
  return mapa;
};

/** Push + inbox da transição. Falha não sobe para a rota. */
export const avisarVinculo = async (
  destinatarioId: string,
  subtipo: SubtipoNotificacaoVinculo,
  atorUid: string,
  relacao: RelacaoMochilinha,
  nomeAtor?: string,
): Promise<void> => {
  try {
    const nome = nomeAtor ??
      apelidoExibicao(await usuarioRepository.buscarPorId(atorUid));
    await notificarVinculoMochilinha(
      destinatarioId,
      subtipo,
      nome,
      ROTULO_RELACAO[relacao],
      atorUid,
    );
  } catch (error) {
    log.warn("Mochilinha", "Falha no aviso de vínculo", {
      destinatarioId,
      subtipo,
      ...erroDe(error),
    });
  }
};

/**
 * Encerra os vínculos vivos do uid e avisa a outra parte de cada um.
 * Usado na troca de tipo de conta e ao apagar a conta.
 */
export const encerrarVinculosDoUsuario = async (
  uid: string,
  nomeAtor: string,
  papel?: PapelVinculo,
): Promise<VinculoMochilinha[]> => {
  const encerrados = await vinculoMochilinhaRepository.encerrarDoUsuario(
    uid,
    new Date().toISOString(),
    papel,
  );
  for (const vinculo of encerrados) {
    const outro = outroLado(vinculo, uid);
    if (!outro) {
      continue;
    }
    // Pedido pendente que o piloto nunca aceitou também é avisado: ele some da lista.
    await avisarVinculo(outro, "encerrado", uid, vinculo.relacao, nomeAtor);
  }
  if (encerrados.length > 0) {
    log.info("Mochilinha", "Vínculos encerrados", {
      uid,
      papel: papel ?? "ambos",
      total: encerrados.length,
    });
  }
  return encerrados;
};
