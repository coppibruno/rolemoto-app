import {decodificarPolyline} from "./polyline";

export type PontoRota = {lat: number; lng: number};

const ponto = (p: PontoRota) => ({location: {latLng: {latitude: p.lat, longitude: p.lng}}});

/** Rota por ruas (Google Routes API). `null` = chave ausente, sem rota ou falha. */
export const buscarRotaPorRuas = async (
  chave: string,
  pontos: PontoRota[],
): Promise<{codificada: string; pontos: PontoRota[]} | null> => {
  if (pontos.length < 2) return null;
  const pedido = {
    origin: ponto(pontos[0]),
    destination: ponto(pontos[pontos.length - 1]),
    intermediates: pontos.slice(1, -1).map(ponto),
    travelMode: "DRIVE",
    polylineQuality: "HIGH_QUALITY",
    languageCode: "pt-BR",
    regionCode: "BR",
  };
  try {
    const resposta = await fetch(
      "https://routes.googleapis.com/directions/v2:computeRoutes",
      {
        method: "POST",
        headers: {
          "Content-Type": "application/json",
          "X-Goog-Api-Key": chave,
          "X-Goog-FieldMask": "routes.polyline.encodedPolyline",
        },
        body: JSON.stringify(pedido),
        signal: AbortSignal.timeout(10000),
      },
    );
    if (!resposta.ok) return null;
    const corpo = (await resposta.json()) as {
      routes?: Array<{polyline?: {encodedPolyline?: string}}>;
    };
    const codificada = corpo.routes?.[0]?.polyline?.encodedPolyline;
    if (!codificada) return null;
    const decodificados = decodificarPolyline(codificada);
    return decodificados.length >= 2 ? {codificada, pontos: decodificados} : null;
  } catch {
    return null;
  }
};
