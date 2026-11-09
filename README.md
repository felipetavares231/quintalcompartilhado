# 🌳 QuintalCompartilhado

App mobile (Expo + Supabase) para **troca, venda e doação de frutas de quintal** entre vizinhos, com mapa das fruteiras mais próximas.
Requisitos e protótipo em [`docs/`](docs/).

## Como rodar

1. **Crie um projeto no [Supabase](https://supabase.com)**.
2. No **SQL Editor**, cole e rode [`supabase/migrations/0001_init.sql`](supabase/migrations/0001_init.sql)
   (cria tabelas, RLS, triggers, bucket de fotos e catálogo de frutas).
3. Copie `.env.example` para `.env` e preencha com **Project Settings → API**:
   ```
   EXPO_PUBLIC_SUPABASE_URL=...
   EXPO_PUBLIC_SUPABASE_PUBLISHABLE_KEY=...
   ```
4. Instale e rode:
   ```bash
   npm install
   npx expo start
   ```
   Abra no celular com o **Expo Go** (mapa, localização, câmera e galeria funcionam no Expo Go).

> Para testar mais rápido, em **Authentication → Providers → Email** você pode desligar *Confirm email*.
> Para tornar alguém administrador (RN06/RN12): `update usuarios set is_admin = true where id = '<uuid>';`

## Estrutura

```
src/
  app/                    rotas (Expo Router)
    (tabs)/index.tsx      Mapa + busca + filtros + "Perto de você"      RF04, RF05
    (tabs)/trocas.tsx     Minhas trocas (em andamento / concluídas)      RF10, RF11
    (tabs)/conversas.tsx  Lista de conversas
    (tabs)/perfil.tsx     Perfil, minhas ofertas, favoritos, sair       RF07
    anunciar.tsx          Anunciar/editar fruta (modal)                  RF03, RF06, RF07
    oferta/[id].tsx       Detalhes da oferta + WhatsApp                  RF08, RF09
    proposta/[id].tsx     Propor troca / compra / pedir doação           RF10
    chat/[id].tsx         Conversa em tempo real da proposta
    avaliar/[id].tsx      Avaliação pós-troca                            RF12
    login.tsx, cadastro.tsx                                              RF01, RF02
  components/             UI reutilizável (botões, chips, cards…)
  context/auth.tsx        sessão + perfil do usuário
  hooks/                  localização, frutas, anúncios próximos, propostas
  lib/                    cliente Supabase, tipos, geo, formatação, upload
supabase/migrations/      schema do banco
```

## Banco de dados

Segue a modelagem do projeto (`usuarios`, `frutas`, `anuncios`, `anuncio_interesses`, `propostas`, `avaliacoes`, `mensagens`, `favoritos`), com estes ajustes:

| Ajuste | Motivo |
|---|---|
| `usuarios` dividida em `usuarios` (público) + `usuarios_contato` (e-mail, WhatsApp, endereço, coordenadas — só o dono lê) | Visitante não acessa dados privados; RNF04 |
| Anúncio tem `latitude/longitude/endereco/bairro` próprios, arredondados a ~100 m | "Localização aproximada" (RF08) e privacidade |
| `anuncios.modo`: `troca`, `venda`, `ambos`, `doacao` | Protótipo ("Os dois") + doação do RF06 |
| `propostas` com `tipo`, `qtd_solicitada`, fruta/qtd oferecida, retirada, ponto de encontro | Tela "Propor troca" |
| Status da proposta só muda via RPC `atualizar_status_proposta` | Regras de quem pode aceitar/recusar/cancelar/concluir |

Regras de negócio no banco:
- **RN01/RN06/RN12** — RLS: só logado anuncia; só dono ou admin edita/remove.
- **RN02/RN03** — colunas `not null` + `check`; venda exige preço.
- **RN04** — concluir uma troca desconta a quantidade; chegando a 0 o anúncio fica indisponível.
- **RN10** — e-mail único (Supabase Auth + `unique`).
- **RN11** — avaliação só após proposta `concluida`, uma por pessoa por troca; `nota_media` recalculada por trigger.
- WhatsApp do anunciante só é revelado a usuários logados (RPC `contato_anunciante`).

## Para publicar nas lojas

O Expo Go dispensa chave do Google Maps, mas o build de produção Android precisa:
adicione o plugin `["react-native-maps", { "androidGoogleMapsApiKey": "..." }]` no `app.json` e gere com `npx eas-cli@latest build`.

## Comandos úteis

```bash
npx tsc --noEmit   # typecheck
npx eslint src     # lint
npx expo-doctor    # checa dependências
```
