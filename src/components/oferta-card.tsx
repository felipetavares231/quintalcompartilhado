import { Ionicons } from '@expo/vector-icons';
import { router } from 'expo-router';
import { StyleSheet, Text, View } from 'react-native';

import { Cartao, FrutaIcone, Selo } from '@/components/ui';
import { Colors, Spacing } from '@/constants/theme';
import { formatarPreco, quantidadeFruta } from '@/lib/format';
import { formatarDistancia } from '@/lib/geo';
import type { AnuncioCompleto } from '@/lib/types';

export function seloDoModo(a: Pick<AnuncioCompleto, 'modo'>) {
  switch (a.modo) {
    case 'troca':
      return <Selo texto="Troca" />;
    case 'venda':
      return <Selo texto="Venda" tom="amarelo" />;
    case 'doacao':
      return <Selo texto="Doação" tom="cinza" />;
    default:
      return <Selo texto="Combinar" />;
  }
}

export function resumoOferta(a: AnuncioCompleto) {
  const partes = [`Tem ${quantidadeFruta(a.quantidade, a.unidade, a.fruta.nome)}`];
  if (a.interesses.length && a.modo !== 'venda' && a.modo !== 'doacao') {
    partes.push(`procura ${a.interesses.map((i) => i.fruta.nome.toLowerCase()).join(', ')}`);
  }
  if (a.preco_unitario != null && (a.modo === 'venda' || a.modo === 'ambos')) {
    partes.push(`${formatarPreco(a.preco_unitario)}/${a.unidade}`);
  }
  return partes.join(' · ');
}

export function OfertaCard({ anuncio }: { anuncio: AnuncioCompleto }) {
  return (
    <Cartao onPress={() => router.push(`/oferta/${anuncio.id}`)} style={styles.cartao}>
      <FrutaIcone fruta={anuncio.fruta} tamanho={46} />
      <View style={{ flex: 1, gap: 2 }}>
        <View style={styles.linha}>
          <Text style={styles.nome} numberOfLines={1}>
            {anuncio.usuario.nome}
          </Text>
          {anuncio.usuario.total_avaliacoes > 0 && <Ionicons name="checkmark-circle" size={14} color={Colors.primary} />}
        </View>
        <Text style={styles.resumo} numberOfLines={2}>
          {resumoOferta(anuncio)}
        </Text>
        <Text style={styles.local} numberOfLines={1}>
          {[formatarDistancia(anuncio.distanciaKm), anuncio.bairro ?? anuncio.endereco].filter(Boolean).join(' · ')}
        </Text>
      </View>
      {seloDoModo(anuncio)}
    </Cartao>
  );
}

const styles = StyleSheet.create({
  cartao: { flexDirection: 'row', alignItems: 'center', gap: Spacing.md, padding: Spacing.md },
  linha: { flexDirection: 'row', alignItems: 'center', gap: 4 },
  nome: { fontSize: 15, fontWeight: '700', color: Colors.text, flexShrink: 1 },
  resumo: { fontSize: 13, color: Colors.text },
  local: { fontSize: 12, color: Colors.textSecondary },
});
