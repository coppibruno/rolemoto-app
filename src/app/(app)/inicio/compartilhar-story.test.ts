import { afterEach, describe, expect, it, vi } from "vitest";
import type { ItemAtividade } from "@/types/atividade";
import { urlDiretaAtividade } from "./compartilhar-atividade";
import { conteudoDoItem, podeIrParaStory } from "./compartilhar-story";

const base: Omit<ItemAtividade, "alvo" | "tipo"> = {
  id: "a1",
  createdAt: "2026-11-15T15:00:00-03:00",
  autor: { uid: "ana", apelido: "Ana", fotoUrl: "" },
  outrosAutores: [],
  totalAutores: 1,
  podeCurtir: true,
  curtidoPorMim: false,
  totalCurtidas: 0,
  totalComentarios: 0,
};

const role = {
  tipo: "role",
  id: "r1",
  titulo: "Serra",
  fotoCapaUrl: "c.jpg",
  ritmo: "moderada",
  acesso: "fechado",
  dataHoraSaida: "2026-12-20T08:00:00-03:00",
  saidaOculta: true,
  saidaNome: "Local revelado após a aprovação",
  destinoNome: "Mirante",
  confirmados: 3,
  jaSaiu: false,
  minhaParticipacao: "nenhuma",
} as const;

describe("SPEC 081 — folha do aviãozinho", () => {
  afterEach(() => vi.unstubAllGlobals());

  it("rolê, evento (inclusive álbum), foto e telemetria ganham o story", () => {
    const evento = {
      tipo: "evento", id: "e1", titulo: "Encontro", fotoCapaUrl: "", dataHoraAbertura: "2026-12-20T08:00:00-03:00",
      localNome: "Praça", encerrado: false, inscrito: false, albumUrl: "https://album.exemplo/x",
    } as const;
    expect(podeIrParaStory({ ...base, tipo: "role_criado", alvo: role })).toBe(true);
    expect(podeIrParaStory({ ...base, tipo: "inscricao_evento", alvo: evento })).toBe(true);
    expect(podeIrParaStory({ ...base, tipo: "album_evento", alvo: evento })).toBe(true);
    expect(podeIrParaStory({
      ...base, tipo: "foto", alvo: { tipo: "post", id: "p", fotoUrl: "", legenda: "", marca: null },
    })).toBe(true);
    expect(podeIrParaStory({
      ...base,
      tipo: "telemetria",
      alvo: {
        tipo: "telemetria", id: "t", titulo: "T", distanciaKm: 1, tempoMovimentoSegundos: 1,
        velocidadeMediaKmh: 1, inicioNome: "", fimNome: "", tracadoResumo: "", medalhas: [],
      },
    })).toBe(true);
  });

  it("avaliação e local ficam só com Copiar link", () => {
    expect(podeIrParaStory({
      ...base,
      tipo: "avaliacao_local",
      alvo: {
        tipo: "avaliacao", alvoTipo: "local", alvoId: "l", alvoNome: "L", nota: 5,
        comentario: "", fotosUrls: [], recomendaComboio: false,
      },
    })).toBe(false);
    expect(podeIrParaStory({
      ...base, tipo: "entrada_role", alvo: { tipo: "local", id: "l", nome: "L", categoria: "posto" } as never,
    })).toBe(false);
  });

  it("foto de clube vista por quem não é membro só tem Copiar link", () => {
    expect(podeIrParaStory({
      ...base,
      tipo: "foto",
      podeInteragir: false,
      alvo: { tipo: "post", id: "p", fotoUrl: "", legenda: "", marca: null },
    })).toBe(false);
  });

  it("o card do rolê fechado leva a saída oculta; evento restrito leva dataHora null", () => {
    expect(conteudoDoItem({ ...base, tipo: "role_criado", alvo: role })).toMatchObject({
      tipo: "role", saidaOculta: true, encerrado: false,
    });
    expect(conteudoDoItem({
      ...base,
      tipo: "inscricao_evento",
      alvo: {
        tipo: "evento", id: "e1", titulo: "E", fotoCapaUrl: "", dataHoraAbertura: "2026-12-20T12:00:00Z",
        localNome: "", encerrado: true, inscrito: false, horarioOculto: true,
      },
    })).toMatchObject({ tipo: "evento", dataHora: null, encerrado: true });
  });

  it("Copiar link do álbum de evento copia a URL do álbum", () => {
    vi.stubGlobal("window", { location: { hostname: "www.rolemoto.com.br", origin: "https://www.rolemoto.com.br" } });
    const url = urlDiretaAtividade({
      ...base,
      tipo: "album_evento",
      alvo: {
        tipo: "evento", id: "e1", titulo: "E", fotoCapaUrl: "", dataHoraAbertura: "2026-12-20T12:00:00Z",
        localNome: "", encerrado: true, inscrito: false, albumUrl: "https://album.exemplo/x",
      },
    });
    expect(url).toBe("https://album.exemplo/x");
  });
});
