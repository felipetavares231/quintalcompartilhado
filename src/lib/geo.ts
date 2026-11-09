export interface Coords {
  latitude: number;
  longitude: number;
}

/** Distância em km entre dois pontos (fórmula de Haversine). */
export function distanciaKm(a: Coords, b: Coords): number {
  const R = 6371;
  const toRad = (v: number) => (v * Math.PI) / 180;
  const dLat = toRad(b.latitude - a.latitude);
  const dLon = toRad(b.longitude - a.longitude);
  const h =
    Math.sin(dLat / 2) ** 2 +
    Math.cos(toRad(a.latitude)) * Math.cos(toRad(b.latitude)) * Math.sin(dLon / 2) ** 2;
  return 2 * R * Math.asin(Math.sqrt(h));
}

/** Caixa delimitadora aproximada para filtrar no banco antes do cálculo exato. */
export function caixaDelimitadora(centro: Coords, raioKm: number) {
  const dLat = raioKm / 111;
  const dLon = raioKm / (111 * Math.max(Math.cos((centro.latitude * Math.PI) / 180), 0.01));
  return {
    minLat: centro.latitude - dLat,
    maxLat: centro.latitude + dLat,
    minLon: centro.longitude - dLon,
    maxLon: centro.longitude + dLon,
  };
}

export function formatarDistancia(km?: number): string {
  if (km == null) return '';
  if (km < 1) return `${Math.max(50, Math.round((km * 1000) / 50) * 50)} m`;
  return `${km.toFixed(km < 10 ? 1 : 0).replace('.', ',')} km`;
}

/** Centro padrão (São Paulo) quando a localização não está disponível. */
export const CENTRO_PADRAO: Coords = { latitude: -23.5505, longitude: -46.6333 };
