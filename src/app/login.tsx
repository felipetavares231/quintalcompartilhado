import { router } from 'expo-router';
import { useState } from 'react';
import { Alert, KeyboardAvoidingView, Platform, ScrollView, StyleSheet, Text } from 'react-native';
import { SafeAreaView } from 'react-native-safe-area-context';

import { Cabecalho } from '@/components/cabecalho';
import { Botao, Campo } from '@/components/ui';
import { Colors, Spacing } from '@/constants/theme';
import { mensagemDeErro, supabase } from '@/lib/supabase';

export default function LoginScreen() {
  const [email, setEmail] = useState('');
  const [senha, setSenha] = useState('');
  const [carregando, setCarregando] = useState(false);

  const entrar = async () => {
    if (!email.trim() || !senha) return Alert.alert('Preencha e-mail e senha');
    setCarregando(true);
    const { error } = await supabase.auth.signInWithPassword({ email: email.trim().toLowerCase(), password: senha });
    setCarregando(false);
    if (error) return Alert.alert('Não foi possível entrar', mensagemDeErro(error));
    router.back();
  };

  const esqueci = async () => {
    if (!email.trim()) return Alert.alert('Digite seu e-mail', 'Informe o e-mail da conta para receber o link de redefinição.');
    const { error } = await supabase.auth.resetPasswordForEmail(email.trim().toLowerCase());
    Alert.alert(error ? 'Erro' : 'Verifique seu e-mail', error ? mensagemDeErro(error) : 'Enviamos um link para redefinir sua senha.');
  };

  return (
    <SafeAreaView style={{ flex: 1 }}>
      <Cabecalho fechar titulo="Entrar" />
      <KeyboardAvoidingView style={{ flex: 1 }} behavior={Platform.OS === 'ios' ? 'padding' : undefined}>
        <ScrollView contentContainerStyle={styles.conteudo} keyboardShouldPersistTaps="handled">
          <Text style={styles.emoji}>🍊🍌🥑</Text>
          <Text style={styles.titulo}>Bem-vindo(a) de volta ao quintal</Text>
          <Campo rotulo="E-mail" value={email} onChangeText={setEmail} autoCapitalize="none" keyboardType="email-address" autoComplete="email" textContentType="emailAddress" />
          <Campo rotulo="Senha" value={senha} onChangeText={setSenha} secureTextEntry autoComplete="password" textContentType="password" onSubmitEditing={entrar} />
          <Botao titulo="Entrar" onPress={entrar} carregando={carregando} />
          <Botao titulo="Esqueci minha senha" variante="texto" onPress={esqueci} />
          <Botao titulo="Ainda não tenho conta" variante="secundario" onPress={() => router.replace('/cadastro')} />
        </ScrollView>
      </KeyboardAvoidingView>
    </SafeAreaView>
  );
}

const styles = StyleSheet.create({
  conteudo: { padding: Spacing.xl, gap: Spacing.lg },
  emoji: { fontSize: 44, textAlign: 'center' },
  titulo: { fontSize: 20, fontWeight: '800', color: Colors.text, textAlign: 'center', marginBottom: Spacing.sm },
});
