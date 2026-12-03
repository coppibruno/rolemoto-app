/** Decodifica o `encodedPolyline` do Google (precisão 1e-5). */
export const decodificarPolyline = (codificado: string): Array<{lat: number; lng: number}> => {
  const pontos: Array<{lat: number; lng: number}> = [];
  let indice = 0;
  let lat = 0;
  let lng = 0;
  const ler = (): number | null => {
    let resultado = 0;
    let deslocamento = 0;
    let byte: number;
    do {
      if (indice >= codificado.length) return null;
      byte = codificado.charCodeAt(indice++) - 63;
      resultado |= (byte & 0x1f) << deslocamento;
      deslocamento += 5;
    } while (byte >= 0x20);
    return resultado & 1 ? ~(resultado >> 1) : resultado >> 1;
  };
  while (indice < codificado.length) {
    const dLat = ler();
    const dLng = ler();
    if (dLat === null || dLng === null) break;
    lat += dLat;
    lng += dLng;
    pontos.push({lat: lat / 1e5, lng: lng / 1e5});
  }
  return pontos;
};
