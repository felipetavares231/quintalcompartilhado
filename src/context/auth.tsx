import type { Session } from '@supabase/supabase-js';
import { createContext, useCallback, useContext, useEffect, useState, type ReactNode } from 'react';

import { supabase } from '@/lib/supabase';
import type { Usuario, UsuarioContato } from '@/lib/types';

interface AuthState {
  session: Session | null;
  usuario: Usuario | null;
  contato: UsuarioContato | null;
  carregando: boolean;
  recarregarPerfil: () => Promise<void>;
  sair: () => Promise<void>;
}

const AuthContext = createContext<AuthState | null>(null);

export function AuthProvider({ children }: { children: ReactNode }) {
  const [session, setSession] = useState<Session | null>(null);
  const [usuario, setUsuario] = useState<Usuario | null>(null);
  const [contato, setContato] = useState<UsuarioContato | null>(null);
  const [carregando, setCarregando] = useState(true);

  const carregarPerfil = useCallback(async (userId: string | undefined) => {
    if (!userId) {
      setUsuario(null);
      setContato(null);
      return;
    }
    const [u, c] = await Promise.all([
      supabase.from('usuarios').select('*').eq('id', userId).maybeSingle(),
      supabase.from('usuarios_contato').select('*').eq('id', userId).maybeSingle(),
    ]);
    setUsuario(u.data as Usuario | null);
    setContato(c.data as UsuarioContato | null);
  }, []);

  useEffect(() => {
    supabase.auth.getSession().then(async ({ data }) => {
      setSession(data.session);
      await carregarPerfil(data.session?.user.id);
      setCarregando(false);
    });

    const { data: sub } = supabase.auth.onAuthStateChange((_evento, novaSessao) => {
      setSession(novaSessao);
      // não aguarda dentro do callback (recomendação do supabase-js para evitar deadlock)
      setTimeout(() => carregarPerfil(novaSessao?.user.id), 0);
    });
    return () => sub.subscription.unsubscribe();
  }, [carregarPerfil]);

  const value: AuthState = {
    session,
    usuario,
    contato,
    carregando,
    recarregarPerfil: () => carregarPerfil(session?.user.id),
    sair: async () => {
      await supabase.auth.signOut();
    },
  };

  return <AuthContext.Provider value={value}>{children}</AuthContext.Provider>;
}

export function useAuth() {
  const ctx = useContext(AuthContext);
  if (!ctx) throw new Error('useAuth deve ser usado dentro de <AuthProvider>');
  return ctx;
}
