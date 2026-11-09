-- =====================================================================
-- QuintalCompartilhado — schema inicial
-- Baseado na modelagem: usuarios, frutas, anuncios, anuncio_interesses,
-- propostas, avaliacoes, mensagens, favoritos.
--
-- Como aplicar: Supabase Dashboard > SQL Editor > cole este arquivo > Run
-- (ou `supabase db push` se estiver usando a CLI).
-- =====================================================================

-- ---------------------------------------------------------------------
-- USUÁRIOS
-- Dividido em duas tabelas para atender RNF04 / Visitante:
--   usuarios          -> dados públicos (nome, bairro, nota)
--   usuarios_contato  -> dados privados (e-mail, WhatsApp, endereço, coordenadas)
-- ---------------------------------------------------------------------
create table public.usuarios (
  id               uuid primary key references auth.users(id) on delete cascade,
  nome             text not null check (char_length(trim(nome)) between 2 and 80),
  bairro           text,
  nota_media       numeric(2,1) not null default 0,
  total_avaliacoes int not null default 0,
  total_trocas     int not null default 0,
  is_admin         boolean not null default false,
  created_at       timestamptz not null default now()
);

create table public.usuarios_contato (
  id         uuid primary key references public.usuarios(id) on delete cascade,
  email      text not null unique,                       -- RN10 (também garantido pelo Supabase Auth)
  telefone   text check (telefone ~ '^[0-9]{10,13}$'),    -- só dígitos, com DDD (WhatsApp)
  endereco   text,
  latitude   double precision,
  longitude  double precision
);

-- helper: o usuário logado é admin?
create or replace function public.is_admin()
returns boolean language sql stable security definer set search_path = public as $$
  select coalesce((select is_admin from public.usuarios where id = auth.uid()), false);
$$;

-- Cria o perfil automaticamente no cadastro (RF01).
-- O app envia nome/telefone/endereco/bairro/latitude/longitude em options.data do signUp.
create or replace function public.handle_new_user()
returns trigger language plpgsql security definer set search_path = public as $$
declare
  meta jsonb := coalesce(new.raw_user_meta_data, '{}'::jsonb);
begin
  insert into public.usuarios (id, nome, bairro)
  values (new.id, coalesce(nullif(trim(meta->>'nome'), ''), split_part(new.email, '@', 1)), meta->>'bairro');

  insert into public.usuarios_contato (id, email, telefone, endereco, latitude, longitude)
  values (
    new.id,
    new.email,
    nullif(regexp_replace(coalesce(meta->>'telefone', ''), '\D', '', 'g'), ''),
    meta->>'endereco',
    nullif(meta->>'latitude', '')::double precision,
    nullif(meta->>'longitude', '')::double precision
  );
  return new;
end;
$$;

create trigger on_auth_user_created
  after insert on auth.users
  for each row execute function public.handle_new_user();

-- ---------------------------------------------------------------------
-- FRUTAS (catálogo)
-- ---------------------------------------------------------------------
create table public.frutas (
  id          serial primary key,
  nome        text not null unique check (char_length(trim(nome)) between 2 and 40),
  emoji       text not null default '🍃',
  cor_do_pin  text not null default '#2E7D32' check (cor_do_pin ~ '^#[0-9A-Fa-f]{6}$')
);

insert into public.frutas (nome, emoji, cor_do_pin) values
  ('Banana',     '🍌', '#F2C230'),
  ('Maçã',       '🍎', '#D9453B'),
  ('Laranja',    '🍊', '#F08C2B'),
  ('Limão',      '🍋', '#8BBF3F'),
  ('Manga',      '🥭', '#F5A623'),
  ('Goiaba',     '🍈', '#E36F8A'),
  ('Abacate',    '🥑', '#5E8C31'),
  ('Mamão',      '🍑', '#F28C38'),
  ('Acerola',    '🍒', '#C62828'),
  ('Jabuticaba', '🫐', '#4A2C5E'),
  ('Uva',        '🍇', '#7B3F8C'),
  ('Coco',       '🥥', '#8D6E63'),
  ('Maracujá',   '🟡', '#C9A227'),
  ('Tangerina',  '🍊', '#FF9800'),
  ('Pitanga',    '🔴', '#D84315'),
  ('Amora',      '🫐', '#5D3A6E');

