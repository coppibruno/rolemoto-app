/** SPEC 084 Q9 — cidade/UF do anúncio: GPS → cidade, ou cidade digitada. Nunca o endereço. */
import { siglaUf } from "./formato";

export type CidadeAnuncio = { cidade: string; uf: string; lat: number; lng: number };

const NOMINATIM = "https://nominatim.openstreetmap.org";
const HEADERS = { Accept: "application/json", "Accept-Language": "pt-BR" };

type Endereco = {
  city?: string;
  town?: string;
  village?: string;
  municipality?: string;
  state?: string;
  "ISO3166-2-lvl4"?: string;
};

const cidadeDe = (e: Endereco | undefined) =>
  e?.city ?? e?.town ?? e?.municipality ?? e?.village ?? "";

export const posicaoAtual = (): Promise<{ lat: number; lng: number } | null> =>
  new Promise((resolve) => {
    if (typeof navigator === "undefined" || !navigator.geolocation) {
      resolve(null);
      return;
    }
    navigator.geolocation.getCurrentPosition(
      (p) => resolve({ lat: p.coords.latitude, lng: p.coords.longitude }),
      () => resolve(null),
      { enableHighAccuracy: false, timeout: 12_000, maximumAge: 5 * 60_000 },
    );
  });

/** `null` = a rede falhou ou o ponto não tem cidade. Internet ruim: tenta duas vezes. */
export const cidadeDaPosicao = async (lat: number, lng: number): Promise<CidadeAnuncio | null> => {
  for (let tentativa = 0; tentativa < 2; tentativa++) {
    if (tentativa > 0) await new Promise((r) => setTimeout(r, 1200));
    try {
      const res = await fetch(
        `${NOMINATIM}/reverse?format=json&lat=${lat}&lon=${lng}&zoom=10&addressdetails=1`,
        { headers: HEADERS, signal: AbortSignal.timeout(12_000) },
      );
      if (!res.ok) continue;
      const dados = (await res.json()) as { address?: Endereco };
      const cidade = cidadeDe(dados.address);
      const uf = siglaUf(dados.address?.["ISO3166-2-lvl4"], dados.address?.state);
      return cidade && uf ? { cidade, uf, lat, lng } : null;
    } catch {
      /* sem resposta: tenta de novo */
    }
  }
  return null;
};

export const buscarCidades = async (termo: string): Promise<CidadeAnuncio[]> => {
  const q = termo.trim();
  if (q.length < 3) return [];
  try {
    const res = await fetch(
      `${NOMINATIM}/search?format=json&addressdetails=1&limit=6&countrycodes=br` +
        `&featureType=city&q=${encodeURIComponent(q)}`,
      { headers: HEADERS, signal: AbortSignal.timeout(8000) },
    );
    if (!res.ok) return [];
    const itens = (await res.json()) as { lat: string; lon: string; address?: Endereco }[];
    const vistos = new Set<string>();
    const lista: CidadeAnuncio[] = [];
    for (const item of itens) {
      const cidade = cidadeDe(item.address);
      const uf = siglaUf(item.address?.["ISO3166-2-lvl4"], item.address?.state);
      const chave = `${cidade}-${uf}`;
      if (!cidade || !uf || vistos.has(chave)) continue;
      vistos.add(chave);
      lista.push({ cidade, uf, lat: Number(item.lat), lng: Number(item.lon) });
    }
    return lista;
  } catch {
    return [];
  }
};
