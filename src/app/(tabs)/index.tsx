import { Ionicons } from '@expo/vector-icons';
import { router } from 'expo-router';
import { useEffect, useMemo, useRef, useState } from 'react';
import { FlatList, Modal, Pressable, ScrollView, StyleSheet, Text, TextInput, View } from 'react-native';
import MapView, { Marker, type Region } from 'react-native-maps';
import { SafeAreaView } from 'react-native-safe-area-context';

import { OfertaCard } from '@/components/oferta-card';
import { Botao, Chip, Rotulo, Segmentado, Vazio } from '@/components/ui';
import { Colors, Radius, Shadow, Spacing } from '@/constants/theme';
import { useAnunciosProximos } from '@/hooks/use-anuncios';
import { useLocalizacao } from '@/hooks/use-localizacao';
import { quantidadeFruta } from '@/lib/format';
import { CENTRO_PADRAO } from '@/lib/geo';
import type { AnuncioCompleto, Fruta } from '@/lib/types';

type FiltroModo = 'todos' | 'troca' | 'venda' | 'doacao';
const RAIOS = [1, 3, 5, 10, 25];

export default function MapaScreen() {
  const { coords, negada, atualizar } = useLocalizacao();
  const centro = coords ?? CENTRO_PADRAO;
  const mapa = useRef<MapView>(null);

  const [raio, setRaio] = useState(5);
  const [busca, setBusca] = useState('');
  const [frutaSel, setFrutaSel] = useState<number | null>(null);
  const [modo, setModo] = useState<FiltroModo>('todos');
  const [filtrosAbertos, setFiltrosAbertos] = useState(false);
  const [painelAberto, setPainelAberto] = useState(false);
  const [selecionado, setSelecionado] = useState<AnuncioCompleto | null>(null);

  const { anuncios, carregando, erro } = useAnunciosProximos(coords ?? (negada ? CENTRO_PADRAO : null), raio);

  useEffect(() => {
    if (coords) {
      mapa.current?.animateToRegion(regiaoPara(coords, raio), 600);
    }
  }, [coords, raio]);

  // Frutas presentes nos anúncios próximos (para os chips)
  const frutasProximas = useMemo(() => {
    const m = new Map<number, Fruta>();
    anuncios.forEach((a) => m.set(a.fruta.id, a.fruta));
    return [...m.values()];
  }, [anuncios]);

  const filtrados = useMemo(() => {
    const termo = busca.trim().toLowerCase();
    return anuncios.filter((a) => {
      if (frutaSel && a.fruta_id !== frutaSel) return false;
      if (modo === 'troca' && a.modo !== 'troca' && a.modo !== 'ambos') return false;
      if (modo === 'venda' && a.modo !== 'venda' && a.modo !== 'ambos') return false;
      if (modo === 'doacao' && a.modo !== 'doacao') return false;
      if (termo) {
        const alvo = [a.fruta.nome, a.usuario.nome, a.bairro, a.endereco, a.descricao, ...a.interesses.map((i) => i.fruta.nome)]
          .join(' ')
          .toLowerCase();
        if (!alvo.includes(termo)) return false;
      }
      return true;
    });
  }, [anuncios, busca, frutaSel, modo]);

  const filtrosAtivos = (modo !== 'todos' ? 1 : 0) + (raio !== 5 ? 1 : 0);
  const quintais = new Set(filtrados.map((a) => a.usuario_id)).size;

  return (
    <View style={{ flex: 1 }}>
      <MapView
        ref={mapa}
        style={StyleSheet.absoluteFill}
        initialRegion={regiaoPara(centro, raio)}
        showsUserLocation={!!coords}
        showsMyLocationButton={false}
        toolbarEnabled={false}
        onPress={() => setSelecionado(null)}>
        {filtrados.map((a) => {
          const sel = selecionado?.id === a.id;
          return (
            <PinFruta
              // a key muda ao selecionar para remontar o marker e redesenhar o pin ampliado
              key={`${a.id}${sel ? '-sel' : ''}`}
              anuncio={a}
              selecionado={sel}
              onPress={() => setSelecionado(a)}
            />
          );
        })}
      </MapView>

      {/* Busca + chips */}
      <SafeAreaView edges={['top']} style={styles.topo} pointerEvents="box-none">
        <View style={styles.buscaLinha}>
          <View style={styles.busca}>
            <Ionicons name="search" size={18} color={Colors.textMuted} />
            <TextInput
              value={busca}
              onChangeText={setBusca}
              placeholder="Buscar frutas ou vizinhos"
              placeholderTextColor={Colors.textMuted}
              style={styles.buscaInput}
              returnKeyType="search"
            />
            {busca ? (
              <Pressable onPress={() => setBusca('')} hitSlop={8}>
                <Ionicons name="close-circle" size={18} color={Colors.textMuted} />
              </Pressable>
            ) : null}
          </View>
          <Pressable style={styles.filtroBotao} onPress={() => setFiltrosAbertos(true)} accessibilityLabel="Filtros">
            <Ionicons name="options-outline" size={22} color={Colors.text} />
            {filtrosAtivos > 0 && <View style={styles.filtroBolinha} />}
          </Pressable>
        </View>
        <ScrollView horizontal showsHorizontalScrollIndicator={false} contentContainerStyle={styles.chips}>
          <Chip texto="Todas" ativo={frutaSel === null} onPress={() => setFrutaSel(null)} />
          {frutasProximas.map((f) => (
            <Chip
              key={f.id}
              texto={f.nome}
              ativo={frutaSel === f.id}
              icone={<Text>{f.emoji}</Text>}
              onPress={() => setFrutaSel(frutaSel === f.id ? null : f.id)}
            />
          ))}
        </ScrollView>
      </SafeAreaView>

      {/* Balão do pin selecionado */}
      {selecionado && (
        <Pressable style={styles.balao} onPress={() => router.push(`/oferta/${selecionado.id}`)}>
          <Text style={{ fontSize: 22 }}>{selecionado.fruta.emoji}</Text>
          <View style={{ flex: 1 }}>
            <Text style={styles.balaoTitulo}>{quantidadeFruta(selecionado.quantidade, selecionado.unidade, selecionado.fruta.nome)}</Text>
            <Text style={styles.balaoSub} numberOfLines={1}>
              {selecionado.interesses.length
                ? `procura ${selecionado.interesses.map((i) => i.fruta.nome.toLowerCase()).join(', ')}`
                : selecionado.usuario.nome}
            </Text>
          </View>
          <Ionicons name="chevron-forward" size={18} color={Colors.textSecondary} />
        </Pressable>
      )}

      {/* Minha localização */}
      <Pressable
        style={[styles.localizar, { bottom: painelAberto ? '58%' : 190 }]}
        onPress={async () => {
          const c = (await atualizar()) ?? coords;
          if (c) mapa.current?.animateToRegion(regiaoPara(c, raio), 500);
        }}
        accessibilityLabel="Centralizar na minha localização">
        <Ionicons name="locate" size={22} color={Colors.text} />
      </Pressable>

      {/* Painel "Perto de você" */}
      <View style={[styles.painel, painelAberto && { height: '55%' }]}>
        <Pressable onPress={() => setPainelAberto(!painelAberto)} style={styles.painelAlca} hitSlop={10}>
          <View style={styles.alca} />
        </Pressable>
        <View style={styles.painelCabecalho}>
          <Text style={styles.painelTitulo}>Perto de você</Text>
          <Text style={styles.painelContagem}>
            {carregando ? 'buscando…' : `${quintais} ${quintais === 1 ? 'quintal' : 'quintais'} com fruta`}
          </Text>
        </View>
        {negada && <Text style={styles.aviso}>Ative a localização para ver as frutas mais próximas.</Text>}
        {erro ? (
          <Text style={styles.aviso}>Não foi possível carregar: {erro}</Text>
        ) : filtrados.length === 0 && !carregando ? (
          <Vazio titulo="Nenhuma fruta por aqui ainda" texto={`Tente aumentar o raio (agora ${raio} km) ou anuncie a sua!`} />
        ) : (
          <FlatList
            data={painelAberto ? filtrados : filtrados.slice(0, 1)}
            keyExtractor={(a) => a.id}
            renderItem={({ item }) => <OfertaCard anuncio={item} />}
            ItemSeparatorComponent={() => <View style={{ height: Spacing.sm }} />}
            scrollEnabled={painelAberto}
            contentContainerStyle={{ paddingBottom: Spacing.lg }}
          />
        )}
      </View>

      {/* Filtros */}
      <Modal visible={filtrosAbertos} transparent animationType="slide" onRequestClose={() => setFiltrosAbertos(false)}>
        <Pressable style={styles.fundoModal} onPress={() => setFiltrosAbertos(false)} />
        <View style={styles.folha}>
          <Text style={styles.painelTitulo}>Filtros</Text>
          <Rotulo>Distância máxima</Rotulo>
          <View style={styles.chipsWrap}>
            {RAIOS.map((r) => (
              <Chip key={r} texto={`${r} km`} ativo={raio === r} onPress={() => setRaio(r)} />
            ))}
          </View>
          <Rotulo>Tipo de negociação</Rotulo>
          <Segmentado<FiltroModo>
            valor={modo}
            onChange={setModo}
            opcoes={[
              { valor: 'todos', rotulo: 'Todos' },
              { valor: 'troca', rotulo: 'Troca' },
              { valor: 'venda', rotulo: 'Venda' },
              { valor: 'doacao', rotulo: 'Doação' },
            ]}
          />
          <View style={{ flexDirection: 'row', gap: Spacing.sm, marginTop: Spacing.sm }}>
            <Botao
              titulo="Limpar"
              variante="secundario"
              style={{ flex: 1 }}
              onPress={() => {
                setRaio(5);
                setModo('todos');
                setFrutaSel(null);
              }}
            />
            <Botao titulo="Ver resultados" style={{ flex: 1 }} onPress={() => setFiltrosAbertos(false)} />
          </View>
        </View>
      </Modal>
    </View>
  );
}