-- ---------------------------------------------------------------------
-- ANÚNCIOS (fruteira/oferta) — RF03, RF06
-- ---------------------------------------------------------------------
create table public.anuncios (
  id              uuid primary key default gen_random_uuid(),
  usuario_id      uuid not null default auth.uid() references public.usuarios(id) on delete cascade,
  fruta_id        int  not null references public.frutas(id),
  quantidade      int  not null check (quantidade >= 0 and quantidade <= 100000),
  unidade         text not null default 'un.' check (unidade in ('un.', 'kg', 'dúzia', 'cacho', 'balde')),
  modo            text not null check (modo in ('troca', 'venda', 'ambos', 'doacao')),  -- RN03 (+ doação do RF06)
  preco_unitario  numeric(10,2) check (preco_unitario is null or preco_unitario >= 0),
  descricao       text check (char_length(descricao) <= 1000),
  fotos           text[] not null default '{}' check (cardinality(fotos) <= 6),
  endereco        text,
  bairro          text,
  latitude        double precision not null check (latitude between -90 and 90),
  longitude       double precision not null check (longitude between -180 and 180),
  status          text not null default 'disponivel' check (status in ('disponivel', 'indisponivel')),
  created_at      timestamptz not null default now(),
  updated_at      timestamptz not null default now(),
  -- venda exige preço
  constraint preco_obrigatorio_venda check (modo not in ('venda', 'ambos') or preco_unitario is not null)
);

create index anuncios_geo_idx    on public.anuncios (latitude, longitude) where status = 'disponivel';
create index anuncios_usuario_idx on public.anuncios (usuario_id);
create index anuncios_fruta_idx  on public.anuncios (fruta_id);

-- Mantém updated_at, arredonda a localização (≈100 m, "localização aproximada" do RF08)
-- e aplica RN04 (quantidade 0 => indisponível).
create or replace function public.anuncios_before_write()
returns trigger language plpgsql as $$
begin
  new.updated_at := now();
  new.latitude  := round(new.latitude::numeric, 3)::double precision;
  new.longitude := round(new.longitude::numeric, 3)::double precision;
  if new.quantidade = 0 then
    new.status := 'indisponivel';
  end if;
  -- somente admin pode trocar o dono de um anúncio
  if tg_op = 'UPDATE' and new.usuario_id <> old.usuario_id and not public.is_admin() then
    raise exception 'Não é permitido alterar o dono do anúncio';
  end if;
  return new;
end;
$$;

create trigger anuncios_before_write
  before insert or update on public.anuncios
  for each row execute function public.anuncios_before_write();

-- Frutas que o anunciante aceita em troca
create table public.anuncio_interesses (
  anuncio_id uuid not null references public.anuncios(id) on delete cascade,
  fruta_id   int  not null references public.frutas(id),
  primary key (anuncio_id, fruta_id)
);

-- ---------------------------------------------------------------------
-- PROPOSTAS (solicitação de troca/compra/doação) — RF10, RF11
-- ---------------------------------------------------------------------
create table public.propostas (
  id                  uuid primary key default gen_random_uuid(),
  anuncio_id          uuid not null references public.anuncios(id) on delete cascade,
  proponente_id       uuid not null default auth.uid() references public.usuarios(id) on delete cascade,
  tipo                text not null check (tipo in ('troca', 'compra', 'doacao')),
  qtd_solicitada      int  not null check (qtd_solicitada > 0),
  fruta_oferecida_id  int  references public.frutas(id),
  qtd_oferecida       int  check (qtd_oferecida is null or qtd_oferecida > 0),
  retirada            text not null default 'combinar' check (retirada in ('combinar', 'ponto_encontro')),
  ponto_encontro      text check (char_length(ponto_encontro) <= 200),
  mensagem            text check (char_length(mensagem) <= 500),
  status              text not null default 'pendente'
                      check (status in ('pendente', 'aceita', 'recusada', 'cancelada', 'concluida')),
  created_at          timestamptz not null default now(),
  updated_at          timestamptz not null default now(),
  constraint troca_exige_fruta check (tipo <> 'troca' or (fruta_oferecida_id is not null and qtd_oferecida is not null))
);

create index propostas_anuncio_idx    on public.propostas (anuncio_id);
create index propostas_proponente_idx on public.propostas (proponente_id);

-- Valida a criação da proposta
create or replace function public.propostas_before_insert()
returns trigger language plpgsql security definer set search_path = public as $$
declare
  a public.anuncios;
