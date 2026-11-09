import { Redirect } from 'expo-router';

/** Rota fantasma do botão "+" central — o botão abre o modal /anunciar diretamente. */
export default function Novo() {
  return <Redirect href="/anunciar" />;
}
