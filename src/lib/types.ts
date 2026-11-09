export type Modo = 'troca' | 'venda' | 'ambos' | 'doacao';
export type StatusAnuncio = 'disponivel' | 'indisponivel';
export type TipoProposta = 'troca' | 'compra' | 'doacao';
export type StatusProposta = 'pendente' | 'aceita' | 'recusada' | 'cancelada' | 'concluida';

export interface Fruta {
  id: number;
  nome: string;
  emoji: string;
  cor_do_pin: string;
}

export interface Usuario {
  id: string;
  nome: string;
  bairro: string | null;
  nota_media: number;
  total_avaliacoes: number;
  total_trocas: number;
  is_admin: boolean;
  created_at: string;
}

export interface UsuarioContato {
  id: string;
  email: string;
  telefone: string | null;
  endereco: string | null;
  latitude: number | null;
  longitude: number | null;
}

export interface Anuncio {
  id: string;
  usuario_id: string;
  fruta_id: number;
  quantidade: number;
  unidade: string;
  modo: Modo;
  preco_unitario: number | null;
  descricao: string | null;
  fotos: string[];
  endereco: string | null;
  bairro: string | null;
  latitude: number;
  longitude: number;
  status: StatusAnuncio;
  created_at: string;
  updated_at: string;
}

/** Anúncio com joins usados nas listas/detalhes. */
export interface AnuncioCompleto extends Anuncio {
  fruta: Fruta;
  usuario: Pick<Usuario, 'id' | 'nome' | 'bairro' | 'nota_media' | 'total_avaliacoes' | 'total_trocas'>;
  interesses: { fruta: Fruta }[];
  distanciaKm?: number;
}

export const ANUNCIO_SELECT =
  '*, fruta:frutas!anuncios_fruta_id_fkey(*), usuario:usuarios!anuncios_usuario_id_fkey(id, nome, bairro, nota_media, total_avaliacoes, total_trocas), interesses:anuncio_interesses(fruta:frutas(*))';

export interface Proposta {
  id: string;
  anuncio_id: string;
  proponente_id: string;
  tipo: TipoProposta;
  qtd_solicitada: number;
  fruta_oferecida_id: number | null;
  qtd_oferecida: number | null;
  retirada: 'combinar' | 'ponto_encontro';
  ponto_encontro: string | null;
  mensagem: string | null;
  status: StatusProposta;
  created_at: string;
  updated_at: string;
}

export interface PropostaCompleta extends Proposta {
  anuncio: Anuncio & { fruta: Fruta; usuario: Pick<Usuario, 'id' | 'nome' | 'bairro' | 'nota_media'> };
  proponente: Pick<Usuario, 'id' | 'nome' | 'bairro' | 'nota_media'>;
  fruta_oferecida: Fruta | null;
  avaliacoes: { avaliador_id: string }[];
}

export const PROPOSTA_SELECT =
  '*, anuncio:anuncios!propostas_anuncio_id_fkey(*, fruta:frutas!anuncios_fruta_id_fkey(*), usuario:usuarios!anuncios_usuario_id_fkey(id, nome, bairro, nota_media)), proponente:usuarios!propostas_proponente_id_fkey(id, nome, bairro, nota_media), fruta_oferecida:frutas!propostas_fruta_oferecida_id_fkey(*), avaliacoes(avaliador_id)';

export interface Mensagem {
  id: string;
  proposta_id: string;
  remetente_id: string;
  texto: string;
  created_at: string;
}

export const MODO_LABEL: Record<Modo, string> = {
  troca: 'Troca',
  venda: 'Venda',
  ambos: 'Troca ou venda',
  doacao: 'Doação',
};

export const STATUS_PROPOSTA_LABEL: Record<StatusProposta, string> = {
  pendente: 'Aguardando',
  aceita: 'Aceita',
  recusada: 'Recusada',
  cancelada: 'Cancelada',
  concluida: 'Concluída',
};
