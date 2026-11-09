import { useCallback, useEffect, useState } from 'react';

import { supabase } from '@/lib/supabase';
import type { Fruta } from '@/lib/types';

let cache: Fruta[] | null = null;

/** Catálogo de frutas (carregado uma vez e mantido em memória). */
export function useFrutas() {
  const [frutas, setFrutas] = useState<Fruta[]>(cache ?? []);

  const recarregar = useCallback(async () => {
    const { data } = await supabase.from('frutas').select('*').order('id');
    if (data) {
      cache = data as Fruta[];
      setFrutas(cache);
    }
  }, []);

  useEffect(() => {
    if (!cache) Promise.resolve().then(recarregar);
  }, [recarregar]);

  return { frutas, recarregar };
}
