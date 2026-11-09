import { useFocusEffect } from 'expo-router';
import { useCallback, useState } from 'react';

import { caixaDelimitadora, distanciaKm, type Coords } from '@/lib/geo';
import { supabase } from '@/lib/supabase';
import { ANUNCIO_SELECT, type AnuncioCompleto } from '@/lib/types';

/**
 * Anúncios disponíveis em um raio (km) do centro, ordenados por distância (RF04/RF05).
 * Filtra no banco por caixa delimitadora (usa índice) e refina a distância no app.
 */
export function useAnunciosProximos(centro: Coords | null, raioKm: number) {
  const [anuncios, setAnuncios] = useState<AnuncioCompleto[]>([]);
  const [carregando, setCarregando] = useState(false);
  const [erro, setErro] = useState<string | null>(null);

  const carregar = useCallback(async () => {
    if (!centro) return;
    setCarregando(true);
    setErro(null);
    const cx = caixaDelimitadora(centro, raioKm);
    const { data, error } = await supabase
      .from('anuncios')
      .select(ANUNCIO_SELECT)
      .eq('status', 'disponivel')
      .gte('latitude', cx.minLat)
      .lte('latitude', cx.maxLat)
      .gte('longitude', cx.minLon)
      .lte('longitude', cx.maxLon)
      .limit(500);
    setCarregando(false);
    if (error) {
      setErro(error.message);
      return;
    }
    const lista = (data as unknown as AnuncioCompleto[])
      .map((a) => ({ ...a, distanciaKm: distanciaKm(centro, a) }))
      .filter((a) => a.distanciaKm <= raioKm)
      .sort((a, b) => a.distanciaKm! - b.distanciaKm!);
    setAnuncios(lista);
  }, [centro, raioKm]);

  // Carrega ao focar a tela e sempre que centro/raio mudam (o callback muda de identidade)
  useFocusEffect(
    useCallback(() => {
      Promise.resolve().then(carregar);
    }, [carregar])
  );

  return { anuncios, carregando, erro, recarregar: carregar };
}