/** Marker com view customizada; só rastreia mudanças logo após montar (desempenho). */
function PinFruta({ anuncio: a, selecionado, onPress }: { anuncio: AnuncioCompleto; selecionado: boolean; onPress: () => void }) {
  const [rastrear, setRastrear] = useState(true);
  useEffect(() => {
    const t = setTimeout(() => setRastrear(false), 800);
    return () => clearTimeout(t);
  }, []);
  return (
    <Marker
      coordinate={{ latitude: a.latitude, longitude: a.longitude }}
      tracksViewChanges={rastrear}
      onPress={(e) => {
        e.stopPropagation();
        onPress();
      }}>
      <View style={[styles.pin, { borderColor: a.fruta.cor_do_pin }, selecionado && styles.pinSelecionado]}>
        <Text style={{ fontSize: 20 }}>{a.fruta.emoji}</Text>
      </View>
    </Marker>
  );
}

function regiaoPara(c: { latitude: number; longitude: number }, raioKm: number): Region {
  const delta = Math.max(0.01, (raioKm / 111) * 1.4);
  return { latitude: c.latitude, longitude: c.longitude, latitudeDelta: delta, longitudeDelta: delta };
}

const styles = StyleSheet.create({
  topo: { position: 'absolute', top: 0, left: 0, right: 0, paddingTop: Spacing.sm, gap: Spacing.sm },
  buscaLinha: { flexDirection: 'row', gap: Spacing.sm, paddingHorizontal: Spacing.lg },
  busca: {
    flex: 1,
    flexDirection: 'row',
    alignItems: 'center',
    gap: Spacing.sm,
    backgroundColor: Colors.surface,
    borderRadius: Radius.pill,
    paddingHorizontal: Spacing.lg,
    height: 48,
    ...Shadow.card,
  },
  buscaInput: { flex: 1, fontSize: 15, color: Colors.text },
  filtroBotao: {
    width: 48,
    height: 48,
    borderRadius: 24,
    backgroundColor: Colors.surface,
    alignItems: 'center',
    justifyContent: 'center',
    ...Shadow.card,
  },
  filtroBolinha: { position: 'absolute', top: 10, right: 11, width: 9, height: 9, borderRadius: 5, backgroundColor: Colors.primary },
  chips: { gap: Spacing.sm, paddingHorizontal: Spacing.lg },
  chipsWrap: { flexDirection: 'row', flexWrap: 'wrap', gap: Spacing.sm },
  pin: {
    width: 40,
    height: 40,
    borderRadius: 20,
    backgroundColor: Colors.surface,
    borderWidth: 3,
    alignItems: 'center',
    justifyContent: 'center',
  },
  pinSelecionado: { transform: [{ scale: 1.2 }] },
  balao: {
    position: 'absolute',
    top: 150,
    alignSelf: 'center',
    flexDirection: 'row',
    alignItems: 'center',
    gap: Spacing.sm,
    backgroundColor: Colors.surface,
    borderRadius: Radius.lg,
    paddingHorizontal: Spacing.lg,
    paddingVertical: Spacing.md,
    width: '80%',
    ...Shadow.card,
  },
  balaoTitulo: { fontSize: 15, fontWeight: '800', color: Colors.text },
  balaoSub: { fontSize: 13, color: Colors.textSecondary },
  localizar: {
    position: 'absolute',
    right: Spacing.lg,
    width: 46,
    height: 46,
    borderRadius: 23,
    backgroundColor: Colors.surface,
    alignItems: 'center',
    justifyContent: 'center',
    ...Shadow.card,
  },
  painel: {
    position: 'absolute',
    left: 0,
    right: 0,
    bottom: 0,
    minHeight: 170,
    backgroundColor: Colors.background,
    borderTopLeftRadius: Radius.xl,
    borderTopRightRadius: Radius.xl,
    paddingHorizontal: Spacing.lg,
    ...Shadow.card,
  },
  painelAlca: { alignItems: 'center', paddingVertical: Spacing.sm },
  alca: { width: 40, height: 5, borderRadius: 3, backgroundColor: Colors.border },
  painelCabecalho: { flexDirection: 'row', justifyContent: 'space-between', alignItems: 'baseline', marginBottom: Spacing.sm },
  painelTitulo: { fontSize: 18, fontWeight: '800', color: Colors.text },
  painelContagem: { fontSize: 13, fontWeight: '600', color: Colors.primary },
  aviso: { fontSize: 13, color: Colors.textSecondary, marginBottom: Spacing.sm },
  fundoModal: { flex: 1, backgroundColor: 'rgba(0,0,0,0.3)' },
  folha: {
    backgroundColor: Colors.background,
    padding: Spacing.xl,
    gap: Spacing.md,
    borderTopLeftRadius: Radius.xl,
    borderTopRightRadius: Radius.xl,
  },
});
