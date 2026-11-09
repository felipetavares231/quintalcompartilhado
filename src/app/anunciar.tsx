import { Ionicons } from '@expo/vector-icons';
import { Image } from 'expo-image';
import * as ImagePicker from 'expo-image-picker';
import { router, useLocalSearchParams } from 'expo-router';
import { useEffect, useState } from 'react';
import { Alert, KeyboardAvoidingView, Platform, Pressable, ScrollView, StyleSheet, Text, View } from 'react-native';
import { SafeAreaView } from 'react-native-safe-area-context';

import { Cabecalho } from '@/components/cabecalho';
import { Botao, Campo, Chip, Contador, Rotulo, Segmentado } from '@/components/ui';
import { Colors, Radius, Spacing } from '@/constants/theme';
import { useAuth } from '@/context/auth';
import { useFrutas } from '@/hooks/use-frutas';
import { coordenadasDe, enderecoDe, useLocalizacao } from '@/hooks/use-localizacao';
import type { Coords } from '@/lib/geo';
import { mensagemDeErro, supabase } from '@/lib/supabase';
import type { Modo } from '@/lib/types';
import { enviarFoto } from '@/lib/upload';

const UNIDADES = ['un.', 'kg', 'dúzia', 'cacho', 'balde'];
const MAX_FOTOS = 6;

interface FotoLocal {
  uri: string;
  mimeType?: string | null;
  base64?: string | null;
}

