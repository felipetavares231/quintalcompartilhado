import { supabase } from './supabase';

/**
 * Envia uma imagem local (uri do ImagePicker) para o bucket "fotos"
 * na pasta do usuário e devolve a URL pública.
 */
export async function enviarFoto(uri: string, usuarioId: string, mimeType?: string | null): Promise<string> {
  // URLs já hospedadas (edição de anúncio) são mantidas como estão
  if (uri.startsWith('http')) return uri;

  const resp = await fetch(uri);
  const dados = await resp.arrayBuffer();
  const tipo = mimeType ?? 'image/jpeg';
  const ext = tipo.split('/')[1]?.replace('jpeg', 'jpg') ?? 'jpg';
  const caminho = `${usuarioId}/${Date.now()}-${Math.random().toString(36).slice(2, 8)}.${ext}`;

  const { error } = await supabase.storage.from('fotos').upload(caminho, dados, {
    contentType: tipo,
    upsert: false,
  });
  if (error) throw error;

  return supabase.storage.from('fotos').getPublicUrl(caminho).data.publicUrl;
}
