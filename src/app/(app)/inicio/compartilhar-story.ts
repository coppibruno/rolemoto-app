import type { ItemAtividade } from "@/types/atividade";
import type { ConteudoStory } from "@/types/story-local";

/** Card que o story vai desenhar, montado dos dados que o feed já tem. */
export const conteudoDoItem = (item: ItemAtividade): ConteudoStory | null => {
  const alvo = item.alvo;
  if (alvo.tipo === "role") {
    return {
      tipo: "role",
      id: alvo.id,
      titulo: alvo.titulo,
      fotoCapaUrl: alvo.fotoCapaUrl,
      dataHora: alvo.dataHoraSaida,
      saidaNome: alvo.saidaNome || null,
      destinoNome: alvo.destinoNome,
      saidaOculta: alvo.saidaOculta === true,
      encerrado: item.tipo === "role_realizado",
    };
  }
  if (alvo.tipo === "evento") {
    return {
      tipo: "evento",
      id: alvo.id,
      titulo: alvo.titulo,
      fotoCapaUrl: alvo.fotoCapaUrl,
      dataHora: alvo.horarioOculto ? null : alvo.dataHoraAbertura,
      localNome: alvo.localNome,
      encerrado: alvo.encerrado,
    };
  }
  if (alvo.tipo === "telemetria") {
    return {
      tipo: "telemetria",
      id: alvo.id,
      titulo: alvo.titulo,
      tracadoResumo: alvo.tracadoResumo,
      distanciaKm: alvo.distanciaKm,
      tempoMovimentoSegundos: alvo.tempoMovimentoSegundos,
      velocidadeMediaKmh: alvo.velocidadeMediaKmh,
    };
  }
  return null;
};

/** Q3 + ajuste da SPEC 078: quais cards ganham "Compartilhar no meu story". */
export const podeIrParaStory = (item: ItemAtividade): boolean => {
  const alvo = item.alvo;
  if (alvo.tipo === "post") return item.podeInteragir !== false;
  return alvo.tipo === "role" || alvo.tipo === "evento" || alvo.tipo === "telemetria";
};