export default function AnunciarScreen() {
  const { id } = useLocalSearchParams<{ id?: string }>();
  const editando = !!id;
  const { session, contato, usuario } = useAuth();
  const { frutas, recarregar: recarregarFrutas } = useFrutas();
  const { coords: gps } = useLocalizacao();

  const [frutaId, setFrutaId] = useState<number | null>(null);
  const [verTodas, setVerTodas] = useState(false);
  const [novaFruta, setNovaFruta] = useState('');
  const [quantidade, setQuantidade] = useState(20);
  const [unidade, setUnidade] = useState('un.');
  const [modo, setModo] = useState<Modo>('ambos');
  const [interesses, setInteresses] = useState<number[]>([]);
  const [preco, setPreco] = useState('');
  const [descricao, setDescricao] = useState('');
  const [fotos, setFotos] = useState<FotoLocal[]>([]);
  const [local, setLocal] = useState<Coords | null>(null);
  const [endereco, setEndereco] = useState('');
  const [bairro, setBairro] = useState('');
  // texto de endereço que corresponde às coordenadas atuais; se o usuário editar o campo, geocodificamos de novo
  const [enderecoDoLocal, setEnderecoDoLocal] = useState<string | null>(null);
  const [buscandoEndereco, setBuscandoEndereco] = useState(false);
  const [salvando, setSalvando] = useState(false);

  // Redireciona visitante para login (RN01)
  useEffect(() => {
    if (!session) router.replace('/login');
  }, [session]);

  // Carrega anúncio existente (RF07)
  useEffect(() => {
    if (!id) return;
    (async () => {
      const { data } = await supabase.from('anuncios').select('*, interesses:anuncio_interesses(fruta_id)').eq('id', id).single();
      if (!data) return;
      setFrutaId(data.fruta_id);
      setQuantidade(data.quantidade);
      setUnidade(data.unidade);
      setModo(data.modo);
      setInteresses((data.interesses as { fruta_id: number }[]).map((i) => i.fruta_id));
      setPreco(data.preco_unitario != null ? String(data.preco_unitario).replace('.', ',') : '');
      setDescricao(data.descricao ?? '');
      setFotos((data.fotos as string[]).map((uri) => ({ uri })));
      setLocal({ latitude: data.latitude, longitude: data.longitude });
      setEndereco(data.endereco ?? '');
      setEnderecoDoLocal(data.endereco ?? '');
      setBairro(data.bairro ?? '');
    })();
  }, [id]);

  // Localização padrão (novo anúncio): GPS, senão o endereço do cadastro
  const localPadrao: Coords | null = editando
    ? null
    : (gps ?? (contato?.latitude != null && contato.longitude != null ? { latitude: contato.latitude, longitude: contato.longitude } : null));
  const localEfetivo = local ?? localPadrao;

  // Preenche o endereço a partir da localização padrão
  useEffect(() => {
    if (editando || local) return;
    let ativo = true;
    (async () => {
      const r = gps ? await enderecoDe(gps) : { endereco: contato?.endereco ?? '', bairro: usuario?.bairro ?? '' };
      if (!ativo) return;
      setEndereco((e) => e || r.endereco);
      setEnderecoDoLocal((d) => d ?? r.endereco);
      setBairro((b) => b || r.bairro);
    })();
    return () => {
      ativo = false;
    };
  }, [gps, contato, usuario, editando, local]);

  const usarGps = async () => {
    if (!gps) {
      Alert.alert('Localização', 'Não foi possível obter sua localização. Digite o endereço.');
      return;
    }
    setLocal(gps);
    const r = await enderecoDe(gps);
    setEndereco(r.endereco);
    setEnderecoDoLocal(r.endereco);
    setBairro(r.bairro);
  };

  /** Converte o endereço digitado em coordenadas e atualiza o local. */
  const buscarEndereco = async (): Promise<Coords | null> => {
    const texto = endereco.trim();
    if (!texto) return null;
    setBuscandoEndereco(true);
    const c = await coordenadasDe(texto);
    setBuscandoEndereco(false);
    if (!c) {
      Alert.alert('Endereço não encontrado', 'Confira o endereço e tente novamente (inclua número e cidade).');
      return null;
    }
    setLocal(c);
    setEnderecoDoLocal(texto);
    const r = await enderecoDe(c);
    if (r.bairro) setBairro(r.bairro);
    return c;
  };

  const enderecoAlterado = endereco.trim() !== '' && endereco.trim() !== (enderecoDoLocal ?? '').trim();

  const escolherFotos = async () => {
    const res = await ImagePicker.launchImageLibraryAsync({
      mediaTypes: 'images',
      allowsMultipleSelection: true,
      selectionLimit: MAX_FOTOS - fotos.length,
      quality: 0.6,
      base64: true,
    });
    if (!res.canceled) {
      setFotos([...fotos, ...res.assets.map((a) => ({ uri: a.uri, mimeType: a.mimeType, base64: a.base64 }))].slice(0, MAX_FOTOS));
    }
  };

  const tirarFoto = async () => {
    const perm = await ImagePicker.requestCameraPermissionsAsync();
    if (!perm.granted) return;
    const res = await ImagePicker.launchCameraAsync({ quality: 0.6, base64: true });
    if (!res.canceled) setFotos([...fotos, { uri: res.assets[0].uri, mimeType: res.assets[0].mimeType, base64: res.assets[0].base64 }].slice(0, MAX_FOTOS));
  };

  const alternarInteresse = (fid: number) =>
    setInteresses((atual) => (atual.includes(fid) ? atual.filter((x) => x !== fid) : [...atual, fid]));

  const adicionarFruta = async () => {
    const nome = novaFruta.trim();
    if (nome.length < 2) return;
    const nomeFmt = nome[0].toUpperCase() + nome.slice(1).toLowerCase();
    const existente = frutas.find((f) => f.nome.toLowerCase() === nomeFmt.toLowerCase());
    if (existente) {
      setFrutaId(existente.id);
      setNovaFruta('');
      return;
    }
    const { data, error } = await supabase.from('frutas').insert({ nome: nomeFmt }).select().single();
    if (error) {
      Alert.alert('Erro', mensagemDeErro(error));
      return;
    }
    await recarregarFrutas();
    setFrutaId(data.id);
    setNovaFruta('');
  };

  const vende = modo === 'venda' || modo === 'ambos';
  const troca = modo === 'troca' || modo === 'ambos';

  const publicar = async () => {
    // RN02 — campos obrigatórios
    if (!frutaId) return Alert.alert('Falta a fruta', 'Escolha qual fruta você tem no quintal.');
    // Endereço digitado e ainda não buscado: geocodifica agora para não publicar na posição antiga
    let coordenadas = localEfetivo;
    if (enderecoAlterado) {
      coordenadas = await buscarEndereco();
      if (!coordenadas) return;
    }
    if (!coordenadas) return Alert.alert('Falta a localização', 'Use sua localização atual ou busque um endereço.');
    const precoNum = preco ? Number(preco.replace(',', '.')) : null;
    if (vende && (precoNum == null || Number.isNaN(precoNum) || precoNum < 0)) {
      return Alert.alert('Preço', 'Informe um preço válido por unidade.');
    }

    setSalvando(true);
    try {
      const urls = await Promise.all(fotos.map((f) => enviarFoto(f, session!.user.id)));
      const dados = {
        fruta_id: frutaId,
        quantidade,
        unidade,
        modo,
        preco_unitario: vende ? precoNum : null,
        descricao: descricao.trim() || null,
        fotos: urls,
        endereco: endereco.trim() || null,
        bairro: bairro.trim() || null,
        latitude: coordenadas.latitude,
        longitude: coordenadas.longitude,
        ...(editando ? {} : { status: 'disponivel' }),
      };

      let anuncioId = id;
      if (editando) {
        const { error } = await supabase.from('anuncios').update(dados).eq('id', id);
        if (error) throw error;
        await supabase.from('anuncio_interesses').delete().eq('anuncio_id', id);
      } else {
        const { data, error } = await supabase.from('anuncios').insert(dados).select('id').single();
        if (error) throw error;
        anuncioId = data.id;
      }

      const listaInteresses = troca ? interesses : [];
      if (listaInteresses.length) {
        const { error } = await supabase
          .from('anuncio_interesses')
          .insert(listaInteresses.map((fruta_id) => ({ anuncio_id: anuncioId, fruta_id })));
        if (error) throw error;
      }

      router.back();
      if (!editando) router.push(`/oferta/${anuncioId}`);
    } catch (e) {
      Alert.alert('Não foi possível publicar', mensagemDeErro(e));
    } finally {
      setSalvando(false);
    }
  };

  const frutasVisiveis = verTodas ? frutas : frutas.slice(0, 7);

  return (
    <SafeAreaView style={{ flex: 1 }} edges={['top', 'bottom']}>
      <Cabecalho fechar titulo={editando ? 'Editar anúncio' : 'Anunciar fruta'} subtitulo="Seu quintal aparece no mapa do bairro" />
      <KeyboardAvoidingView style={{ flex: 1 }} behavior={Platform.OS === 'ios' ? 'padding' : undefined}>
        <ScrollView contentContainerStyle={styles.conteudo} keyboardShouldPersistTaps="handled">
          <Rotulo>O que tem no seu quintal?</Rotulo>
          <View style={styles.grade}>
            {frutasVisiveis.map((f) => {
              const ativo = frutaId === f.id;
              return (
                <Pressable key={f.id} onPress={() => setFrutaId(f.id)} style={[styles.frutaBotao, ativo && styles.frutaAtiva]}>
                  <Text style={{ fontSize: 26 }}>{f.emoji}</Text>
                  <Text style={[styles.frutaNome, ativo && { color: Colors.primaryDark }]} numberOfLines={1}>
                    {f.nome}
                  </Text>
                </Pressable>
              );
            })}
            {!verTodas && (
              <Pressable onPress={() => setVerTodas(true)} style={styles.frutaBotao}>
                <Ionicons name="add" size={26} color={Colors.textSecondary} />
                <Text style={styles.frutaNome}>Outro</Text>
              </Pressable>
            )}
          </View>
          {verTodas && (
            <View style={styles.linha}>
              <View style={{ flex: 1 }}>
                <Campo placeholder="Não achou? Digite o nome da fruta" value={novaFruta} onChangeText={setNovaFruta} />
              </View>
              <Botao titulo="Adicionar" variante="secundario" onPress={adicionarFruta} />
            </View>
          )}

          <View style={[styles.linha, { justifyContent: 'space-between' }]}>
            <Rotulo>Quantidade</Rotulo>
            <Contador valor={quantidade} onChange={setQuantidade} min={1} max={100000} sufixo={unidade} />
          </View>
          <ScrollView horizontal showsHorizontalScrollIndicator={false} contentContainerStyle={{ gap: Spacing.sm }}>
            {UNIDADES.map((u) => (
              <Chip key={u} texto={u} ativo={unidade === u} onPress={() => setUnidade(u)} />
            ))}
          </ScrollView>

          <Rotulo>Como quer negociar?</Rotulo>
          <Segmentado<Modo>
            valor={modo}
            onChange={setModo}
            opcoes={[
              { valor: 'troca', rotulo: 'Trocar' },
              { valor: 'venda', rotulo: 'Vender' },
              { valor: 'ambos', rotulo: 'Os dois' },
              { valor: 'doacao', rotulo: 'Doar' },
            ]}
          />

          {troca && (
            <>
              <Rotulo>O que aceita em troca?</Rotulo>
              <View style={styles.chips}>
                {frutas
                  .filter((f) => f.id !== frutaId)
                  .map((f) => (
                    <Chip key={f.id} texto={f.nome} ativo={interesses.includes(f.id)} onPress={() => alternarInteresse(f.id)} />
                  ))}
                <Chip texto="Qualquer fruta" ativo={interesses.length === 0} onPress={() => setInteresses([])} />
              </View>
            </>
          )}

          {vende && (
            <View style={[styles.linha, { justifyContent: 'space-between' }]}>
              <Rotulo>Preço, se vender</Rotulo>
              <View style={styles.preco}>
                <Text style={styles.precoPrefixo}>R$</Text>
                <Campo value={preco} onChangeText={setPreco} placeholder="0,50" keyboardType="decimal-pad" style={styles.precoInput} />
                <Text style={styles.precoPrefixo}>/ {unidade}</Text>
              </View>
            </View>
          )}

          <Rotulo>Fotos da planta ou dos frutos</Rotulo>
          <ScrollView horizontal showsHorizontalScrollIndicator={false} contentContainerStyle={{ gap: Spacing.sm }}>
            {fotos.map((f) => (
              <View key={f.uri}>
                <Image source={{ uri: f.uri }} style={styles.foto} contentFit="cover" />
                <Pressable style={styles.fotoRemover} onPress={() => setFotos(fotos.filter((x) => x.uri !== f.uri))} hitSlop={6}>
                  <Ionicons name="close" size={14} color={Colors.white} />
                </Pressable>
              </View>
            ))}
            {fotos.length < MAX_FOTOS && (
              <>
                <Pressable style={[styles.foto, styles.fotoAdd]} onPress={escolherFotos}>
                  <Ionicons name="images-outline" size={24} color={Colors.textSecondary} />
                  <Text style={styles.fotoAddTexto}>Galeria</Text>
                </Pressable>
                <Pressable style={[styles.foto, styles.fotoAdd]} onPress={tirarFoto}>
                  <Ionicons name="camera-outline" size={24} color={Colors.textSecondary} />
                  <Text style={styles.fotoAddTexto}>Câmera</Text>
                </Pressable>
              </>
            )}
          </ScrollView>

          <Campo
            rotulo="Descrição e observações"
            placeholder="Ex.: colhidas hoje de manhã, sem agrotóxico. Pode buscar no portão."
            value={descricao}
            onChangeText={setDescricao}
            multiline
            maxLength={1000}
          />

          <Rotulo>Localização</Rotulo>
          <View style={styles.linha}>
            <View style={{ flex: 1 }}>
              <Campo placeholder="Rua, número, bairro, cidade" value={endereco} onChangeText={setEndereco} onSubmitEditing={buscarEndereco} returnKeyType="search" />
            </View>
            <Botao titulo="" icone="search" variante="secundario" onPress={buscarEndereco} carregando={buscandoEndereco} style={{ paddingHorizontal: 16 }} />
          </View>
          <Botao titulo="Usar minha localização atual" icone="locate" variante="texto" onPress={usarGps} />
          <Text style={styles.meta}>
            {enderecoAlterado
              ? 'Endereço alterado — toque na lupa (ou publique) para localizá-lo no mapa.'
              : localEfetivo
                ? '✓ Localização definida. No mapa aparece uma posição aproximada (~100 m) para proteger sua privacidade.'
                : 'Defina a localização para aparecer no mapa.'}
          </Text>
        </ScrollView>

        <View style={styles.rodape}>
          <Botao titulo={editando ? 'Salvar alterações' : 'Publicar no mapa'} icone="location" onPress={publicar} carregando={salvando} />
        </View>
      </KeyboardAvoidingView>
    </SafeAreaView>
  );
}

