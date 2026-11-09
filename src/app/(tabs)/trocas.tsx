import { Ionicons } from '@expo/vector-icons';
import { router } from 'expo-router';
import { useState } from 'react';
import { FlatList, RefreshControl, StyleSheet, Text, View } from 'react-native';
import { SafeAreaView } from 'react-native-safe-area-context';

import { PropostaCard } from '@/components/proposta-card';
import { Botao, Carregando, Segmentado, Titulo, Vazio } from '@/components/ui';
import { Colors, Radius, Spacing } from '@/constants/theme';
import { useAuth } from '@/context/auth';
import { usePropostas } from '@/hooks/use-propostas';

type Aba = 'andamento' | 'concluidas';

export default function TrocasScreen() {
  const { session, usuario, recarregarPerfil } = useAuth();
  const { propostas, carregando, recarregar } = usePropostas();
  const [aba, setAba] = useState<Aba>('andamento');

  if (!session) {
    return (
      <SafeAreaView style={{ flex: 1 }}>
        <Vazio
          icone="swap-horizontal"
          titulo="Suas trocas aparecem aqui"
          texto="Entre na sua conta para propor trocas e acompanhar suas negociações."
          acao={<Botao titulo="Entrar" onPress={() => router.push('/login')} style={{ marginTop: Spacing.md }} />}
        />
      </SafeAreaView>
    );
  }

  const meuId = session.user.id;
  const lista = propostas.filter((p) =>
    aba === 'andamento' ? p.status === 'pendente' || p.status === 'aceita' : p.status !== 'pendente' && p.status !== 'aceita'
  );
  const concluidas = propostas.filter((p) => p.status === 'concluida');
  const frutasCompartilhadas = concluidas.reduce((s, p) => s + p.qtd_solicitada, 0);

  return (
    <SafeAreaView style={{ flex: 1 }} edges={['top']}>
      <FlatList
        data={lista}
        keyExtractor={(p) => p.id}
        contentContainerStyle={styles.conteudo}
        refreshControl={
          <RefreshControl
            refreshing={false}
            onRefresh={() => {
              recarregar();
              recarregarPerfil();
            }}
            tintColor={Colors.primary}
          />
        }
        ListHeaderComponent={
          <View style={{ gap: Spacing.lg, marginBottom: Spacing.lg }}>
            <Titulo>Minhas trocas</Titulo>
            <View style={styles.resumo}>
              <View style={{ flex: 1 }}>
                <Text style={styles.resumoNumero}>
                  {usuario?.total_trocas ?? 0} {usuario?.total_trocas === 1 ? 'troca' : 'trocas'}
                </Text>
                <Text style={styles.resumoTexto}>{frutasCompartilhadas} frutas compartilhadas no bairro</Text>
              </View>
              <Ionicons name="swap-horizontal" size={32} color={Colors.white} />
            </View>
            <Segmentado<Aba>
              valor={aba}
              onChange={setAba}
              opcoes={[
                { valor: 'andamento', rotulo: 'Em andamento' },
                { valor: 'concluidas', rotulo: 'Concluídas' },
              ]}
            />
          </View>
        }
        ItemSeparatorComponent={() => <View style={{ height: Spacing.md }} />}
        renderItem={({ item }) => <PropostaCard proposta={item} meuId={meuId} onMudou={() => { recarregar(); recarregarPerfil(); }} />}
        ListEmptyComponent={
          carregando ? (
            <Carregando />
          ) : (
            <Vazio
              titulo={aba === 'andamento' ? 'Nenhuma troca em andamento' : 'Nenhuma troca concluída ainda'}
              texto="Encontre frutas no mapa e faça sua primeira proposta!"
            />
          )
        }
      />
    </SafeAreaView>
  );
}

const styles = StyleSheet.create({
  conteudo: { padding: Spacing.lg, gap: 0, paddingBottom: Spacing.xl },
  resumo: { flexDirection: 'row', alignItems: 'center', backgroundColor: Colors.primary, borderRadius: Radius.lg, padding: Spacing.lg, marginBottom: 0 },
  resumoNumero: { fontSize: 24, fontWeight: '800', color: Colors.white },
  resumoTexto: { fontSize: 13, color: '#D7EBD3' },
});
