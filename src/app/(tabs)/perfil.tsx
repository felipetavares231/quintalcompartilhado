import { router, useFocusEffect } from 'expo-router';
import { useCallback, useState } from 'react';
import { Alert, ScrollView, StyleSheet, Text, View } from 'react-native';
import { SafeAreaView } from 'react-native-safe-area-context';

import { OfertaCard } from '@/components/oferta-card';
import { Avatar, Botao, Campo, Cartao, Estrelas, Rotulo, Segmentado, Selo, Titulo } from '@/components/ui';
import { Colors, Spacing } from '@/constants/theme';
import { useAuth } from '@/context/auth';
import { coordenadasDe } from '@/hooks/use-localizacao';
import { soDigitos } from '@/lib/format';
import { mensagemDeErro, supabase } from '@/lib/supabase';
import { ANUNCIO_SELECT, type AnuncioCompleto } from '@/lib/types';

type Aba = 'ofertas' | 'favoritos';

export default function PerfilScreen() {
  const { session, usuario, contato, sair, recarregarPerfil } = useAuth();
  const [ofertas, setOfertas] = useState<AnuncioCompleto[]>([]);
  const [favoritos, setFavoritos] = useState<AnuncioCompleto[]>([]);
  const [aba, setAba] = useState<Aba>('ofertas');
  const [editando, setEditando] = useState(false);
  const [form, setForm] = useState({ nome: '', telefone: '', endereco: '', bairro: '' });
  const [salvando, setSalvando] = useState(false);

  const carregar = useCallback(async () => {
    if (!session) return;
    const [o, f] = await Promise.all([
      supabase.from('anuncios').select(ANUNCIO_SELECT).eq('usuario_id', session.user.id).order('created_at', { ascending: false }),
      supabase.from('favoritos').select(`anuncio:anuncios(${ANUNCIO_SELECT})`).order('created_at', { ascending: false }),
    ]);
    setOfertas((o.data as unknown as AnuncioCompleto[]) ?? []);
    setFavoritos(((f.data as unknown as { anuncio: AnuncioCompleto | null }[]) ?? []).map((x) => x.anuncio).filter((a): a is AnuncioCompleto => !!a));
  }, [session]);

  useFocusEffect(
    useCallback(() => {
      carregar();
    }, [carregar])
  );

  if (!session || !usuario) {
    return (
      <SafeAreaView style={{ flex: 1 }}>
        <ScrollView contentContainerStyle={styles.conteudo}>
          <Text style={{ fontSize: 64, textAlign: 'center' }}>🌳</Text>
          <Titulo style={{ textAlign: 'center' }}>QuintalCompartilhado</Titulo>
          <Text style={styles.sobre}>
            Muitas frutas de quintal estragam no pé. Aqui você encontra fruteiras perto de você, troca, compra ou recebe doações de vizinhos — menos
            desperdício e fruta fresca por um preço justo.
          </Text>
          <Botao titulo="Entrar" onPress={() => router.push('/login')} />
          <Botao titulo="Criar conta" variante="secundario" onPress={() => router.push('/cadastro')} />
        </ScrollView>
      </SafeAreaView>
    );
  }

  const iniciarEdicao = () => {
    setForm({
      nome: usuario.nome,
      telefone: contato?.telefone ?? '',
      endereco: contato?.endereco ?? '',
      bairro: usuario.bairro ?? '',
    });
    setEditando(true);
  };

  const salvar = async () => {
    if (form.nome.trim().length < 2) return Alert.alert('Nome', 'Informe seu nome.');
    const tel = soDigitos(form.telefone);
    if (tel && (tel.length < 10 || tel.length > 13)) return Alert.alert('WhatsApp', 'Informe DDD + número.');
    setSalvando(true);
    try {
      const coords = form.endereco.trim() && form.endereco !== contato?.endereco ? await coordenadasDe(form.endereco) : null;
      const r1 = await supabase.from('usuarios').update({ nome: form.nome.trim(), bairro: form.bairro.trim() || null }).eq('id', usuario.id);
      if (r1.error) throw r1.error;
      const r2 = await supabase
        .from('usuarios_contato')
        .update({
          telefone: tel || null,
          endereco: form.endereco.trim() || null,
          ...(coords ? { latitude: coords.latitude, longitude: coords.longitude } : {}),
        })
        .eq('id', usuario.id);
      if (r2.error) throw r2.error;
      await recarregarPerfil();
      setEditando(false);
    } catch (e) {
      Alert.alert('Erro', mensagemDeErro(e));
    } finally {
      setSalvando(false);
    }
  };

  const lista = aba === 'ofertas' ? ofertas : favoritos;

  return (
    <SafeAreaView style={{ flex: 1 }} edges={['top']}>
      <ScrollView contentContainerStyle={styles.conteudo}>
        <View style={styles.topo}>
          <Avatar nome={usuario.nome} tamanho={72} />
          <Titulo>{usuario.nome}</Titulo>
          <Text style={styles.meta}>{[usuario.bairro, contato?.email].filter(Boolean).join(' · ')}</Text>
          <View style={styles.linha}>
            <Estrelas nota={Number(usuario.nota_media)} />
            <Text style={styles.meta}>
              {usuario.total_avaliacoes > 0 ? `${Number(usuario.nota_media).toFixed(1).replace('.', ',')} (${usuario.total_avaliacoes})` : 'Sem avaliações'} ·{' '}
              {usuario.total_trocas} trocas
            </Text>
          </View>
          {usuario.is_admin && <Selo texto="Administrador" tom="amarelo" />}
        </View>

        {editando ? (
          <Cartao style={{ gap: Spacing.md }}>
            <Campo rotulo="Nome" value={form.nome} onChangeText={(nome) => setForm({ ...form, nome })} />
            <Campo rotulo="WhatsApp (com DDD)" value={form.telefone} onChangeText={(telefone) => setForm({ ...form, telefone })} keyboardType="phone-pad" />
            <Campo rotulo="Endereço" value={form.endereco} onChangeText={(endereco) => setForm({ ...form, endereco })} />
            <Campo rotulo="Bairro" value={form.bairro} onChangeText={(bairro) => setForm({ ...form, bairro })} />
            <View style={styles.linha}>
              <Botao titulo="Cancelar" variante="secundario" style={{ flex: 1 }} onPress={() => setEditando(false)} />
              <Botao titulo="Salvar" style={{ flex: 1 }} onPress={salvar} carregando={salvando} />
            </View>
          </Cartao>
        ) : (
          <View style={styles.linha}>
            <Botao titulo="Editar perfil" icone="create-outline" variante="secundario" style={{ flex: 1 }} onPress={iniciarEdicao} />
            <Botao
              titulo="Sair"
              icone="log-out-outline"
              variante="perigo"
              onPress={() =>
                Alert.alert('Sair da conta?', '', [
                  { text: 'Cancelar', style: 'cancel' },
                  { text: 'Sair', style: 'destructive', onPress: sair },
                ])
              }
            />
          </View>
        )}

        {!contato?.telefone && !editando && (
          <Cartao style={{ backgroundColor: Colors.warningSoft, borderColor: Colors.warningSoft }}>
            <Text style={{ color: Colors.warning, fontWeight: '600' }}>Cadastre seu WhatsApp para que vizinhos possam falar com você.</Text>
          </Cartao>
        )}

        <Segmentado<Aba>
          valor={aba}
          onChange={setAba}
          opcoes={[
            { valor: 'ofertas', rotulo: `Minhas ofertas (${ofertas.length})` },
            { valor: 'favoritos', rotulo: `Favoritos (${favoritos.length})` },
          ]}
        />

        {lista.length === 0 ? (
          <View style={{ alignItems: 'center', gap: Spacing.md, paddingVertical: Spacing.xl }}>
            <Text style={styles.meta}>{aba === 'ofertas' ? 'Você ainda não anunciou nenhuma fruta.' : 'Nenhum favorito ainda.'}</Text>
            {aba === 'ofertas' && <Botao titulo="Anunciar fruta" icone="add" onPress={() => router.push('/anunciar')} />}
          </View>
        ) : (
          lista.map((a) => (
            <View key={a.id} style={{ gap: 4 }}>
              {a.status !== 'disponivel' && <Rotulo>Indisponível</Rotulo>}
              <View style={a.status !== 'disponivel' && { opacity: 0.6 }}>
                <OfertaCard anuncio={a} />
              </View>
            </View>
          ))
        )}
      </ScrollView>
    </SafeAreaView>
  );
}

const styles = StyleSheet.create({
  conteudo: { padding: Spacing.lg, gap: Spacing.md, paddingBottom: Spacing.xl },
  topo: { alignItems: 'center', gap: Spacing.xs, marginBottom: Spacing.sm },
  linha: { flexDirection: 'row', alignItems: 'center', gap: Spacing.sm },
  meta: { fontSize: 13, color: Colors.textSecondary },
  sobre: { fontSize: 15, color: Colors.textSecondary, textAlign: 'center', lineHeight: 22, marginBottom: Spacing.lg },
});
