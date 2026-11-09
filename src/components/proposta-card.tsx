import { Ionicons } from '@expo/vector-icons';
import { router } from 'expo-router';
import { useState } from 'react';
import { Alert, StyleSheet, Text, View } from 'react-native';

import { Avatar, Botao, Cartao, Selo } from '@/components/ui';
import { Colors, Spacing } from '@/constants/theme';
import { outraParte } from '@/hooks/use-propostas';
import { abrirWhatsApp, formatarPreco, quantidadeFruta, tempoRelativo } from '@/lib/format';
import { mensagemDeErro, supabase } from '@/lib/supabase';
import { STATUS_PROPOSTA_LABEL, type PropostaCompleta, type StatusProposta } from '@/lib/types';

const TOM: Record<StatusProposta, 'verde' | 'amarelo' | 'cinza' | 'vermelho'> = {
  pendente: 'amarelo',
  aceita: 'verde',
  concluida: 'cinza',
  recusada: 'vermelho',
  cancelada: 'cinza',
};

export function PropostaCard({ proposta: p, meuId, onMudou }: { proposta: PropostaCompleta; meuId: string; onMudou: () => void }) {
  const [ocupado, setOcupado] = useState<StatusProposta | null>(null);
  const outro = outraParte(p, meuId);
  const souAnunciante = p.anuncio.usuario_id === meuId;
  const encerrada = ['concluida', 'recusada', 'cancelada'].includes(p.status);
  const jaAvaliei = p.avaliacoes.some((a) => a.avaliador_id === meuId);

  const mudar = async (status: StatusProposta) => {
    setOcupado(status);
    const { error } = await supabase.rpc('atualizar_status_proposta', { p_id: p.id, p_status: status });
    setOcupado(null);
    if (error) Alert.alert('Erro', mensagemDeErro(error));
    else {
      onMudou();
      if (status === 'concluida') router.push(`/avaliar/${p.id}`);
    }
  };

  const confirmar = (status: StatusProposta, titulo: string, texto: string) =>
    Alert.alert(titulo, texto, [
      { text: 'Voltar', style: 'cancel' },
      { text: 'Confirmar', onPress: () => mudar(status) },
    ]);

  const whatsapp = async () => {
    const { data, error } = await supabase.rpc('contato_da_proposta', { p_id: p.id });
    if (error || !data) {
      Alert.alert('Sem WhatsApp', `${outro.nome} não cadastrou WhatsApp. Use a conversa do app.`);
      return;
    }
    abrirWhatsApp(data as string, `Oi, ${outro.nome.split(' ')[0]}! Sobre nossa troca de ${p.anuncio.fruta.nome.toLowerCase()} no QuintalCompartilhado…`);
  };

  // Linha "🍎 10 maçãs ⇄ 🍌 20 bananas"
  const recebe = `${p.anuncio.fruta.emoji} ${quantidadeFruta(p.qtd_solicitada, p.anuncio.unidade, p.anuncio.fruta.nome)}`;
  const envia =
    p.tipo === 'troca' && p.fruta_oferecida
      ? `${p.fruta_oferecida.emoji} ${quantidadeFruta(p.qtd_oferecida ?? 0, 'un.', p.fruta_oferecida.nome)}`
      : p.tipo === 'compra'
        ? `💰 ${p.anuncio.preco_unitario != null ? formatarPreco(p.anuncio.preco_unitario * p.qtd_solicitada) : 'a combinar'}`
        : '🎁 doação';

  return (
    <Cartao onPress={() => router.push(`/chat/${p.id}`)} style={[{ gap: Spacing.md }, encerrada && { opacity: 0.75 }]}>
      <View style={styles.linha}>
        <Avatar nome={outro.nome} apagado={p.status === 'cancelada' || p.status === 'recusada'} />
        <View style={{ flex: 1 }}>
          <Text style={styles.nome}>{outro.nome}</Text>
          <Text style={styles.meta}>
            {souAnunciante ? 'Quer suas frutas' : 'Você propôs'}
            {outro.bairro ? ` · ${outro.bairro}` : ''}
          </Text>
        </View>
        <Selo texto={STATUS_PROPOSTA_LABEL[p.status]} tom={TOM[p.status]} />
      </View>

      <View style={styles.troca}>
        <Text style={styles.trocaTexto}>{souAnunciante ? envia : recebe}</Text>
        <Ionicons name="swap-horizontal" size={16} color={Colors.textSecondary} />
        <Text style={styles.trocaTexto}>{souAnunciante ? recebe : envia}</Text>
      </View>

      <View style={[styles.linha, { gap: 6 }]}>
        <Ionicons name={p.status === 'aceita' ? 'time-outline' : 'information-circle-outline'} size={15} color={Colors.textSecondary} />
        <Text style={styles.meta} numberOfLines={1}>
          {p.status === 'aceita'
            ? p.retirada === 'ponto_encontro'
              ? `Retirada: ${p.ponto_encontro}`
              : 'Retirada a combinar pela conversa'
            : `Proposta ${p.status === 'pendente' ? 'enviada' : STATUS_PROPOSTA_LABEL[p.status].toLowerCase()} ${tempoRelativo(p.updated_at)}`}
        </Text>
      </View>

      {/* Ações conforme papel e status */}
      {p.status === 'pendente' && souAnunciante && (
        <View style={styles.acoes}>
          <Botao titulo="Recusar" variante="perigo" style={styles.acao} carregando={ocupado === 'recusada'} onPress={() => confirmar('recusada', 'Recusar proposta?', `${outro.nome} será avisado(a).`)} />
          <Botao titulo="Aceitar" icone="checkmark" style={styles.acao} carregando={ocupado === 'aceita'} onPress={() => mudar('aceita')} />
        </View>
      )}
      {p.status === 'pendente' && !souAnunciante && (
        <View style={styles.acoes}>
          <Botao titulo="Cancelar proposta" variante="perigo" style={styles.acao} carregando={ocupado === 'cancelada'} onPress={() => confirmar('cancelada', 'Cancelar proposta?', 'Você pode enviar outra depois.')} />
        </View>
      )}
      {p.status === 'aceita' && (
        <View style={styles.acoes}>
          <Botao titulo="" icone="logo-whatsapp" variante="secundario" onPress={whatsapp} style={{ paddingHorizontal: 16 }} />
          <Botao
            titulo="Troca feita"
            icone="checkmark-done"
            style={styles.acao}
            carregando={ocupado === 'concluida'}
            onPress={() => confirmar('concluida', 'Marcar como concluída?', 'A quantidade será descontada do anúncio e vocês poderão se avaliar.')}
          />
        </View>
      )}
      {p.status === 'concluida' && !jaAvaliei && (
        <Botao titulo={`Avaliar ${outro.nome.split(' ')[0]}`} icone="star-outline" variante="secundario" onPress={() => router.push(`/avaliar/${p.id}`)} />
      )}
    </Cartao>
  );
}

const styles = StyleSheet.create({
  linha: { flexDirection: 'row', alignItems: 'center', gap: Spacing.md },
  nome: { fontSize: 16, fontWeight: '700', color: Colors.text },
  meta: { fontSize: 13, color: Colors.textSecondary, flexShrink: 1 },
  troca: { flexDirection: 'row', alignItems: 'center', gap: Spacing.sm, backgroundColor: Colors.background, borderRadius: 10, padding: Spacing.sm, flexWrap: 'wrap' },
  trocaTexto: { fontSize: 14, fontWeight: '600', color: Colors.text },
  acoes: { flexDirection: 'row', gap: Spacing.sm },
  acao: { flex: 1, minHeight: 42 },
});
