import { Ionicons } from '@expo/vector-icons';
import { router, useLocalSearchParams } from 'expo-router';
import { useEffect, useMemo, useState } from 'react';
import { Alert, KeyboardAvoidingView, Platform, Pressable, ScrollView, StyleSheet, Text, View } from 'react-native';
import { SafeAreaView } from 'react-native-safe-area-context';

import { Cabecalho } from '@/components/cabecalho';
import { Botao, Campo, Carregando, Cartao, Chip, Contador, FrutaIcone, Rotulo, Segmentado } from '@/components/ui';
import { Colors, Radius, Spacing } from '@/constants/theme';
import { useAuth } from '@/context/auth';
import { useFrutas } from '@/hooks/use-frutas';
import { useLocalizacao } from '@/hooks/use-localizacao';
import { formatarPreco, quantidadeFruta } from '@/lib/format';
import { distanciaKm, formatarDistancia } from '@/lib/geo';
import { mensagemDeErro, supabase } from '@/lib/supabase';
import { ANUNCIO_SELECT, type Anuncio, type AnuncioCompleto, type TipoProposta } from '@/lib/types';

export default function PropostaScreen() {
  const { id } = useLocalSearchParams<{ id: string }>();
  const { session } = useAuth();
  const { frutas } = useFrutas();
  const { coords } = useLocalizacao();

  const [anuncio, setAnuncio] = useState<AnuncioCompleto | null>(null);
  const [meus, setMeus] = useState<Anuncio[]>([]);
  const [tipo, setTipo] = useState<TipoProposta>('troca');
  const [frutaEnvia, setFrutaEnvia] = useState<number | null>(null);
  const [qtdEnvia, setQtdEnvia] = useState(10);
  const [qtdRecebe, setQtdRecebe] = useState(1);
  const [retirada, setRetirada] = useState<'combinar' | 'ponto_encontro'>('combinar');
  const [ponto, setPonto] = useState('');
  const [mensagem, setMensagem] = useState('');
  const [enviando, setEnviando] = useState(false);

  useEffect(() => {
    (async () => {
      const [a, m] = await Promise.all([
        supabase.from('anuncios').select(ANUNCIO_SELECT).eq('id', id).single(),
        supabase.from('anuncios').select('*').eq('usuario_id', session!.user.id).eq('status', 'disponivel'),
      ]);
      const an = a.data as unknown as AnuncioCompleto;
      const meusAn = (m.data as Anuncio[]) ?? [];
      setAnuncio(an);
      setMeus(meusAn);
      if (!an) return;

      setTipo(an.modo === 'venda' ? 'compra' : an.modo === 'doacao' ? 'doacao' : 'troca');
      setQtdRecebe(Math.min(an.quantidade, 20));
      // sugere a fruta que combina: algo que eu anunciei e que a pessoa procura
      const procura = an.interesses.map((i) => i.fruta.id);
      const combina = meusAn.find((x) => procura.includes(x.fruta_id));
      const sugerida = combina?.fruta_id ?? procura[0] ?? meusAn[0]?.fruta_id ?? null;
      setFrutaEnvia(sugerida);
      if (combina) setQtdEnvia(Math.min(combina.quantidade, 10));
      setMensagem(`Oi, ${an.usuario.nome.split(' ')[0]}! Tenho interesse no seu anúncio de ${an.fruta.nome.toLowerCase()}. Podemos combinar?`);
    })();
  }, [id, session]);

  // Frutas que posso oferecer: as que a pessoa aceita, ou qualquer uma se ela não especificou
  const opcoesTroca = useMemo(() => {
    if (!anuncio) return [];
    if (anuncio.interesses.length) return anuncio.interesses.map((i) => i.fruta);
    const minhas = new Set(meus.map((m) => m.fruta_id));
    return [...frutas].sort((a, b) => Number(minhas.has(b.id)) - Number(minhas.has(a.id)));
  }, [anuncio, frutas, meus]);

  if (!anuncio) return <Carregando />;

  const frutaEnviaObj = frutas.find((f) => f.id === frutaEnvia) ?? opcoesTroca.find((f) => f.id === frutaEnvia);
  const meuAnuncioDaFruta = meus.find((m) => m.fruta_id === frutaEnvia);
  const dist = coords ? distanciaKm(coords, anuncio) : undefined;
  const primeiroNome = anuncio.usuario.nome.split(' ')[0];
  const titulo = tipo === 'troca' ? 'Propor troca' : tipo === 'compra' ? 'Comprar frutas' : 'Pedir doação';

  const enviar = async () => {
    if (tipo === 'troca' && !frutaEnvia) {
      Alert.alert('Escolha uma fruta', 'Selecione o que você vai oferecer em troca.');
      return;
    }
    if (retirada === 'ponto_encontro' && !ponto.trim()) {
      Alert.alert('Ponto de encontro', 'Descreva o ponto de encontro sugerido.');
      return;
    }
    setEnviando(true);
    const { data, error } = await supabase
      .from('propostas')
      .insert({
        anuncio_id: anuncio.id,
        tipo,
        qtd_solicitada: qtdRecebe,
        fruta_oferecida_id: tipo === 'troca' ? frutaEnvia : null,
        qtd_oferecida: tipo === 'troca' ? qtdEnvia : null,
        retirada,
        ponto_encontro: retirada === 'ponto_encontro' ? ponto.trim() : null,
        mensagem: mensagem.trim() || null,
      })
      .select('id')
      .single();

    if (error || !data) {
      setEnviando(false);
      Alert.alert('Não foi possível enviar', mensagemDeErro(error));
      return;
    }
    // a mensagem inicial abre a conversa
    if (mensagem.trim()) {
      await supabase.from('mensagens').insert({ proposta_id: data.id, texto: mensagem.trim() });
    }
    setEnviando(false);
    router.replace(`/chat/${data.id}`);
  };

  return (
    <SafeAreaView style={{ flex: 1 }} edges={['top', 'bottom']}>
      <Cabecalho titulo={titulo} />
      <KeyboardAvoidingView style={{ flex: 1 }} behavior={Platform.OS === 'ios' ? 'padding' : undefined}>
        <ScrollView contentContainerStyle={styles.conteudo} keyboardShouldPersistTaps="handled">
          {anuncio.modo === 'ambos' && (
            <Segmentado<TipoProposta>
              valor={tipo}
              onChange={setTipo}
              opcoes={[
                { valor: 'troca', rotulo: 'Trocar' },
                { valor: 'compra', rotulo: 'Comprar' },
              ]}
            />
          )}

          <Cartao style={{ gap: Spacing.lg }}>
            {tipo === 'troca' && (
              <>
                <View style={{ gap: Spacing.sm }}>
                  <Text style={styles.rotuloVerde}>VOCÊ ENVIA</Text>
                  <View style={styles.linha}>
                    <FrutaIcone fruta={frutaEnviaObj} tamanho={44} />
                    <View style={{ flex: 1 }}>
                      <Text style={styles.fruta}>{frutaEnviaObj?.nome ?? 'Escolha abaixo'}</Text>
                      <Text style={styles.meta}>
                        {meuAnuncioDaFruta ? `do seu anúncio (${meuAnuncioDaFruta.quantidade} disponíveis)` : 'do seu quintal'}
                      </Text>
                    </View>
                    <Contador valor={qtdEnvia} onChange={setQtdEnvia} min={1} max={meuAnuncioDaFruta?.quantidade ?? 9999} />
                  </View>
                  <ScrollView horizontal showsHorizontalScrollIndicator={false} contentContainerStyle={{ gap: Spacing.sm }}>
                    {opcoesTroca.map((f) => (
                      <Chip key={f.id} texto={f.nome} icone={<Text>{f.emoji}</Text>} ativo={frutaEnvia === f.id} onPress={() => setFrutaEnvia(f.id)} />
                    ))}
                  </ScrollView>
                </View>
                <View style={styles.divisor}>
                  <View style={styles.troca}>
                    <Ionicons name="swap-vertical" size={18} color={Colors.primary} />
                  </View>
                </View>
              </>
            )}

            <View style={{ gap: Spacing.sm }}>
              <Text style={styles.rotuloVerde}>VOCÊ RECEBE</Text>
              <View style={styles.linha}>
                <FrutaIcone fruta={anuncio.fruta} tamanho={44} />
                <View style={{ flex: 1 }}>
                  <Text style={styles.fruta}>{quantidadeFruta(qtdRecebe, anuncio.unidade, anuncio.fruta.nome)}</Text>
                  <Text style={styles.meta}>
                    de {primeiroNome}
                    {dist != null ? ` · ${formatarDistancia(dist)}` : ''}
                  </Text>
                </View>
                <Contador valor={qtdRecebe} onChange={setQtdRecebe} min={1} max={anuncio.quantidade} />
              </View>
              {tipo === 'compra' && anuncio.preco_unitario != null && (
                <Text style={styles.total}>Total estimado: {formatarPreco(anuncio.preco_unitario * qtdRecebe)}</Text>
              )}
            </View>
          </Cartao>

          <Text style={styles.meta}>Ajuste a quantidade que quer oferecer — vocês combinam os detalhes na conversa.</Text>

          <Rotulo>Retirada</Rotulo>
          <Opcao
            ativa={retirada === 'combinar'}
            titulo="Combinar pela conversa"
            texto="Vocês escolhem o melhor dia e horário"
            onPress={() => setRetirada('combinar')}
          />
          <Opcao
            ativa={retirada === 'ponto_encontro'}
            titulo="Sugerir ponto de encontro"
            texto="Praça do bairro, feira, portão de casa…"
            onPress={() => setRetirada('ponto_encontro')}
          />
          {retirada === 'ponto_encontro' && <Campo placeholder="Ex.: Praça da Vila Pomar, sábado às 10h" value={ponto} onChangeText={setPonto} />}

          <Campo rotulo="Mensagem (opcional)" value={mensagem} onChangeText={setMensagem} multiline maxLength={500} />
        </ScrollView>
        <View style={styles.rodape}>
          <Botao titulo="Enviar proposta" icone="send" onPress={enviar} carregando={enviando} />
        </View>
      </KeyboardAvoidingView>
    </SafeAreaView>
  );
}

