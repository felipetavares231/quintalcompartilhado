import { router, useLocalSearchParams } from 'expo-router';
import { useEffect, useState } from 'react';
import { Alert, StyleSheet, Text, View } from 'react-native';
import { SafeAreaView } from 'react-native-safe-area-context';

import { Cabecalho } from '@/components/cabecalho';
import { Avatar, Botao, Campo, Carregando, Estrelas } from '@/components/ui';
import { Colors, Spacing } from '@/constants/theme';
import { useAuth } from '@/context/auth';
import { outraParte } from '@/hooks/use-propostas';
import { mensagemDeErro, supabase } from '@/lib/supabase';
import { PROPOSTA_SELECT, type PropostaCompleta } from '@/lib/types';

const ROTULOS = ['', 'Ruim', 'Regular', 'Boa', 'Muito boa', 'Excelente!'];

/** RF12 / RN11 — avaliação após negociação concluída. */
export default function AvaliarScreen() {
  const { id } = useLocalSearchParams<{ id: string }>();
  const { session } = useAuth();
  const [proposta, setProposta] = useState<PropostaCompleta | null>(null);
  const [nota, setNota] = useState(5);
  const [comentario, setComentario] = useState('');
  const [enviando, setEnviando] = useState(false);

  useEffect(() => {
    supabase
      .from('propostas')
      .select(PROPOSTA_SELECT)
      .eq('id', id)
      .single()
      .then(({ data }) => setProposta(data as unknown as PropostaCompleta));
  }, [id]);

  if (!proposta || !session) return <Carregando />;
  const outro = outraParte(proposta, session.user.id);

  const enviar = async () => {
    setEnviando(true);
    const { error } = await supabase.from('avaliacoes').insert({
      proposta_id: proposta.id,
      avaliado_id: outro.id,
      nota,
      comentario: comentario.trim() || null,
    });
    setEnviando(false);
    if (error) {
      const jaAvaliou = error.code === '23505';
      Alert.alert(jaAvaliou ? 'Você já avaliou esta troca' : 'Erro', jaAvaliou ? '' : mensagemDeErro(error));
      if (jaAvaliou) router.back();
      return;
    }
    router.back();
  };

  return (
    <SafeAreaView style={{ flex: 1 }}>
      <Cabecalho fechar titulo="Avaliar troca" />
      <View style={styles.conteudo}>
        <Avatar nome={outro.nome} tamanho={72} />
        <Text style={styles.titulo}>Como foi trocar com {outro.nome.split(' ')[0]}?</Text>
        <Estrelas nota={nota} tamanho={40} onChange={setNota} />
        <Text style={styles.rotulo}>{ROTULOS[nota]}</Text>
        <View style={{ alignSelf: 'stretch' }}>
          <Campo placeholder="Conte como foi (opcional)" value={comentario} onChangeText={setComentario} multiline maxLength={500} />
        </View>
        <Botao titulo="Enviar avaliação" onPress={enviar} carregando={enviando} style={{ alignSelf: 'stretch' }} />
        <Botao titulo="Agora não" variante="texto" onPress={() => router.back()} />
      </View>
    </SafeAreaView>
  );
}

const styles = StyleSheet.create({
  conteudo: { padding: Spacing.xl, alignItems: 'center', gap: Spacing.lg },
  titulo: { fontSize: 20, fontWeight: '800', color: Colors.text, textAlign: 'center' },
  rotulo: { fontSize: 15, fontWeight: '700', color: Colors.primary },
});
