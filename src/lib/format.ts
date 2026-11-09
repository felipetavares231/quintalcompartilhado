import { Linking } from 'react-native';

export function formatarPreco(v: number | null | undefined): string {
  if (v == null) return '';
  return `R$ ${Number(v).toFixed(2).replace('.', ',')}`;
}

export function tempoRelativo(iso: string): string {
  const diff = (Date.now() - new Date(iso).getTime()) / 1000;
  if (diff < 60) return 'agora';
  if (diff < 3600) return `há ${Math.floor(diff / 60)} min`;
  if (diff < 86400) {
    const h = Math.floor(diff / 3600);
    return `há ${h} ${h === 1 ? 'hora' : 'horas'}`;
  }
  const d = Math.floor(diff / 86400);
  if (d < 7) return `há ${d} ${d === 1 ? 'dia' : 'dias'}`;
  return new Date(iso).toLocaleDateString('pt-BR');
}

export function atualizadoHaMenosDe(iso: string, dias: number): boolean {
  return Date.now() - new Date(iso).getTime() < dias * 86400_000;
}

export function hora(iso: string): string {
  const d = new Date(iso);
  return `${String(d.getHours()).padStart(2, '0')}:${String(d.getMinutes()).padStart(2, '0')}`;
}

export function iniciais(nome?: string | null): string {
  if (!nome) return '?';
  const partes = nome.trim().split(/\s+/);
  return (partes[0][0] + (partes.length > 1 ? partes[partes.length - 1][0] : '')).toUpperCase();
}

/** "20 bananas", "1 limão", "3 limões", "2 kg de manga". */
export function quantidadeFruta(qtd: number, unidade: string, nomeFruta: string): string {
  const nome = nomeFruta.toLowerCase();
  if (unidade !== 'un.') return `${qtd} ${unidade} de ${nome}`;
  if (qtd === 1) return `1 ${nome}`;
  let pl = nome;
  if (nome.endsWith('ão')) pl = nome.slice(0, -2) + 'ões';
  else if (/[rz]$/.test(nome)) pl = nome + 'es';
  else if (!nome.endsWith('s')) pl = nome + 's';
  return `${qtd} ${pl}`;
}

export function soDigitos(s: string): string {
  return s.replace(/\D/g, '');
}

/** Abre o WhatsApp com uma mensagem pronta (RF09). Assume Brasil (+55) se não houver DDI. */
export async function abrirWhatsApp(telefone: string, mensagem: string) {
  let num = soDigitos(telefone);
  if (num.length <= 11) num = `55${num}`;
  const url = `https://wa.me/${num}?text=${encodeURIComponent(mensagem)}`;
  await Linking.openURL(url);
}
