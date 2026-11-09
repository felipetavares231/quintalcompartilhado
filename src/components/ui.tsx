import { Ionicons } from '@expo/vector-icons';
import type { ComponentProps, ReactNode } from 'react';
import {
  ActivityIndicator,
  Pressable,
  StyleSheet,
  Text,
  TextInput,
  View,
  type StyleProp,
  type TextInputProps,
  type ViewStyle,
} from 'react-native';

import { Colors, Radius, Shadow, Spacing } from '@/constants/theme';
import { iniciais } from '@/lib/format';
import type { Fruta } from '@/lib/types';

type IconName = ComponentProps<typeof Ionicons>['name'];

// ---------------------------------------------------------------- Texto
export function Titulo({ children, style }: { children: ReactNode; style?: object }) {
  return <Text style={[styles.titulo, style]}>{children}</Text>;
}

export function Rotulo({ children }: { children: ReactNode }) {
  return <Text style={styles.rotulo}>{children}</Text>;
}

// ---------------------------------------------------------------- Botão
interface BotaoProps {
  titulo: string;
  onPress?: () => void;
  icone?: IconName;
  variante?: 'primario' | 'secundario' | 'perigo' | 'texto';
  carregando?: boolean;
  desabilitado?: boolean;
  style?: StyleProp<ViewStyle>;
}

export function Botao({ titulo, onPress, icone, variante = 'primario', carregando, desabilitado, style }: BotaoProps) {
  const cores = {
    primario: { bg: Colors.primary, fg: Colors.white, borda: Colors.primary },
    secundario: { bg: Colors.surface, fg: Colors.primary, borda: Colors.border },
    perigo: { bg: Colors.surface, fg: Colors.danger, borda: Colors.dangerSoft },
    texto: { bg: 'transparent', fg: Colors.primary, borda: 'transparent' },
  }[variante];
  const inativo = desabilitado || carregando;
  return (
    <Pressable
      onPress={onPress}
      disabled={inativo}
      accessibilityRole="button"
      style={({ pressed }) => [
        styles.botao,
        { backgroundColor: cores.bg, borderColor: cores.borda, opacity: inativo ? 0.55 : pressed ? 0.85 : 1 },
        style,
      ]}>
      {carregando ? (
        <ActivityIndicator color={cores.fg} />
      ) : (
        <>
          {icone && <Ionicons name={icone} size={18} color={cores.fg} />}
          <Text style={[styles.botaoTexto, { color: cores.fg }]}>{titulo}</Text>
        </>
      )}
    </Pressable>
  );
}

export function BotaoIcone({ icone, onPress, cor = Colors.text, style }: { icone: IconName; onPress?: () => void; cor?: string; style?: StyleProp<ViewStyle> }) {
  return (
    <Pressable onPress={onPress} hitSlop={8} style={({ pressed }) => [styles.botaoIcone, { opacity: pressed ? 0.6 : 1 }, style]}>
      <Ionicons name={icone} size={20} color={cor} />
    </Pressable>
  );
}

// ---------------------------------------------------------------- Campo de texto
export function Campo({ rotulo, erro, ...props }: TextInputProps & { rotulo?: string; erro?: string }) {
  return (
    <View style={{ gap: 6 }}>
      {rotulo && <Rotulo>{rotulo}</Rotulo>}
      <TextInput
        placeholderTextColor={Colors.textMuted}
        {...props}
        style={[styles.campo, props.multiline && { minHeight: 90, textAlignVertical: 'top' }, erro && { borderColor: Colors.danger }, props.style]}
      />
      {erro ? <Text style={styles.erro}>{erro}</Text> : null}
    </View>
  );
}

// ---------------------------------------------------------------- Chip
export function Chip({ texto, ativo, onPress, icone }: { texto: string; ativo?: boolean; onPress?: () => void; icone?: ReactNode }) {
  return (
    <Pressable
      onPress={onPress}
      style={[styles.chip, ativo && { backgroundColor: Colors.primary, borderColor: Colors.primary }]}>
      {icone}
      <Text style={[styles.chipTexto, ativo && { color: Colors.white }]}>{texto}</Text>
    </Pressable>
  );
}

