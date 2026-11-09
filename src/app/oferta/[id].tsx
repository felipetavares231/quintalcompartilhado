import { Ionicons } from '@expo/vector-icons';
import { Image } from 'expo-image';
import { router, useFocusEffect, useLocalSearchParams } from 'expo-router';
import { useCallback, useMemo, useState } from 'react';
import { Alert, Dimensions, FlatList, ScrollView, StyleSheet, Text, View } from 'react-native';
import { SafeAreaView } from 'react-native-safe-area-context';

import { seloDoModo } from '@/components/oferta-card';
import { Avatar, Botao, BotaoIcone, Carregando, Cartao, Chip, Estrelas, FrutaIcone, Rotulo, Selo, Vazio } from '@/components/ui';
import { Colors, Radius, Spacing } from '@/constants/theme';
import { useAuth } from '@/context/auth';
import { useLocalizacao } from '@/hooks/use-localizacao';
import { abrirWhatsApp, atualizadoHaMenosDe, formatarPreco, quantidadeFruta, tempoRelativo } from '@/lib/format';
import { distanciaKm, formatarDistancia } from '@/lib/geo';
import { mensagemDeErro, supabase } from '@/lib/supabase';
import { ANUNCIO_SELECT, type Anuncio, type AnuncioCompleto } from '@/lib/types';

const LARGURA = Dimensions.get('window').width;