begin
  select * into a from public.anuncios where id = new.anuncio_id;
  if a.id is null then raise exception 'Anúncio não encontrado'; end if;
  if a.status <> 'disponivel' then raise exception 'Este anúncio não está mais disponível'; end if;
  if a.usuario_id = new.proponente_id then raise exception 'Você não pode fazer proposta no seu próprio anúncio'; end if;
  if new.qtd_solicitada > a.quantidade then
    raise exception 'Quantidade solicitada maior que a disponível (%)', a.quantidade;
  end if;
  if new.tipo = 'troca' and a.modo not in ('troca', 'ambos') then raise exception 'Este anúncio não aceita troca'; end if;
  if new.tipo = 'compra' and a.modo not in ('venda', 'ambos') then raise exception 'Este anúncio não está à venda'; end if;
  if new.tipo = 'doacao' and a.modo <> 'doacao' then raise exception 'Este anúncio não é uma doação'; end if;
  new.status := 'pendente';
  return new;
end;
$$;

create trigger propostas_before_insert
  before insert on public.propostas
  for each row execute function public.propostas_before_insert();

-- Única forma de mudar o status de uma proposta (o UPDATE direto é bloqueado).
--   anunciante: pendente -> aceita | recusada
--   proponente: pendente|aceita -> cancelada
--   ambos:      aceita -> concluida  (desconta do estoque — RN04)
create or replace function public.atualizar_status_proposta(p_id uuid, p_status text)
returns public.propostas language plpgsql security definer set search_path = public as $$
declare
  p public.propostas;
  a public.anuncios;
  eh_dono boolean;
  eh_proponente boolean;
begin
  select * into p from public.propostas where id = p_id for update;
  if p.id is null then raise exception 'Proposta não encontrada'; end if;
  select * into a from public.anuncios where id = p.anuncio_id for update;

  eh_dono := a.usuario_id = auth.uid();
  eh_proponente := p.proponente_id = auth.uid();
  if not (eh_dono or eh_proponente) then raise exception 'Sem permissão'; end if;

  if p_status in ('aceita', 'recusada') then
    if not eh_dono then raise exception 'Apenas o anunciante pode aceitar ou recusar'; end if;
    if p.status <> 'pendente' then raise exception 'A proposta não está pendente'; end if;
    if p_status = 'aceita' and p.qtd_solicitada > a.quantidade then
      raise exception 'Quantidade disponível insuficiente';
    end if;
  elsif p_status = 'cancelada' then
    if not eh_proponente then raise exception 'Apenas quem propôs pode cancelar'; end if;
    if p.status not in ('pendente', 'aceita') then raise exception 'Não é possível cancelar esta proposta'; end if;
  elsif p_status = 'concluida' then
    if p.status <> 'aceita' then raise exception 'Somente propostas aceitas podem ser concluídas'; end if;
    update public.anuncios
       set quantidade = greatest(quantidade - p.qtd_solicitada, 0)
     where id = a.id;
    update public.usuarios set total_trocas = total_trocas + 1 where id in (a.usuario_id, p.proponente_id);
  else
    raise exception 'Status inválido: %', p_status;
  end if;

  update public.propostas set status = p_status, updated_at = now() where id = p_id returning * into p;
  return p;
end;
$$;

-- ---------------------------------------------------------------------
-- MENSAGENS (conversa da proposta)
-- ---------------------------------------------------------------------
create table public.mensagens (
  id            uuid primary key default gen_random_uuid(),
  proposta_id   uuid not null references public.propostas(id) on delete cascade,
  remetente_id  uuid not null default auth.uid() references public.usuarios(id) on delete cascade,
  texto         text not null check (char_length(trim(texto)) between 1 and 1000),
  created_at    timestamptz not null default now()
);
create index mensagens_proposta_idx on public.mensagens (proposta_id, created_at);

-- ---------------------------------------------------------------------
-- AVALIAÇÕES — RF12 / RN11
-- ---------------------------------------------------------------------
create table public.avaliacoes (
  id           uuid primary key default gen_random_uuid(),
  proposta_id  uuid not null references public.propostas(id) on delete cascade,
  avaliador_id uuid not null default auth.uid() references public.usuarios(id) on delete cascade,
  avaliado_id  uuid not null references public.usuarios(id) on delete cascade,
  nota         int  not null check (nota between 1 and 5),
  comentario   text check (char_length(comentario) <= 500),
  created_at   timestamptz not null default now(),
  unique (proposta_id, avaliador_id),
  check (avaliador_id <> avaliado_id)
);

