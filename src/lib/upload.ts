import { supabase } from './supabase';

/** Decodifica base64 em bytes (atob é nativo no Hermes). */
function base64ParaBytes(base64: string): Uint8Array {
  const binario = atob(base64);
  const bytes = new Uint8Array(binario.length);
  for (let i = 0; i < binario.length; i++) bytes[i] = binario.charCodeAt(i);
  return bytes;
}

/**
 * Envia uma imagem (base64 do ImagePicker) para o bucket "fotos"
 * na pasta do usuário e devolve a URL pública.
 *
 * Usa base64 em vez de fetch(uri).arrayBuffer(): no Android a leitura de
 * file:// via fetch pode gerar arquivos vazios no Storage.
 */
export async function enviarFoto(foto: { uri: string; base64?: string | null; mimeType?: string | null }, usuarioId: string): Promise<string> {
  // URLs já hospedadas (edição de anúncio) são mantidas como estão
  if (foto.uri.startsWith('http')) return foto.uri;
  if (!foto.base64) throw new Error('Não foi possível ler a foto. Tente selecioná-la novamente.');

  const bytes = base64ParaBytes(foto.base64);
  if (bytes.length === 0) throw new Error('A foto selecionada está vazia.');

  const tipo = foto.mimeType ?? 'image/jpeg';
  const ext = tipo.split('/')[1]?.replace('jpeg', 'jpg') ?? 'jpg';
  const caminho = `${usuarioId}/${Date.now()}-${Math.random().toString(36).slice(2, 8)}.${ext}`;

  const { error } = await supabase.storage.from('fotos').upload(caminho, bytes, {
    contentType: tipo,
    upsert: false,
  });
  if (error) throw error;

  return supabase.storage.from('fotos').getPublicUrl(caminho).data.publicUrl;
}
