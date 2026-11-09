import { Ionicons } from '@expo/vector-icons';
import { router, useLocalSearchParams } from 'expo-router';
import { useCallback, useEffect, useState } from 'react';
import { Alert, FlatList, KeyboardAvoidingView, Platform, Pressable, StyleSheet, Text, TextInput, View } from 'react-native';
import { SafeAreaView } from 'react-native-safe-area-context';

import { Cabecalho } from '@/components/cabecalho';
import { BotaoIcone, Carregando, Selo } from '@/components/ui';
import { Colors, Radius, Spacing } from '@/constants/theme';
import { useAuth } from '@/context/auth';
import { outraParte } from '@/hooks/use-propostas';
import { abrirWhatsApp, hora, quantidadeFruta } from '@/lib/format';
import { mensagemDeErro, supabase } from '@/lib/supabase';
import { PROPOSTA_SELECT, STATUS_PROPOSTA_LABEL, type Mensagem, type PropostaCompleta } from '@/lib/types';

export default function ChatScreen() {
  const { id } = useLocalSearchParams<{ id: string }>();
  const { session } = useAuth();
  const meuId = session?.user.id ?? '';
  const [proposta, setProposta] = useState<PropostaCompleta | null>(null);
  const [mensagens, setMensagens] = useState<Mensagem[]>([]);
  const [texto, setTexto] = useState('');
  const [enviando, setEnviando] = useState(false);

  const adicionar = useCallback((m: Mensagem) => {
    setMensagens((atual) => (atual.some((x) => x.id === m.id) ? atual : [m, ...atual]));
  }, []);

  useEffect(() => {
    (async () => {
      const [p, m] = await Promise.all([
        supabase.from('propostas').select(PROPOSTA_SELECT).eq('id', id).single(),
        supabase.from('mensagens').select('*').eq('proposta_id', id).order('created_at', { ascending: false }).limit(200),
      ]);
      setProposta(p.data as unknown as PropostaCompleta);
      setMensagens((m.data as Mensagem[]) ?? []);
    })();

    // mensagens novas em tempo real
    const canal = supabase
      .channel(`chat-${id}`)
      .on('postgres_changes', { event: 'INSERT', schema: 'public', table: 'mensagens', filter: `proposta_id=eq.${id}` }, (payload) =>
        adicionar(payload.new as Mensagem)
      )
      .subscribe();
    return () => {
      supabase.removeChannel(canal);
    };
  }, [id, adicionar]);

  if (!proposta) return <Carregando />;

  const outro = outraParte(proposta, meuId);

  const enviar = async () => {
    const t = texto.trim();
    if (!t) return;
    setEnviando(true);
    const { data, error } = await supabase.from('mensagens').insert({ proposta_id: id, texto: t }).select().single();
    setEnviando(false);
    if (error) {
      Alert.alert('Erro', mensagemDeErro(error));
      return;
    }
    setTexto('');
    adicionar(data as Mensagem);
  };

  const whatsapp = async () => {
    const { data, error } = await supabase.rpc('contato_da_proposta', { p_id: id });
    if (error || !data) {
      Alert.alert('Sem WhatsApp', `${outro.nome} não cadastrou WhatsApp.`);
      return;
    }
    abrirWhatsApp(data as string, `Oi, ${outro.nome.split(' ')[0]}! Sobre nossa troca no QuintalCompartilhado…`);
  };

  return (
    <SafeAreaView style={{ flex: 1 }} edges={['top', 'bottom']}>
      <Cabecalho
        titulo={outro.nome}
        subtitulo={`${proposta.anuncio.fruta.emoji} ${quantidadeFruta(proposta.qtd_solicitada, proposta.anuncio.unidade, proposta.anuncio.fruta.nome)}${
          proposta.fruta_oferecida ? ` ⇄ ${proposta.fruta_oferecida.emoji} ${quantidadeFruta(proposta.qtd_oferecida ?? 0, 'un.', proposta.fruta_oferecida.nome)}` : ''
        }`}
        direita={<BotaoIcone icone="logo-whatsapp" cor={Colors.primary} onPress={whatsapp} />}
      />
      <Pressable style={styles.status} onPress={() => router.push('/trocas')}>
        <Selo texto={STATUS_PROPOSTA_LABEL[proposta.status]} tom={proposta.status === 'aceita' ? 'verde' : proposta.status === 'pendente' ? 'amarelo' : 'cinza'} />
        <Text style={styles.statusTexto}>
          {proposta.retirada === 'ponto_encontro' ? `Ponto sugerido: ${proposta.ponto_encontro}` : 'Retirada a combinar'}
        </Text>
        <Ionicons name="chevron-forward" size={16} color={Colors.textSecondary} />
      </Pressable>

      <KeyboardAvoidingView style={{ flex: 1 }} behavior={Platform.OS === 'ios' ? 'padding' : undefined}>
        <FlatList
          data={mensagens}
          inverted
          keyExtractor={(m) => m.id}
          contentContainerStyle={{ padding: Spacing.lg, gap: Spacing.sm }}
          renderItem={({ item }) => {
            const minha = item.remetente_id === meuId;
            return (
              <View style={[styles.bolha, minha ? styles.minha : styles.dele]}>
                <Text style={[styles.bolhaTexto, minha && { color: Colors.white }]}>{item.texto}</Text>
                <Text style={[styles.bolhaHora, minha && { color: '#D7EBD3' }]}>{hora(item.created_at)}</Text>
              </View>
            );
          }}
          ListEmptyComponent={<Text style={styles.vazio}>Diga oi e combinem os detalhes da troca 🍊</Text>}
        />
        <View style={styles.entrada}>
          <TextInput
            value={texto}
            onChangeText={setTexto}
            placeholder="Escreva uma mensagem…"
            placeholderTextColor={Colors.textMuted}
            style={styles.input}
            multiline
            maxLength={1000}
          />
          <Pressable onPress={enviar} disabled={enviando || !texto.trim()} style={[styles.enviar, (!texto.trim() || enviando) && { opacity: 0.5 }]}>
            <Ionicons name="send" size={18} color={Colors.white} />
          </Pressable>
        </View>
      </KeyboardAvoidingView>
    </SafeAreaView>
  );
}