const styles = StyleSheet.create({
  conteudo: { padding: Spacing.lg, gap: Spacing.md, paddingBottom: Spacing.xl },
  linha: { flexDirection: 'row', alignItems: 'center', gap: Spacing.sm },
  grade: { flexDirection: 'row', flexWrap: 'wrap', gap: Spacing.sm },
  frutaBotao: {
    width: '23%',
    aspectRatio: 1,
    borderRadius: Radius.lg,
    backgroundColor: Colors.surface,
    borderWidth: 1.5,
    borderColor: Colors.border,
    alignItems: 'center',
    justifyContent: 'center',
    gap: 4,
  },
  frutaAtiva: { borderColor: Colors.primary, backgroundColor: Colors.primarySoft },
  frutaNome: { fontSize: 12, fontWeight: '600', color: Colors.text },
  chips: { flexDirection: 'row', flexWrap: 'wrap', gap: Spacing.sm },
  preco: { flexDirection: 'row', alignItems: 'center', gap: 6 },
  precoPrefixo: { fontSize: 14, color: Colors.textSecondary, fontWeight: '600' },
  precoInput: { width: 80, textAlign: 'center', paddingHorizontal: 8 },
  foto: { width: 84, height: 84, borderRadius: Radius.md },
  fotoAdd: { backgroundColor: Colors.surface, borderWidth: 1.5, borderStyle: 'dashed', borderColor: Colors.border, alignItems: 'center', justifyContent: 'center', gap: 2 },
  fotoAddTexto: { fontSize: 11, color: Colors.textSecondary },
  fotoRemover: { position: 'absolute', top: 4, right: 4, width: 22, height: 22, borderRadius: 11, backgroundColor: 'rgba(0,0,0,0.6)', alignItems: 'center', justifyContent: 'center' },
  meta: { fontSize: 12, color: Colors.textSecondary },
  rodape: { padding: Spacing.lg, borderTopWidth: 1, borderTopColor: Colors.border },
});