// ---------------------------------------------------------------- Segmentado
export function Segmentado<T extends string>({ opcoes, valor, onChange }: { opcoes: { valor: T; rotulo: string }[]; valor: T; onChange: (v: T) => void }) {
  return (
    <View style={styles.segmentado}>
      {opcoes.map((o) => {
        const ativo = o.valor === valor;
        return (
          <Pressable key={o.valor} onPress={() => onChange(o.valor)} style={[styles.segmento, ativo && styles.segmentoAtivo]}>
            <Text style={[styles.segmentoTexto, ativo && { color: Colors.text, fontWeight: '700' }]}>{o.rotulo}</Text>
          </Pressable>
        );
      })}
    </View>
  );
}

// ---------------------------------------------------------------- Stepper (– 20 +)
export function Contador({ valor, onChange, min = 1, max = 9999, sufixo }: { valor: number; onChange: (v: number) => void; min?: number; max?: number; sufixo?: string }) {
  return (
    <View style={styles.contador}>
      <BotaoIcone icone="remove" onPress={() => onChange(Math.max(min, valor - 1))} />
      <Text style={styles.contadorValor}>
        {valor}
        {sufixo ? <Text style={styles.contadorSufixo}> {sufixo}</Text> : null}
      </Text>
      <BotaoIcone icone="add" onPress={() => onChange(Math.min(max, valor + 1))} />
    </View>
  );
}

// ---------------------------------------------------------------- Cartão
export function Cartao({ children, style, onPress }: { children: ReactNode; style?: StyleProp<ViewStyle>; onPress?: () => void }) {
  if (onPress)
    return (
      <Pressable onPress={onPress} style={({ pressed }) => [styles.cartao, { opacity: pressed ? 0.9 : 1 }, style]}>
        {children}
      </Pressable>
    );
  return <View style={[styles.cartao, style]}>{children}</View>;
}

// ---------------------------------------------------------------- Avatar
const CORES_AVATAR = ['#2E7D32', '#8D6E63', '#C27C0E', '#5E35B1', '#00838F', '#AD1457'];
export function Avatar({ nome, tamanho = 40, apagado }: { nome?: string | null; tamanho?: number; apagado?: boolean }) {
  const cor = CORES_AVATAR[(nome?.charCodeAt(0) ?? 0) % CORES_AVATAR.length];
  return (
    <View style={{ width: tamanho, height: tamanho, borderRadius: tamanho / 2, backgroundColor: apagado ? Colors.textMuted : cor, alignItems: 'center', justifyContent: 'center' }}>
      <Text style={{ color: Colors.white, fontWeight: '700', fontSize: tamanho * 0.4 }}>{iniciais(nome)}</Text>
    </View>
  );
}

// ---------------------------------------------------------------- Ícone de fruta
export function FrutaIcone({ fruta, tamanho = 36, fundo }: { fruta?: Fruta | null; tamanho?: number; fundo?: string }) {
  return (
    <View
      style={{
        width: tamanho,
        height: tamanho,
        borderRadius: tamanho / 2,
        backgroundColor: fundo ?? (fruta ? `${fruta.cor_do_pin}22` : Colors.surfaceMuted),
        alignItems: 'center',
        justifyContent: 'center',
      }}>
      <Text style={{ fontSize: tamanho * 0.55 }}>{fruta?.emoji ?? '🍃'}</Text>
    </View>
  );
}

// ---------------------------------------------------------------- Selo / badge
export function Selo({ texto, tom = 'verde' }: { texto: string; tom?: 'verde' | 'amarelo' | 'cinza' | 'vermelho' }) {
  const c = {
    verde: { bg: Colors.primarySoft, fg: Colors.primaryDark },
    amarelo: { bg: Colors.warningSoft, fg: Colors.warning },
    cinza: { bg: Colors.surfaceMuted, fg: Colors.textSecondary },
    vermelho: { bg: Colors.dangerSoft, fg: Colors.danger },
  }[tom];
  return (
    <View style={[styles.selo, { backgroundColor: c.bg }]}>
      <Text style={[styles.seloTexto, { color: c.fg }]}>{texto}</Text>
    </View>
  );
}