create or replace function public.recalcular_nota()
returns trigger language plpgsql security definer set search_path = public as $$
begin
  update public.usuarios u
     set nota_media = coalesce((select round(avg(nota)::numeric, 1) from public.avaliacoes where avaliado_id = new.avaliado_id), 0),
         total_avaliacoes = (select count(*) from public.avaliacoes where avaliado_id = new.avaliado_id)
   where u.id = new.avaliado_id;
  return new;
end;
$$;

create trigger avaliacoes_after_insert
  after insert on public.avaliacoes
  for each row execute function public.recalcular_nota();

-- ---------------------------------------------------------------------
-- FAVORITOS
-- ---------------------------------------------------------------------
create table public.favoritos (
  usuario_id uuid not null default auth.uid() references public.usuarios(id) on delete cascade,
  anuncio_id uuid not null references public.anuncios(id) on delete cascade,
  created_at timestamptz not null default now(),
  primary key (usuario_id, anuncio_id)
);

-- ---------------------------------------------------------------------
-- HELPERS de participação
-- ---------------------------------------------------------------------
create or replace function public.participa_da_proposta(p_id uuid)
returns boolean language sql stable security definer set search_path = public as $$
  select exists (
    select 1 from public.propostas p
    join public.anuncios a on a.id = p.anuncio_id
    where p.id = p_id and (p.proponente_id = auth.uid() or a.usuario_id = auth.uid())
  );
$$;

-- RF09: WhatsApp do anunciante — só para usuários logados (Visitante não acessa dados privados)
create or replace function public.contato_anunciante(p_anuncio uuid)
returns text language plpgsql stable security definer set search_path = public as $$
declare
  tel text;
begin
  if auth.uid() is null then raise exception 'Faça login para ver o contato'; end if;
  select c.telefone into tel
    from public.anuncios a join public.usuarios_contato c on c.id = a.usuario_id
   where a.id = p_anuncio;
  return tel;
end;
$$;

-- Telefone da outra parte de uma proposta (para o chat/“Minhas trocas”)
create or replace function public.contato_da_proposta(p_id uuid)
returns text language plpgsql stable security definer set search_path = public as $$
declare
  tel text;
begin
  if not public.participa_da_proposta(p_id) then raise exception 'Sem permissão'; end if;
  select c.telefone into tel
    from public.propostas p
    join public.anuncios a on a.id = p.anuncio_id
    join public.usuarios_contato c
      on c.id = case when p.proponente_id = auth.uid() then a.usuario_id else p.proponente_id end
   where p.id = p_id;
  return tel;
end;
$$;

-- =====================================================================
-- ROW LEVEL SECURITY — RNF04 / RN06 / RN12
-- =====================================================================
alter table public.usuarios           enable row level security;
alter table public.usuarios_contato   enable row level security;
alter table public.frutas             enable row level security;
alter table public.anuncios           enable row level security;
alter table public.anuncio_interesses enable row level security;
alter table public.propostas          enable row level security;
alter table public.mensagens          enable row level security;
alter table public.avaliacoes         enable row level security;
alter table public.favoritos          enable row level security;

-- usuarios: perfil público visível a todos; cada um edita só o próprio (sem poder virar admin)
create policy "usuarios: leitura pública" on public.usuarios for select using (true);
create policy "usuarios: edita o próprio" on public.usuarios for update
  using (id = auth.uid()) with check (id = auth.uid());
revoke update on public.usuarios from anon, authenticated;
grant update (nome, bairro) on public.usuarios to authenticated;

-- usuarios_contato: privado
create policy "contato: só o próprio" on public.usuarios_contato for select using (id = auth.uid() or public.is_admin());
create policy "contato: edita o próprio" on public.usuarios_contato for update
  using (id = auth.uid()) with check (id = auth.uid());
revoke update on public.usuarios_contato from anon, authenticated;
grant update (telefone, endereco, latitude, longitude) on public.usuarios_contato to authenticated;

-- frutas: catálogo público; logados podem sugerir nova fruta; admin remove
create policy "frutas: leitura pública" on public.frutas for select using (true);
create policy "frutas: logado cadastra" on public.frutas for insert to authenticated with check (true);
create policy "frutas: admin altera"   on public.frutas for update using (public.is_admin());
create policy "frutas: admin remove"   on public.frutas for delete using (public.is_admin());

