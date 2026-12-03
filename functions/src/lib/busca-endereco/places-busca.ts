import {pontoEstaNoSul} from "../regiao-sul";

export type ItemBuscaEndereco = {label: string; lat: number; lng: number};

type LugarPlaces = {
  displayName?: {text?: string};
  formattedAddress?: string;
  location?: {latitude?: number; longitude?: number};
};

export type OpcoesBusca = {
  restritoSul: boolean;
  /** Viés de proximidade quando o cliente manda a posição. */
  perto?: {lat: number; lng: number} | null;
};

const FIELD_MASK = "places.displayName,places.formattedAddress,places.location";

const sem = (texto: string): string =>
  texto.normalize("NFD").replace(/\p{M}/gu, "").toLowerCase();

/** "Nome - Rua X, 123 - Bairro, Cidade - UF" sem repetir o nome nem o país. */
export const montarLabelPlaces = (nome: string, endereco: string): string => {
  const end = endereco.replace(/,?\s*Brasil\s*$/i, "").trim();
  const n = nome.trim();
  if (!n) return end;
  if (!end) return n;
  if (sem(end).startsWith(sem(n))) return end;
  return `${n} - ${end}`;
};

export const mapearLugaresPlaces = (
  lugares: LugarPlaces[],
  restritoSul: boolean,
): ItemBuscaEndereco[] => {
  const vistos = new Set<string>();
  const itens: ItemBuscaEndereco[] = [];
  for (const lugar of lugares) {
    const lat = lugar.location?.latitude;
    const lng = lugar.location?.longitude;
    if (typeof lat !== "number" || typeof lng !== "number") continue;
    if (restritoSul && !pontoEstaNoSul(lat, lng)) continue;
    const chave = `${lat.toFixed(5)}|${lng.toFixed(5)}`;
    if (vistos.has(chave)) continue;
    vistos.add(chave);
    const label = montarLabelPlaces(
      lugar.displayName?.text ?? "",
      lugar.formattedAddress ?? "",
    );
    if (!label) continue;
    itens.push({label: label.slice(0, 200), lat, lng});
    if (itens.length >= 5) break;
  }
  return itens;
};

/** `null` = falha ou chave ausente (o cliente cai no Nominatim). */
export const buscarEnderecoPlaces = async (
  chave: string,
  consulta: string,
  opcoes: OpcoesBusca,
): Promise<ItemBuscaEndereco[] | null> => {
  const pedido: Record<string, unknown> = {
    textQuery: consulta,
    languageCode: "pt-BR",
    regionCode: "BR",
    pageSize: 8,
  };
  if (opcoes.restritoSul) {
    pedido.locationRestriction = {
      rectangle: {
        low: {latitude: -34.0, longitude: -57.5},
        high: {latitude: -22.0, longitude: -48.0},
      },
    };
  } else if (opcoes.perto) {
    pedido.locationBias = {
      circle: {
        center: {latitude: opcoes.perto.lat, longitude: opcoes.perto.lng},
        radius: 50_000,
      },
    };
  }
  try {
    const resposta = await fetch("https://places.googleapis.com/v1/places:searchText", {
      method: "POST",
      headers: {
        "Content-Type": "application/json",
        "X-Goog-Api-Key": chave,
        "X-Goog-FieldMask": FIELD_MASK,
      },
      body: JSON.stringify(pedido),
      signal: AbortSignal.timeout(8000),
    });
    if (!resposta.ok) return null;
    const corpo = (await resposta.json()) as {places?: LugarPlaces[]};
    return mapearLugaresPlaces(corpo.places ?? [], opcoes.restritoSul);
  } catch {
    return null;
  }
};
