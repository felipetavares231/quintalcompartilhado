import { router, useFocusEffect } from 'expo-router';
import { useCallback, useState } from 'react';
import { FlatList, Pressable, StyleSheet, Text, View } from 'react-native';
import { SafeAreaView } from 'react-native-safe-area-context';

import { Avatar, Botao, Carregando, Titulo, Vazio } from '@/components/ui';
import { Colors, Spacing } from '@/constants/theme';
import { useAuth } from '@/context/auth';
import { outraParte, usePropostas } from '@/hooks/use-propostas';
import { tempoRelativo } from '@/lib/format';
import { supabase } from '@/lib/supabase';
import type { Mensagem } from '@/lib/types';

export default function ConversasScreen() {
  const { session } = useAuth();
  const { propostas, carregando } = usePropostas();
  const [ultimas, setUltimas] = useState<Record<string, Mensagem>>({});

  useFocusEffect(
    useCallback(() => {
      if (!propostas.length) return;
      supabase
        .from('mensagens')
        .select('*')
        .in('proposta_id', propostas.map((p) => p.id))
        .order('created_at', { ascending: false })
        .limit(500)
        .then(({ data }) => {
          const mapa: Record<string, Mensagem> = {};
          (data as Mensagem[] | null)?.forEach((m) => {
            if (!mapa[m.proposta_id]) mapa[m.proposta_id] = m;
          });
          setUltimas(mapa);
        });
    }, [propostas])
  );

  if (!session) {
    return (
      <SafeAreaView style={{ flex: 1 }}>
        <Vazio
          icone="chatbubbles-outline"
          titulo="Converse com seus vizinhos"
          texto="Entre para combinar trocas pelo app."
          acao={<Botao titulo="Entrar" onPress={() => router.push('/login')} style={{ marginTop: Spacing.md }} />}
        />
      </SafeAreaView>
    );
  }

  // conversas com mensagem mais recente primeiro
  const ordenadas = [...propostas].sort((a, b) => {
    const ta = ultimas[a.id]?.created_at ?? a.updated_at;
    const tb = ultimas[b.id]?.created_at ?? b.updated_at;
    return tb.localeCompare(ta);
  });

  return (
    <SafeAreaView style={{ flex: 1 }} edges={['top']}>
      <FlatList
        data={ordenadas}
        keyExtractor={(p) => p.id}
        contentContainerStyle={{ padding: Spacing.lg, flexGrow: 1 }}
        ListHeaderComponent={<Titulo style={{ marginBottom: Spacing.lg }}>Conversas</Titulo>}
        ItemSeparatorComponent={() => <View style={styles.separador} />}
        ListEmptyComponent={carregando ? <Carregando /> : <Vazio icone="chatbubbles-outline" titulo="Nenhuma conversa ainda" texto="Quando você enviar ou receber uma proposta, a conversa aparece aqui." />}
        renderItem={({ item: p }) => {
          const outro = outraParte(p, session.user.id);
          const ultima = ultimas[p.id];
          return (
            <Pressable onPress={() => router.push(`/chat/${p.id}`)} style={({ pressed }) => [styles.item, pressed && { opacity: 0.7 }]}>
              <Avatar nome={outro.nome} tamanho={48} />
              <View style={{ flex: 1 }}>
                <View style={styles.linha}>
                  <Text style={styles.nome} numberOfLines={1}>
                    {outro.nome}
                  </Text>
                  <Text style={styles.hora}>{tempoRelativo(ultima?.created_at ?? p.updated_at)}</Text>
                </View>
                <Text style={styles.assunto} numberOfLines={1}>
                  {p.anuncio.fruta.emoji} {p.anuncio.fruta.nome}
                  {p.fruta_oferecida ? ` ⇄ ${p.fruta_oferecida.emoji} ${p.fruta_oferecida.nome}` : ''}
                </Text>
                <Text style={styles.previa} numberOfLines={1}>
                  {ultima ? `${ultima.remetente_id === session.user.id ? 'Você: ' : ''}${ultima.texto}` : 'Sem mensagens ainda'}
                </Text>
              </View>
            </Pressable>
          );
        }}
      />
    </SafeAreaView>
  );
}

const styles = StyleSheet.create({
  item: { flexDirection: 'row', alignItems: 'center', gap: Spacing.md, paddingVertical: Spacing.md },
  linha: { flexDirection: 'row', justifyContent: 'space-between', gap: Spacing.sm },
  nome: { fontSize: 16, fontWeight: '700', color: Colors.text, flexShrink: 1 },
  hora: { fontSize: 12, color: Colors.textMuted },
  assunto: { fontSize: 13, color: Colors.primary, fontWeight: '600' },
  previa: { fontSize: 14, color: Colors.textSecondary },
  separador: { height: 1, backgroundColor: Colors.border },
});