function Opcao({ ativa, titulo, texto, onPress }: { ativa: boolean; titulo: string; texto: string; onPress: () => void }) {
  return (
    <Pressable onPress={onPress} style={[styles.opcao, ativa && { borderColor: Colors.primary, backgroundColor: Colors.primarySoft }]}>
      <View style={[styles.radio, ativa && { borderColor: Colors.primary }]}>{ativa && <View style={styles.radioPonto} />}</View>
      <View style={{ flex: 1 }}>
        <Text style={styles.fruta}>{titulo}</Text>
        <Text style={styles.meta}>{texto}</Text>
      </View>
    </Pressable>
  );
}

const styles = StyleSheet.create({
  conteudo: { padding: Spacing.lg, gap: Spacing.md },
  linha: { flexDirection: 'row', alignItems: 'center', gap: Spacing.md },
  rotuloVerde: { fontSize: 12, fontWeight: '800', color: Colors.primary, letterSpacing: 0.6 },
  fruta: { fontSize: 16, fontWeight: '700', color: Colors.text },
  meta: { fontSize: 13, color: Colors.textSecondary },
  total: { fontSize: 15, fontWeight: '700', color: Colors.primary },
  divisor: { height: 1, backgroundColor: Colors.border, alignItems: 'center', justifyContent: 'center' },
  troca: { width: 34, height: 34, borderRadius: 17, backgroundColor: Colors.surface, borderWidth: 1, borderColor: Colors.border, alignItems: 'center', justifyContent: 'center' },
  opcao: { flexDirection: 'row', alignItems: 'center', gap: Spacing.md, padding: Spacing.lg, borderRadius: Radius.lg, borderWidth: 1.5, borderColor: Colors.border, backgroundColor: Colors.surface },
  radio: { width: 22, height: 22, borderRadius: 11, borderWidth: 2, borderColor: Colors.textMuted, alignItems: 'center', justifyContent: 'center' },
  radioPonto: { width: 11, height: 11, borderRadius: 6, backgroundColor: Colors.primary },
  rodape: { padding: Spacing.lg, borderTopWidth: 1, borderTopColor: Colors.border },
});
