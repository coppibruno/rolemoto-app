import { api } from "@/lib/api";
import { decodificarPolyline } from "@/lib/telemetria/tracado";
import type { Coord } from "@/lib/mapa/tipos";
import type { DadosDesbravado, Malha, RespostaDesbravado } from "./desbravado";

/** SPEC 082 (E2) — leitura da malha (asset) e do `GET /desbravado`. */

const MAX_PAGINAS = 10;
let malhaPromessa: Promise<Malha> | null = null;

export const carregarMalha = (): Promise<Malha> => {
  malhaPromessa ??= fetch("/mapa/municipios-brasil.json")
    .then((r) => {
      if (!r.ok) throw new Error("malha indisponível");
      return r.json() as Promise<Malha>;
    })
    .catch((e) => {
      malhaPromessa = null;
      throw e;
    });
  return malhaPromessa;
};

export const carregarDesbravado = async (): Promise<DadosDesbravado> => {
  const tracados: Coord[][] = [];
  let primeira: RespostaDesbravado | null = null;
  for (let pagina = 0; pagina < MAX_PAGINAS; pagina++) {
    const r = await api<RespostaDesbravado>(`/desbravado?pagina=${pagina}`);
    primeira ??= r;
    for (const t of r.tracados) {
      const pontos = decodificarPolyline(t);
      if (pontos.length >= 2) tracados.push(pontos);
    }
    if (!r.temMais) break;
  }
  const base = primeira as RespostaDesbravado;
  return {
    placar: {
      municipios: base.municipios,
      porEstado: base.porEstado,
      kmTotal: base.kmTotal,
      totalTracados: base.totalTracados,
      totaisEstado: base.totaisEstado,
    },
    tracados,
    exterior: base.exterior,
  };
};

