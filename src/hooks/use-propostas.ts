import { useFocusEffect } from 'expo-router';
import { useCallback, useState } from 'react';

import { useAuth } from '@/context/auth';
import { supabase } from '@/lib/supabase';
import { PROPOSTA_SELECT, type PropostaCompleta } from '@/lib/types';

/** Todas as propostas enviadas e recebidas pelo usuário (RF11). Recarrega ao focar a tela. */
export function usePropostas() {
  const { session } = useAuth();
  const [propostas, setPropostas] = useState<PropostaCompleta[]>([]);
  const [carregando, setCarregando] = useState(true);

  const carregar = useCallback(async () => {
    if (!session) {
      setPropostas([]);
      setCarregando(false);
      return;
    }
    const { data } = await supabase.from('propostas').select(PROPOSTA_SELECT).order('updated_at', { ascending: false });
    setPropostas((data as unknown as PropostaCompleta[]) ?? []);
    setCarregando(false);
  }, [session]);

  useFocusEffect(
    useCallback(() => {
      carregar();
    }, [carregar])
  );

  return { propostas, carregando, recarregar: carregar };
}

/** Quem é "a outra pessoa" da proposta, do ponto de vista do usuário logado. */
export function outraParte(p: PropostaCompleta, meuId: string) {
  return p.proponente_id === meuId ? p.anuncio.usuario : p.proponente;
}
