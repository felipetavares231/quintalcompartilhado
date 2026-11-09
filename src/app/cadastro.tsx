import { router } from 'expo-router';
import { useState } from 'react';
import { Alert, KeyboardAvoidingView, Platform, ScrollView, StyleSheet, Text } from 'react-native';
import { SafeAreaView } from 'react-native-safe-area-context';

import { Cabecalho } from '@/components/cabecalho';
import { Botao, Campo } from '@/components/ui';
import { Colors, Spacing } from '@/constants/theme';
import { coordenadasDe, enderecoDe, useLocalizacao } from '@/hooks/use-localizacao';
import { soDigitos } from '@/lib/format';
import { mensagemDeErro, supabase } from '@/lib/supabase';

const EMAIL_RE = /^[^\s@]+@[^\s@]+\.[^\s@]+$/;

export default function CadastroScreen() {
  const { coords } = useLocalizacao();
  const [nome, setNome] = useState('');
  const [email, setEmail] = useState('');
  const [senha, setSenha] = useState('');
  const [telefone, setTelefone] = useState('');
  const [endereco, setEndereco] = useState('');
  const [bairro, setBairro] = useState('');
  const [erros, setErros] = useState<Record<string, string>>({});
  const [carregando, setCarregando] = useState(false);

  const preencherComGps = async () => {
    if (!coords) return Alert.alert('Localização indisponível', 'Digite seu endereço manualmente.');
    const r = await enderecoDe(coords);
    setEndereco(r.endereco);
    setBairro(r.bairro);
  };

  const validar = () => {
    const e: Record<string, string> = {};
    if (nome.trim().length < 2) e.nome = 'Informe seu nome.';
    if (!EMAIL_RE.test(email.trim())) e.email = 'E-mail inválido.';
    if (senha.length < 6) e.senha = 'Mínimo de 6 caracteres.';
    const tel = soDigitos(telefone);
    if (tel.length < 10 || tel.length > 13) e.telefone = 'Informe DDD + número.';
    if (!endereco.trim()) e.endereco = 'Informe seu endereço.';
    setErros(e);
    return Object.keys(e).length === 0;
  };

  const cadastrar = async () => {
    if (!validar()) return;
    setCarregando(true);
    try {
      const c = (await coordenadasDe(endereco)) ?? coords;
      const { data, error } = await supabase.auth.signUp({
        email: email.trim().toLowerCase(),
        password: senha,
        options: {
          data: {
            nome: nome.trim(),
            telefone: soDigitos(telefone),
            endereco: endereco.trim(),
            bairro: bairro.trim(),
            latitude: c?.latitude ?? '',
            longitude: c?.longitude ?? '',
          },
        },
      });
      if (error) throw error;
      // Supabase devolve usuário sem identidades quando o e-mail já existe (RN10)
      if (data.user && data.user.identities?.length === 0) throw new Error('User already registered');

      if (!data.session) {
        Alert.alert('Confirme seu e-mail', 'Enviamos um link de confirmação. Depois é só entrar.', [{ text: 'OK', onPress: () => router.replace('/login') }]);
      } else {
        router.back();
      }
    } catch (e) {
      Alert.alert('Não foi possível cadastrar', mensagemDeErro(e));
    } finally {
      setCarregando(false);
    }
  };

  return (
    <SafeAreaView style={{ flex: 1 }}>
      <Cabecalho fechar titulo="Criar conta" subtitulo="Leva menos de um minuto" />
      <KeyboardAvoidingView style={{ flex: 1 }} behavior={Platform.OS === 'ios' ? 'padding' : undefined}>
        <ScrollView contentContainerStyle={styles.conteudo} keyboardShouldPersistTaps="handled">
          <Campo rotulo="Nome" value={nome} onChangeText={setNome} erro={erros.nome} autoComplete="name" />
          <Campo rotulo="E-mail" value={email} onChangeText={setEmail} erro={erros.email} autoCapitalize="none" keyboardType="email-address" autoComplete="email" />
          <Campo rotulo="Senha" value={senha} onChangeText={setSenha} erro={erros.senha} secureTextEntry autoComplete="new-password" />
          <Campo rotulo="WhatsApp (com DDD)" value={telefone} onChangeText={setTelefone} erro={erros.telefone} keyboardType="phone-pad" placeholder="11 98765-4321" />
          <Campo rotulo="Endereço" value={endereco} onChangeText={setEndereco} erro={erros.endereco} placeholder="Rua, número, cidade" />
          <Botao titulo="Usar minha localização" icone="locate" variante="texto" onPress={preencherComGps} />
          <Campo rotulo="Bairro" value={bairro} onChangeText={setBairro} />
          <Text style={styles.nota}>
            Seu endereço e WhatsApp não aparecem publicamente. No mapa mostramos apenas uma localização aproximada das suas ofertas.
          </Text>
          <Botao titulo="Criar conta" onPress={cadastrar} carregando={carregando} />
          <Botao titulo="Já tenho conta" variante="texto" onPress={() => router.replace('/login')} />
        </ScrollView>
      </KeyboardAvoidingView>
    </SafeAreaView>
  );
}

const styles = StyleSheet.create({
  conteudo: { padding: Spacing.xl, gap: Spacing.md },
  nota: { fontSize: 12, color: Colors.textSecondary },
});
