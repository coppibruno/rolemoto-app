import { Capacitor } from "@capacitor/core";

/**
 * SPEC 082 — qual mapa a aba Mapa usa.
 *
 * - Android instalado: Google Maps nativo (validado em aparelho real).
 * - iPhone instalado: o plugin nativo existe (ios/App/CapApp-SPM), mas só entra com
 *   `NEXT_PUBLIC_MAPA_NATIVO_IOS=1`, depois de testado num iPhone. Até lá o iPhone usa o mapa
 *   web (Leaflet/OSM), que funciona igual dentro do WKWebView.
 * - Web (navegador, PWA): sempre o mapa web.
 */
export const usarMapaNativo = (): boolean => {
  if (typeof window === "undefined" || !Capacitor.isNativePlatform()) return false;
  if (Capacitor.getPlatform() === "ios") return process.env.NEXT_PUBLIC_MAPA_NATIVO_IOS === "1";
  return true;
};

/**
 * Chave do SDK nativo. No iOS é a chave `NEXT_PUBLIC_GOOGLE_MAPS_IOS_API_KEY` (restrita ao bundle
 * id, com "Maps SDK for iOS" ligado); a chave web tem restrição de site e não abriria o mapa.
 * No Android o SDK lê a chave do `AndroidManifest.xml` e este valor não é usado.
 */
export const chaveMapaNativo = (): string => {
  const web = process.env.NEXT_PUBLIC_GOOGLE_MAPS_API_KEY ?? "";
  if (typeof window !== "undefined" && Capacitor.getPlatform() === "ios") {
    return process.env.NEXT_PUBLIC_GOOGLE_MAPS_IOS_API_KEY?.trim() || web;
  }
  return web;
};