export default function OfertaScreen() {
  const { id } = useLocalSearchParams<{ id: string }>();
  const { session, usuario } = useAuth();
  const { coords } = useLocalizacao();
  const [anuncio, setAnuncio] = useState<AnuncioCompleto | null>(null);
  const [meusAnuncios, setMeusAnuncios] = useState<Anuncio[]>([]);
  const [favorito, setFavorito] = useState(false);
  const [carregando, setCarregando] = useState(true);
  const [ocupado, setOcupado] = useState(false);
  const [erro, setErro] = useState<string | null>(null);

  const meuId = session?.user.id;
  const souDono = !!anuncio && anuncio.usuario_id === meuId;

  const carregar = useCallback(async () => {
    const { data, error } = await supabase.from('anuncios').select(ANUNCIO_SELECT).eq('id', id).maybeSingle();
    setErro(error ? mensagemDeErro(error) : null);
    setAnuncio(data as unknown as AnuncioCompleto | null);
    if (meuId) {
      const [meus, fav] = await Promise.all([
        supabase.from('anuncios').select('*').eq('usuario_id', meuId).eq('status', 'disponivel'),
        supabase.from('favoritos').select('anuncio_id').eq('anuncio_id', id).maybeSingle(),
      ]);
      setMeusAnuncios((meus.data as Anuncio[]) ?? []);
      setFavorito(!!fav.data);
    }
    setCarregando(false);
  }, [id, meuId]);

  useFocusEffect(
    useCallback(() => {
      carregar();
    }, [carregar])
  );

  // "Troca perfeita": eu tenho anunciada alguma fruta que esta pessoa procura
  const trocaPerfeita = useMemo(() => {
    if (!anuncio || souDono) return null;
    const procura = new Set(anuncio.interesses.map((i) => i.fruta.id));
    return meusAnuncios.find((m) => procura.has(m.fruta_id)) ?? null;
  }, [anuncio, meusAnuncios, souDono]);

  if (carregando) return <Carregando />;
  if (!anuncio)
    return (
      <SafeAreaView style={{ flex: 1 }}>
        <Vazio
          titulo={erro ? 'Não foi possível carregar a oferta' : 'Oferta não encontrada'}
          texto={erro ?? 'Ela pode ter sido removida.'}
          acao={<Botao titulo="Voltar" onPress={() => router.back()} />} />
      </SafeAreaView>
    );

  const dist = coords ? distanciaKm(coords, anuncio) : undefined;
  const fresquinho = atualizadoHaMenosDe(anuncio.updated_at, 3);
  const indisponivel = anuncio.status !== 'disponivel';
  const tipoAcao = anuncio.modo === 'doacao' ? 'Pedir doação' : anuncio.modo === 'venda' ? 'Quero comprar' : 'Propor troca';
  const nomeTrocaPerfeita = trocaPerfeita
    ? anuncio.interesses.find((i) => i.fruta.id === trocaPerfeita.fruta_id)?.fruta.nome.toLowerCase()
    : '';

  const exigirLogin = () => {
    if (session) return true;
    Alert.alert('Entre para continuar', 'Você precisa de uma conta para negociar.', [
      { text: 'Agora não', style: 'cancel' },
      { text: 'Entrar', onPress: () => router.push('/login') },
    ]);
    return false;
  };

  const alternarFavorito = async () => {
    if (!exigirLogin()) return;
    setFavorito(!favorito);
    const q = favorito
      ? supabase.from('favoritos').delete().eq('anuncio_id', anuncio.id).eq('usuario_id', meuId!)
      : supabase.from('favoritos').insert({ anuncio_id: anuncio.id });
    const { error } = await q;
    if (error) setFavorito(favorito);
  };

  const contatoWhatsApp = async () => {
    if (!exigirLogin()) return;
    const { data, error } = await supabase.rpc('contato_anunciante', { p_anuncio: anuncio.id });
    if (error || !data) {
      Alert.alert('Contato indisponível', 'Este anunciante não cadastrou WhatsApp. Envie uma proposta pelo app.');
      return;
    }
    await abrirWhatsApp(
      data as string,
      `Olá, ${anuncio.usuario.nome}! Vi no QuintalCompartilhado que você tem ${quantidadeFruta(anuncio.quantidade, anuncio.unidade, anuncio.fruta.nome)}. Ainda está disponível?`
    );
  };

  const alterarStatus = async (status: 'disponivel' | 'indisponivel') => {
    setOcupado(true);
    const { error } = await supabase.from('anuncios').update({ status }).eq('id', anuncio.id);
    setOcupado(false);
    if (error) Alert.alert('Erro', mensagemDeErro(error));
    else carregar();
  };

  const excluir = () =>
    Alert.alert('Excluir oferta?', 'Essa ação não pode ser desfeita.', [
      { text: 'Cancelar', style: 'cancel' },
      {
        text: 'Excluir',
        style: 'destructive',
        onPress: async () => {
          const { error } = await supabase.from('anuncios').delete().eq('id', anuncio.id);
          if (error) Alert.alert('Erro', mensagemDeErro(error));
          else router.back();
        },
      },
    ]);

  return (
    <View style={{ flex: 1, backgroundColor: Colors.background }}>
      <ScrollView contentContainerStyle={{ paddingBottom: 120 }}>
        {/* Fotos */}
        <View style={styles.fotos}>
          {anuncio.fotos.length ? (
            <FlatList
              data={anuncio.fotos}
              horizontal
              pagingEnabled
              showsHorizontalScrollIndicator={false}
              keyExtractor={(u) => u}
              renderItem={({ item }) => <Image source={{ uri: item }} style={{ width: LARGURA, height: 260 }} contentFit="cover" />}
            />
          ) : (
            <View style={styles.semFoto}>
              <Text style={{ fontSize: 80 }}>{anuncio.fruta.emoji}</Text>
              <Text style={styles.semFotoTexto}>🏡 Quintal de {anuncio.usuario.nome.split(' ')[0]}</Text>
            </View>
          )}
          <SafeAreaView edges={['top']} style={styles.fotosTopo}>
            <BotaoIcone icone="chevron-back" onPress={() => router.back()} />
            {!souDono && (
              <BotaoIcone icone={favorito ? 'heart' : 'heart-outline'} cor={favorito ? Colors.danger : Colors.text} onPress={alternarFavorito} />
            )}
          </SafeAreaView>
          {anuncio.fotos.length > 0 && (
            <View style={styles.fotoSelo}>
              <Text style={styles.fotoSeloTexto}>Foto do quintal · {anuncio.fotos.length}</Text>
            </View>
          )}
        </View>

        <View style={styles.conteudo}>
          {/* Anunciante */}
          <View style={styles.linha}>
            <Avatar nome={anuncio.usuario.nome} tamanho={48} />
            <View style={{ flex: 1 }}>
              <View style={[styles.linha, { gap: 4 }]}>
                <Text style={styles.nome}>{anuncio.usuario.nome}</Text>
                {anuncio.usuario.total_avaliacoes > 0 && <Ionicons name="checkmark-circle" size={16} color={Colors.primary} />}
              </View>
              <View style={[styles.linha, { gap: 6 }]}>
                {anuncio.usuario.total_avaliacoes > 0 ? (
                  <>
                    <Estrelas nota={Number(anuncio.usuario.nota_media)} tamanho={12} />
                    <Text style={styles.meta}>
                      {Number(anuncio.usuario.nota_media).toFixed(1).replace('.', ',')} · {anuncio.usuario.total_trocas} trocas no bairro
                    </Text>
                  </>
                ) : (
                  <Text style={styles.meta}>Novo no bairro</Text>
                )}
              </View>
            </View>
            {seloDoModo(anuncio)}
          </View>

          <View style={[styles.linha, { gap: 6 }]}>
            <Ionicons name="location-outline" size={16} color={Colors.textSecondary} />
            <Text style={styles.meta}>
              {[dist != null ? `${formatarDistancia(dist)} de você` : null, anuncio.endereco ?? anuncio.bairro].filter(Boolean).join(' · ')}
            </Text>
          </View>

          {indisponivel && (
            <Cartao style={{ backgroundColor: Colors.warningSoft, borderColor: Colors.warningSoft }}>
              <Text style={{ color: Colors.warning, fontWeight: '700' }}>Esta oferta está indisponível no momento.</Text>
            </Cartao>
          )}

          {trocaPerfeita && (
            <Cartao style={styles.perfeita}>
              <Ionicons name="checkmark-circle" size={22} color={Colors.primary} />
              <View style={{ flex: 1 }}>
                <Text style={{ fontWeight: '800', color: Colors.primaryDark }}>Troca perfeita!</Text>
                <Text style={{ color: Colors.primaryDark, fontSize: 13 }}>
                  {anuncio.usuario.nome.split(' ')[0]} procura {nomeTrocaPerfeita} — você anunciou {trocaPerfeita.quantidade}.
                </Text>
              </View>
            </Cartao>
          )}

          {/* O que tem */}
          <Rotulo>Tem no quintal</Rotulo>
          <Cartao style={[styles.linha, { gap: Spacing.md }]}>
            <FrutaIcone fruta={anuncio.fruta} tamanho={48} />
            <View style={{ flex: 1 }}>
              <Text style={styles.qtd}>{quantidadeFruta(anuncio.quantidade, anuncio.unidade, anuncio.fruta.nome)}</Text>
              <Text style={styles.meta}>Atualizado {tempoRelativo(anuncio.updated_at)}</Text>
            </View>
            {fresquinho && !indisponivel && <Selo texto="Fresquinhas" tom="amarelo" />}
          </Cartao>

          {anuncio.descricao ? <Text style={styles.descricao}>{anuncio.descricao}</Text> : null}

          {/* O que procura */}
          {anuncio.interesses.length > 0 && (anuncio.modo === 'troca' || anuncio.modo === 'ambos') && (
            <>
              <Rotulo>Procura em troca</Rotulo>
              <View style={styles.chips}>
                {anuncio.interesses.map((i) => (
                  <Chip key={i.fruta.id} texto={i.fruta.nome} icone={<Text>{i.fruta.emoji}</Text>} />
                ))}
              </View>
            </>
          )}

          {anuncio.preco_unitario != null && (anuncio.modo === 'venda' || anuncio.modo === 'ambos') && (
            <View style={[styles.linha, { gap: 6 }]}>
              <Ionicons name="pricetag-outline" size={16} color={Colors.primary} />
              <Text style={{ color: Colors.primary, fontWeight: '700' }}>
                {anuncio.modo === 'ambos' ? 'Também vende' : 'Vende'}: {formatarPreco(anuncio.preco_unitario)} / {anuncio.unidade}
              </Text>
            </View>
          )}

          <Text style={styles.aviso}>
            A negociação, retirada e entrega são combinadas diretamente entre vizinhos. O anunciante é responsável pelas informações publicadas.
          </Text>
        </View>
      </ScrollView>

      {/* Ações */}
      <SafeAreaView edges={['bottom']} style={styles.rodape}>
        {souDono ? (
          <>
            <Botao titulo="Editar" icone="create-outline" style={{ flex: 1 }} onPress={() => router.push({ pathname: '/anunciar', params: { id: anuncio.id } })} />
            <BotaoIcone
              icone={indisponivel ? 'eye-outline' : 'eye-off-outline'}
              onPress={() => alterarStatus(indisponivel ? 'disponivel' : 'indisponivel')}
              style={styles.acaoRedonda}
            />
            <BotaoIcone icone="trash-outline" cor={Colors.danger} onPress={excluir} style={styles.acaoRedonda} />
          </>
        ) : (
          <>
            <Botao
              titulo={tipoAcao}
              icone="swap-horizontal"
              style={{ flex: 1 }}
              desabilitado={indisponivel || ocupado}
              onPress={() => exigirLogin() && router.push(`/proposta/${anuncio.id}`)}
            />
            <BotaoIcone icone="logo-whatsapp" cor={Colors.primary} onPress={contatoWhatsApp} style={styles.acaoRedonda} />
            {usuario?.is_admin && <BotaoIcone icone="shield-outline" cor={Colors.danger} onPress={excluir} style={styles.acaoRedonda} />}
          </>
        )}
      </SafeAreaView>
    </View>
  );
}

