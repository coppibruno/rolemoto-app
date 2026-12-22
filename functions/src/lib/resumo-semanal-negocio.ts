import {
  localRepository,
  ofertaLocalRepository,
} from "../repositories";
import {erroDe, log} from "./log";
import {liberacaoVigente} from "./liberacao";
import {notificarOrganizador} from "./notificacoes";
import {carregarPainelNegocio} from "./painel-negocio-carga";

/**
 * SPEC 092 AM15 — push semanal "Resumo da semana" para o dono de cada negócio
 * com painel completo. Cloud Scheduler, segunda 09:00 America/Sao_Paulo:
 * POST {FUNCTIONS_BASE_URL}/interno/negocios/resumo-semanal
 * Header X-Cron-Secret = STORIES_CRON_SECRET
 */
export const textoResumoSemanal = (
  nome: string,
  resumo: {cuponsAbertos: number; visitas: number; texto: string},
): {title: string; body: string} => ({
  title: `Resumo da semana: ${nome}`,
  body: `${resumo.texto}. ${resumo.visitas} ` +
    `${resumo.visitas === 1 ? "visita" : "visitas"} ao seu perfil.`,
});

export const enviarResumosSemanais = async (
  agora: Date = new Date(),
): Promise<{negocios: number; enviados: number; falhas: number}> => {
  const assinantes = (await localRepository.listarComPlano())
    .filter((item) => liberacaoVigente(item.plano, agora));
  let enviados = 0;
  let falhas = 0;
  for (const item of assinantes) {
    try {
      const achado = await localRepository.buscarComDono(item.id);
      if (!achado?.donoId) continue;
      const ofertas = await ofertaLocalRepository.listarPorLocal(item.id);
      const painel = await carregarPainelNegocio(achado.local, ofertas, true, agora);
      if (!painel.premium) continue;
      const {title, body} = textoResumoSemanal(achado.local.nome, painel.premium.resumoSemanal);
      await notificarOrganizador([achado.donoId], {
        title,
        body,
        url: `/locais/${item.id}/balcao`,
        atorUid: null,
      });
      enviados += 1;
    } catch (error) {
      falhas += 1;
      log.warn("ResumoSemanal", "Resumo do negócio falhou", {localId: item.id, ...erroDe(error)});
    }
  }
  return {negocios: assinantes.length, enviados, falhas};
};
