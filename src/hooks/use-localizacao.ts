import * as Location from 'expo-location';
import { useCallback, useEffect, useState } from 'react';

import type { Coords } from '@/lib/geo';

let cache: Coords | null = null;

/** Localização atual do aparelho (pede permissão na primeira vez). */
export function useLocalizacao() {
  const [coords, setCoords] = useState<Coords | null>(cache);
  const [negada, setNegada] = useState(false);
  const [carregando, setCarregando] = useState(!cache);

  const atualizar = useCallback(async () => {
    setCarregando(true);
    try {
      const { status } = await Location.requestForegroundPermissionsAsync();
      if (status !== 'granted') {
        setNegada(true);
        return null;
      }
      setNegada(false);
      const ultima = await Location.getLastKnownPositionAsync({ maxAge: 5 * 60_000 });
      if (ultima && !cache) {
        cache = { latitude: ultima.coords.latitude, longitude: ultima.coords.longitude };
        setCoords(cache);
      }
      const atual = await Location.getCurrentPositionAsync({ accuracy: Location.Accuracy.Balanced });
      cache = { latitude: atual.coords.latitude, longitude: atual.coords.longitude };
      setCoords(cache);
      return cache;
    } catch {
      return cache;
    } finally {
      setCarregando(false);
    }
  }, []);

  useEffect(() => {
    if (!cache) Promise.resolve().then(atualizar);
  }, [atualizar]);

  return { coords, negada, carregando, atualizar };
}

/** Converte coordenadas em rua + bairro legíveis. */
export async function enderecoDe(c: Coords): Promise<{ endereco: string; bairro: string }> {
  try {
    const [r] = await Location.reverseGeocodeAsync(c);
    if (!r) return { endereco: '', bairro: '' };
    const rua = [r.street, r.streetNumber].filter(Boolean).join(', ');
    const bairro = r.district ?? r.subregion ?? '';
    return { endereco: [rua, bairro].filter(Boolean).join(' - '), bairro };
  } catch {
    return { endereco: '', bairro: '' };
  }
}

/** Converte um endereço digitado em coordenadas. */
export async function coordenadasDe(endereco: string): Promise<Coords | null> {
  try {
    const [r] = await Location.geocodeAsync(endereco);
    return r ? { latitude: r.latitude, longitude: r.longitude } : null;
  } catch {
    return null;
  }
}