-- anuncios: qualquer um vê (inclusive visitante); só logado cria (RN01); dono ou admin altera/remove (RN06, RN12)
create policy "anuncios: leitura pública" on public.anuncios for select using (true);
create policy "anuncios: logado cria"     on public.anuncios for insert to authenticated with check (usuario_id = auth.uid());
create policy "anuncios: dono/admin edita" on public.anuncios for update
  using (usuario_id = auth.uid() or public.is_admin());
create policy "anuncios: dono/admin remove" on public.anuncios for delete
  using (usuario_id = auth.uid() or public.is_admin());

-- anuncio_interesses: segue o dono do anúncio
create policy "interesses: leitura pública" on public.anuncio_interesses for select using (true);
create policy "interesses: dono gerencia" on public.anuncio_interesses for all to authenticated
  using (exists (select 1 from public.anuncios a where a.id = anuncio_id and (a.usuario_id = auth.uid() or public.is_admin())))
  with check (exists (select 1 from public.anuncios a where a.id = anuncio_id and a.usuario_id = auth.uid()));

-- propostas: só as partes enxergam; logado cria; status muda só via RPC
create policy "propostas: partes leem" on public.propostas for select using (
  proponente_id = auth.uid()
  or exists (select 1 from public.anuncios a where a.id = anuncio_id and a.usuario_id = auth.uid())
);
create policy "propostas: logado cria" on public.propostas for insert to authenticated with check (proponente_id = auth.uid());
revoke update, delete on public.propostas from anon, authenticated;

-- mensagens: só as partes leem/escrevem
create policy "mensagens: partes leem"     on public.mensagens for select using (public.participa_da_proposta(proposta_id));
create policy "mensagens: partes escrevem" on public.mensagens for insert to authenticated
  with check (remetente_id = auth.uid() and public.participa_da_proposta(proposta_id));

-- avaliacoes: leitura pública; só após proposta concluída e avaliando a outra parte (RN11)
create policy "avaliacoes: leitura pública" on public.avaliacoes for select using (true);
create policy "avaliacoes: após conclusão" on public.avaliacoes for insert to authenticated
  with check (
    avaliador_id = auth.uid()
    and exists (
      select 1 from public.propostas p join public.anuncios a on a.id = p.anuncio_id
      where p.id = proposta_id
        and p.status = 'concluida'
        and (
          (p.proponente_id = auth.uid() and avaliado_id = a.usuario_id) or
          (a.usuario_id = auth.uid() and avaliado_id = p.proponente_id)
        )
    )
  );

-- favoritos: cada um os seus
create policy "favoritos: dono" on public.favoritos for all to authenticated
  using (usuario_id = auth.uid()) with check (usuario_id = auth.uid());

-- RPCs: só logados
revoke execute on function public.atualizar_status_proposta(uuid, text) from public, anon;
grant  execute on function public.atualizar_status_proposta(uuid, text) to authenticated;
revoke execute on function public.contato_anunciante(uuid) from public, anon;
grant  execute on function public.contato_anunciante(uuid) to authenticated;
revoke execute on function public.contato_da_proposta(uuid) from public, anon;
grant  execute on function public.contato_da_proposta(uuid) to authenticated;

-- =====================================================================
-- REALTIME (chat)
-- =====================================================================
alter publication supabase_realtime add table public.mensagens;

-- =====================================================================
-- STORAGE — fotos das fruteiras (bucket público, cada usuário escreve na própria pasta)
-- =====================================================================
insert into storage.buckets (id, name, public, file_size_limit, allowed_mime_types)
values ('fotos', 'fotos', true, 5242880, array['image/jpeg', 'image/png', 'image/webp', 'image/heic'])
on conflict (id) do nothing;

create policy "fotos: leitura pública" on storage.objects for select using (bucket_id = 'fotos');
create policy "fotos: upload na própria pasta" on storage.objects for insert to authenticated
  with check (bucket_id = 'fotos' and (storage.foldername(name))[1] = auth.uid()::text);
create policy "fotos: remove as próprias" on storage.objects for delete to authenticated
  using (bucket_id = 'fotos' and (storage.foldername(name))[1] = auth.uid()::text);