// ---------------------------------------------------------------- Estrelas
export function Estrelas({ nota, tamanho = 14, onChange }: { nota: number; tamanho?: number; onChange?: (n: number) => void }) {
  return (
    <View style={{ flexDirection: 'row', gap: 2 }}>
      {[1, 2, 3, 4, 5].map((n) => (
        <Pressable key={n} disabled={!onChange} onPress={() => onChange?.(n)} hitSlop={4}>
          <Ionicons name={nota >= n - 0.25 ? 'star' : nota >= n - 0.75 ? 'star-half' : 'star-outline'} size={tamanho} color="#E0A800" />
        </Pressable>
      ))}
    </View>
  );
}

// ---------------------------------------------------------------- Vazio / carregando
export function Vazio({ icone = 'leaf-outline', titulo, texto, acao }: { icone?: IconName; titulo: string; texto?: string; acao?: ReactNode }) {
  return (
    <View style={styles.vazio}>
      <Ionicons name={icone} size={40} color={Colors.textMuted} />
      <Text style={styles.vazioTitulo}>{titulo}</Text>
      {texto && <Text style={styles.vazioTexto}>{texto}</Text>}
      {acao}
    </View>
  );
}

export function Carregando() {
  return (
    <View style={styles.vazio}>
      <ActivityIndicator color={Colors.primary} size="large" />
    </View>
  );
}

const styles = StyleSheet.create({
  titulo: { fontSize: 22, fontWeight: '800', color: Colors.text },
  rotulo: { fontSize: 12, fontWeight: '700', color: Colors.textSecondary, letterSpacing: 0.6, textTransform: 'uppercase' },
  botao: {
    minHeight: 50,
    borderRadius: Radius.pill,
    borderWidth: 1,
    paddingHorizontal: Spacing.xl,
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'center',
    gap: Spacing.sm,
  },
  botaoTexto: { fontSize: 16, fontWeight: '700' },
  botaoIcone: {
    width: 36,
    height: 36,
    borderRadius: 18,
    backgroundColor: Colors.surface,
    borderWidth: 1,
    borderColor: Colors.border,
    alignItems: 'center',
    justifyContent: 'center',
  },
  campo: {
    backgroundColor: Colors.surface,
    borderWidth: 1,
    borderColor: Colors.border,
    borderRadius: Radius.md,
    paddingHorizontal: Spacing.lg,
    paddingVertical: 12,
    fontSize: 16,
    color: Colors.text,
  },
  erro: { color: Colors.danger, fontSize: 13 },
  chip: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 6,
    paddingHorizontal: 14,
    paddingVertical: 8,
    borderRadius: Radius.pill,
    backgroundColor: Colors.surface,
    borderWidth: 1,
    borderColor: Colors.border,
  },
  chipTexto: { fontSize: 14, fontWeight: '600', color: Colors.text },
  segmentado: { flexDirection: 'row', backgroundColor: Colors.surfaceMuted, borderRadius: Radius.pill, padding: 4 },
  segmento: { flex: 1, paddingVertical: 10, borderRadius: Radius.pill, alignItems: 'center' },
  segmentoAtivo: { backgroundColor: Colors.surface, ...Shadow.card },
  segmentoTexto: { fontSize: 14, fontWeight: '600', color: Colors.textSecondary },
  contador: { flexDirection: 'row', alignItems: 'center', gap: Spacing.md },
  contadorValor: { fontSize: 20, fontWeight: '800', color: Colors.text, minWidth: 40, textAlign: 'center' },
  contadorSufixo: { fontSize: 13, fontWeight: '500', color: Colors.textSecondary },
  cartao: { backgroundColor: Colors.surface, borderRadius: Radius.lg, padding: Spacing.lg, borderWidth: 1, borderColor: Colors.border },
  selo: { paddingHorizontal: 10, paddingVertical: 4, borderRadius: Radius.pill, alignSelf: 'flex-start' },
  seloTexto: { fontSize: 12, fontWeight: '700' },
  vazio: { flex: 1, alignItems: 'center', justifyContent: 'center', padding: Spacing.xl, gap: Spacing.sm },
  vazioTitulo: { fontSize: 17, fontWeight: '700', color: Colors.text, textAlign: 'center' },
  vazioTexto: { fontSize: 14, color: Colors.textSecondary, textAlign: 'center' },
});