const styles = StyleSheet.create({
  status: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: Spacing.sm,
    marginHorizontal: Spacing.lg,
    padding: Spacing.md,
    borderRadius: Radius.md,
    backgroundColor: Colors.surface,
    borderWidth: 1,
    borderColor: Colors.border,
  },
  statusTexto: { flex: 1, fontSize: 13, color: Colors.textSecondary },
  bolha: { maxWidth: '80%', borderRadius: Radius.lg, paddingHorizontal: Spacing.md, paddingVertical: Spacing.sm },
  minha: { alignSelf: 'flex-end', backgroundColor: Colors.primary, borderBottomRightRadius: 4 },
  dele: { alignSelf: 'flex-start', backgroundColor: Colors.surface, borderBottomLeftRadius: 4, borderWidth: 1, borderColor: Colors.border },
  bolhaTexto: { fontSize: 15, color: Colors.text },
  bolhaHora: { fontSize: 10, color: Colors.textMuted, alignSelf: 'flex-end', marginTop: 2 },
  vazio: { textAlign: 'center', color: Colors.textSecondary, transform: [{ scaleY: -1 }] },
  entrada: { flexDirection: 'row', alignItems: 'flex-end', gap: Spacing.sm, padding: Spacing.md, borderTopWidth: 1, borderTopColor: Colors.border },
  input: {
    flex: 1,
    maxHeight: 120,
    backgroundColor: Colors.surface,
    borderRadius: Radius.xl,
    borderWidth: 1,
    borderColor: Colors.border,
    paddingHorizontal: Spacing.lg,
    paddingVertical: 10,
    fontSize: 15,
    color: Colors.text,
  },
  enviar: { width: 44, height: 44, borderRadius: 22, backgroundColor: Colors.primary, alignItems: 'center', justifyContent: 'center' },
});