const styles = StyleSheet.create({
  fotos: { height: 260, backgroundColor: Colors.primarySoft },
  semFoto: { flex: 1, alignItems: 'center', justifyContent: 'center', gap: Spacing.sm },
  semFotoTexto: { color: Colors.primaryDark, fontWeight: '600' },
  fotosTopo: { position: 'absolute', left: 0, right: 0, top: 0, flexDirection: 'row', justifyContent: 'space-between', padding: Spacing.lg },
  fotoSelo: { position: 'absolute', right: Spacing.lg, bottom: Spacing.md, backgroundColor: 'rgba(0,0,0,0.55)', paddingHorizontal: 10, paddingVertical: 4, borderRadius: Radius.pill },
  fotoSeloTexto: { color: Colors.white, fontSize: 12, fontWeight: '600' },
  conteudo: { padding: Spacing.lg, gap: Spacing.md },
  linha: { flexDirection: 'row', alignItems: 'center', gap: Spacing.md },
  nome: { fontSize: 20, fontWeight: '800', color: Colors.text },
  meta: { fontSize: 13, color: Colors.textSecondary },
  qtd: { fontSize: 17, fontWeight: '800', color: Colors.text },
  descricao: { fontSize: 15, color: Colors.text, lineHeight: 22 },
  perfeita: { flexDirection: 'row', alignItems: 'center', gap: Spacing.md, backgroundColor: Colors.primarySoft, borderColor: Colors.primarySoft },
  chips: { flexDirection: 'row', flexWrap: 'wrap', gap: Spacing.sm },
  aviso: { fontSize: 12, color: Colors.textMuted, marginTop: Spacing.md },
  rodape: {
    position: 'absolute',
    left: 0,
    right: 0,
    bottom: 0,
    flexDirection: 'row',
    alignItems: 'center',
    gap: Spacing.sm,
    paddingHorizontal: Spacing.lg,
    paddingTop: Spacing.md,
    paddingBottom: Spacing.md,
    backgroundColor: Colors.background,
    borderTopWidth: 1,
    borderTopColor: Colors.border,
  },
  acaoRedonda: { width: 50, height: 50, borderRadius: 25 },
});
