import { router } from 'expo-router';
import type { ReactNode } from 'react';
import { StyleSheet, Text, View } from 'react-native';

import { BotaoIcone } from '@/components/ui';
import { Colors, Spacing } from '@/constants/theme';

/** Cabeçalho simples com botão de voltar/fechar, título e subtítulo. */
export function Cabecalho({ titulo, subtitulo, fechar, direita }: { titulo: string; subtitulo?: string; fechar?: boolean; direita?: ReactNode }) {
  return (
    <View style={styles.container}>
      <BotaoIcone
        icone={fechar ? 'close' : 'chevron-back'}
        onPress={() => (router.canGoBack() ? router.back() : router.replace('/'))}
      />
      <View style={{ flex: 1 }}>
        <Text style={styles.titulo} numberOfLines={1}>
          {titulo}
        </Text>
        {subtitulo ? (
          <Text style={styles.subtitulo} numberOfLines={1}>
            {subtitulo}
          </Text>
        ) : null}
      </View>
      {direita}
    </View>
  );
}

const styles = StyleSheet.create({
  container: { flexDirection: 'row', alignItems: 'center', gap: Spacing.md, paddingHorizontal: Spacing.lg, paddingVertical: Spacing.md },
  titulo: { fontSize: 20, fontWeight: '800', color: Colors.text },
  subtitulo: { fontSize: 13, color: Colors.textSecondary },
});
