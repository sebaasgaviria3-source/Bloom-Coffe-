-- =====================================================================
-- Bloom · Panel de administración · Fase 1
-- Esquema multi-negocio para Supabase (PostgreSQL 15+).
-- Cómo usarlo: Supabase → SQL Editor → pega este archivo → Run.
-- Después ejecuta 02_carta_inicial.sql y 03_almacen_fotos.sql.
-- Se puede ejecutar más de una vez sin romper nada.
-- =====================================================================

create extension if not exists pgcrypto;

-- ---------- Tipos ----------
do $$ begin
  create type public.member_role as enum ('owner', 'manager', 'staff');
exception when duplicate_object then null; end $$;

do $$ begin
  create type public.business_status as enum ('auto', 'open', 'closed', 'early_close');
exception when duplicate_object then null; end $$;

-- ---------- Utilidades ----------
create or replace function public.touch_updated_at() returns trigger
language plpgsql as $$
begin
  new.updated_at := now();
  return new;
end $$;

-- Fecha de hoy en Vigo (para "agotado hoy").
create or replace function public.today_madrid() returns date
language sql stable as $$ select (now() at time zone 'Europe/Madrid')::date $$;

-- =====================================================================
-- CUENTAS
-- =====================================================================
create table if not exists public.businesses (
  id          uuid primary key default gen_random_uuid(),
  slug        text not null unique check (slug ~ '^[a-z0-9-]{2,40}$'),
  name        text not null,
  plan        text not null default 'basic' check (plan in ('basic', 'pro', 'multi')),
  created_at  timestamptz not null default now(),
  updated_at  timestamptz not null default now()
);

create table if not exists public.memberships (
  id            uuid primary key default gen_random_uuid(),
  business_id   uuid not null references public.businesses(id) on delete cascade,
  user_id       uuid not null references auth.users(id) on delete cascade,
  role          public.member_role not null default 'staff',
  display_name  text not null default '',
  created_at    timestamptz not null default now(),
  updated_at    timestamptz not null default now(),
  unique (business_id, user_id)
);
create index if not exists memberships_user_idx on public.memberships(user_id);

-- ¿El usuario actual pertenece al negocio con alguno de estos roles?
-- security definer para que las políticas no se llamen a sí mismas.
create or replace function public.has_role(bid uuid, roles public.member_role[]
  default array['owner','manager','staff']::public.member_role[])
returns boolean language sql stable security definer set search_path = public as $$
  select exists (
    select 1 from public.memberships m
    where m.business_id = bid and m.user_id = auth.uid() and m.role = any(roles)
  )
$$;

create or replace function public.is_editor(bid uuid) returns boolean
language sql stable security definer set search_path = public as $$
  select public.has_role(bid, array['owner','manager']::public.member_role[])
$$;

-- =====================================================================
-- NEGOCIO
-- =====================================================================
create table if not exists public.business_info (
  business_id     uuid primary key references public.businesses(id) on delete cascade,
  address         text not null default '',
  phone           text not null default '',
  whatsapp        text not null default '',
  email           text not null default '',
  instagram       text not null default '',
  map_query       text not null default '',
  logo_url        text not null default '',
  -- Estado del local: auto = según el horario.
  status          public.business_status not null default 'auto',
  status_note     text not null default '',
  status_date     date,                  -- el estado manual solo vale este día
  -- Banner de aviso en la web
  banner_text     text not null default '',
  banner_start    date,
  banner_end      date,
  hours_note      text not null default '',
  hours_label     text not null default '',
  menu_pdf_url    text not null default '',
  created_at      timestamptz not null default now(),
  updated_at      timestamptz not null default now()
);

-- weekday: 1 = lunes … 7 = domingo (ISO). Varias franjas por día permitidas.
create table if not exists public.opening_hours (
  id           uuid primary key default gen_random_uuid(),
  business_id  uuid not null references public.businesses(id) on delete cascade,
  weekday      smallint not null check (weekday between 1 and 7),
  opens        time,
  closes       time,
  closed       boolean not null default false,
  created_at   timestamptz not null default now(),
  updated_at   timestamptz not null default now(),
  check (closed or (opens is not null and closes is not null))
);
create index if not exists opening_hours_biz_idx on public.opening_hours(business_id, weekday);

create table if not exists public.hours_exceptions (
  id           uuid primary key default gen_random_uuid(),
  business_id  uuid not null references public.businesses(id) on delete cascade,
  day          date not null,
  closed       boolean not null default true,
  opens        time,
  closes       time,
  note         text not null default '',
  created_at   timestamptz not null default now(),
  updated_at   timestamptz not null default now(),
  unique (business_id, day)
);

-- =====================================================================
-- CARTA
-- =====================================================================
create table if not exists public.categories (
  id           uuid primary key default gen_random_uuid(),
  business_id  uuid not null references public.businesses(id) on delete cascade,
  name         text not null check (length(trim(name)) > 0),
  description  text not null default '',
  position     integer not null default 0,
  visible      boolean not null default true,
  available_from time,
  available_to   time,
  created_at   timestamptz not null default now(),
  updated_at   timestamptz not null default now(),
  unique (business_id, name)
);
create index if not exists categories_biz_idx on public.categories(business_id, position);

-- Los 14 alérgenos de declaración obligatoria (Reglamento UE 1169/2011).
create or replace function public.valid_allergens(a text[]) returns boolean
language sql immutable as $$
  select coalesce(a <@ array['gluten','crustaceos','huevos','pescado','cacahuetes','soja',
    'lacteos','frutos_cascara','apio','mostaza','sesamo','sulfitos','altramuces','moluscos'], true)
$$;

create table if not exists public.products (
  id             uuid primary key default gen_random_uuid(),
  business_id    uuid not null references public.businesses(id) on delete cascade,
  category_id    uuid references public.categories(id) on delete set null,
  name           text not null check (length(trim(name)) > 0),
  description    text not null default '',
  price          numeric(8,2) check (price is null or price > 0),  -- null = "Sin precio", nunca 0 €
  photo_url      text not null default '',
  tags           text[] not null default '{}'
                 check (tags <@ array['recomendado','novedad','vegetariano','sin_gluten','vegano']),
  allergens      text[] not null default '{}' check (public.valid_allergens(allergens)),
  allergens_reviewed boolean not null default false,
  active         boolean not null default true,
  sold_out_on    date,                   -- agotado solo ese día; mañana vuelve solo
  position       integer not null default 0,
  available_from time,
  available_to   time,
  internal_notes text not null default '',
  created_at     timestamptz not null default now(),
  updated_at     timestamptz not null default now()
);
create index if not exists products_biz_idx on public.products(business_id, category_id, position);

create table if not exists public.price_history (
  id           uuid primary key default gen_random_uuid(),
  business_id  uuid not null references public.businesses(id) on delete cascade,
  product_id   uuid not null references public.products(id) on delete cascade,
  old_price    numeric(8,2),
  new_price    numeric(8,2),
  changed_by   uuid,
  created_at   timestamptz not null default now()
);
create index if not exists price_history_product_idx on public.price_history(product_id, created_at desc);

create or replace function public.log_price_change() returns trigger
language plpgsql security definer set search_path = public as $$
begin
  if tg_op = 'INSERT' or new.price is distinct from old.price then
    insert into public.price_history(business_id, product_id, old_price, new_price, changed_by)
    values (new.business_id, new.id, case when tg_op = 'UPDATE' then old.price end, new.price, auth.uid());
  end if;
  return new;
end $$;

-- =====================================================================
-- FOTOS DE LA WEB
-- =====================================================================
create table if not exists public.photos (
  id            uuid primary key default gen_random_uuid(),
  business_id   uuid not null references public.businesses(id) on delete cascade,
  storage_path  text not null default '',
  url           text not null,
  alt           text not null default '',
  description   text not null default '',
  position      integer not null default 0,
  placements    text[] not null default '{}'
                check (placements <@ array['inicio','historia','galeria','ven']),
  width         integer,
  height        integer,
  created_at    timestamptz not null default now(),
  updated_at    timestamptz not null default now()
);
create index if not exists photos_biz_idx on public.photos(business_id, position);

-- =====================================================================
-- AUDITORÍA (inmutable)
-- =====================================================================
create table if not exists public.activity_log (
  id           bigint generated always as identity primary key,
  business_id  uuid not null references public.businesses(id) on delete cascade,
  user_id      uuid,
  actor_name   text not null default '',
  action       text not null check (action in ('insert','update','delete')),
  entity       text not null,
  entity_id    text,
  summary      text not null default '',
  before       jsonb,
  after        jsonb,
  created_at   timestamptz not null default now()
);
create index if not exists activity_biz_idx on public.activity_log(business_id, created_at desc);

-- Nadie (ni el propietario) puede modificar ni borrar el registro.
create or replace function public.block_activity_changes() returns trigger
language plpgsql as $$
begin
  raise exception 'El registro de actividad no se puede modificar';
end $$;

drop trigger if exists activity_immutable on public.activity_log;
create trigger activity_immutable before update or delete on public.activity_log
  for each row when (pg_trigger_depth() = 0 and current_setting('bloom.purge', true) is distinct from 'on')
  execute function public.block_activity_changes();

create or replace function public.log_activity() returns trigger
language plpgsql security definer set search_path = public as $$
declare
  rec      jsonb := case when tg_op = 'DELETE' then to_jsonb(old) else to_jsonb(new) end;
  bid      uuid  := coalesce((rec->>'business_id')::uuid, (rec->>'id')::uuid);
  label    text  := coalesce(rec->>'name', rec->>'description', rec->>'display_name', rec->>'day', '');
  actor    text;
  chg_old  jsonb;
  chg_new  jsonb;
begin
  if tg_table_name = 'businesses' then bid := (rec->>'id')::uuid; end if;
  if not exists (select 1 from public.businesses where id = bid) then
    return null; -- el negocio se está borrando
  end if;

  if tg_op = 'UPDATE' then
    select jsonb_object_agg(key, value) into chg_new
      from jsonb_each(to_jsonb(new)) where key <> 'updated_at' and to_jsonb(old)->key is distinct from value;
    if chg_new is null then return null; end if;
    select jsonb_object_agg(key, to_jsonb(old)->key) into chg_old from jsonb_object_keys(chg_new) key;
  elsif tg_op = 'INSERT' then
    chg_new := to_jsonb(new);
  else
    chg_old := to_jsonb(old);
  end if;

  select display_name into actor from public.memberships
   where business_id = bid and user_id = auth.uid();

  insert into public.activity_log(business_id, user_id, actor_name, action, entity, entity_id, summary, before, after)
  values (bid, auth.uid(), coalesce(nullif(actor, ''), 'Sistema'), lower(tg_op), tg_table_name,
          rec->>'id', label, chg_old, chg_new);
  return null;
end $$;

-- =====================================================================
-- TRIGGERS
-- =====================================================================
do $$
declare t text;
begin
  foreach t in array array['businesses','memberships','business_info','opening_hours','hours_exceptions',
                           'categories','products','photos'] loop
    execute format('drop trigger if exists touch on public.%I', t);
    execute format('create trigger touch before update on public.%I for each row execute function public.touch_updated_at()', t);
    execute format('drop trigger if exists audit on public.%I', t);
    execute format('create trigger audit after insert or update or delete on public.%I for each row execute function public.log_activity()', t);
  end loop;
end $$;

drop trigger if exists price_history on public.products;
create trigger price_history after insert or update of price on public.products
  for each row execute function public.log_price_change();

-- Un producto solo puede ir en una categoría del mismo negocio.
create or replace function public.check_product_category() returns trigger
language plpgsql as $$
begin
  if new.category_id is not null and not exists (
    select 1 from public.categories c where c.id = new.category_id and c.business_id = new.business_id) then
    raise exception 'La categoría no pertenece a este negocio';
  end if;
  return new;
end $$;
drop trigger if exists product_category on public.products;
create trigger product_category before insert or update of category_id, business_id on public.products
  for each row execute function public.check_product_category();

-- Nadie puede cambiar de negocio una fila existente.
create or replace function public.lock_business_id() returns trigger
language plpgsql as $$
begin
  if new.business_id is distinct from old.business_id then
    raise exception 'No se puede mover un registro a otro negocio';
  end if;
  return new;
end $$;
do $$
declare t text;
begin
  foreach t in array array['memberships','business_info','opening_hours','hours_exceptions',
                           'categories','products','photos'] loop
    execute format('drop trigger if exists lock_biz on public.%I', t);
    execute format('create trigger lock_biz before update on public.%I for each row execute function public.lock_business_id()', t);
  end loop;
end $$;

-- Siempre debe quedar al menos un propietario.
create or replace function public.keep_one_owner() returns trigger
language plpgsql as $$
begin
  if old.role = 'owner' and (tg_op = 'DELETE' or new.role <> 'owner')
     and exists (select 1 from public.businesses where id = old.business_id)
     and not exists (select 1 from public.memberships
                     where business_id = old.business_id and role = 'owner' and id <> old.id) then
    raise exception 'El negocio necesita al menos un propietario';
  end if;
  return coalesce(new, old);
end $$;
drop trigger if exists keep_owner on public.memberships;
create trigger keep_owner before update or delete on public.memberships
  for each row execute function public.keep_one_owner();

-- =====================================================================
-- SEGURIDAD POR FILAS (RLS): cada negocio solo ve lo suyo
-- =====================================================================
alter table public.businesses       enable row level security;
alter table public.memberships      enable row level security;
alter table public.business_info    enable row level security;
alter table public.opening_hours    enable row level security;
alter table public.hours_exceptions enable row level security;
alter table public.categories       enable row level security;
alter table public.products         enable row level security;
alter table public.price_history    enable row level security;
alter table public.photos           enable row level security;
alter table public.activity_log     enable row level security;

-- Negocios: los miembros lo ven; solo el propietario lo cambia.
drop policy if exists biz_select on public.businesses;
create policy biz_select on public.businesses for select to authenticated using (public.has_role(id));
drop policy if exists biz_update on public.businesses;
create policy biz_update on public.businesses for update to authenticated
  using (public.has_role(id, array['owner']::public.member_role[]))
  with check (public.has_role(id, array['owner']::public.member_role[]));

-- Miembros: todos ven el equipo; propietario gestiona todo, encargado solo empleados.
drop policy if exists mem_select on public.memberships;
create policy mem_select on public.memberships for select to authenticated using (public.has_role(business_id));
drop policy if exists mem_insert on public.memberships;
create policy mem_insert on public.memberships for insert to authenticated with check (
  public.has_role(business_id, array['owner']::public.member_role[])
  or (role = 'staff' and public.is_editor(business_id)));
drop policy if exists mem_update on public.memberships;
create policy mem_update on public.memberships for update to authenticated
  using (public.has_role(business_id, array['owner']::public.member_role[])
         or (role = 'staff' and public.is_editor(business_id)))
  with check (public.has_role(business_id, array['owner']::public.member_role[])
         or (role = 'staff' and public.is_editor(business_id)));
drop policy if exists mem_delete on public.memberships;
create policy mem_delete on public.memberships for delete to authenticated using (
  public.has_role(business_id, array['owner']::public.member_role[])
  or (role = 'staff' and public.is_editor(business_id)));

-- Tablas del negocio: miembros leen, propietario y encargado escriben.
do $$
declare t text;
begin
  foreach t in array array['business_info','opening_hours','hours_exceptions','categories','products','photos'] loop
    execute format('drop policy if exists sel on public.%I', t);
    execute format('create policy sel on public.%I for select to authenticated using (public.has_role(business_id))', t);
    execute format('drop policy if exists ins on public.%I', t);
    execute format('create policy ins on public.%I for insert to authenticated with check (public.is_editor(business_id))', t);
    execute format('drop policy if exists upd on public.%I', t);
    execute format('create policy upd on public.%I for update to authenticated using (public.is_editor(business_id)) with check (public.is_editor(business_id))', t);
    execute format('drop policy if exists del on public.%I', t);
    execute format('create policy del on public.%I for delete to authenticated using (public.is_editor(business_id))', t);
  end loop;
end $$;

-- Historial de precios y actividad: solo lectura para el equipo.
drop policy if exists sel on public.price_history;
create policy sel on public.price_history for select to authenticated using (public.has_role(business_id));
drop policy if exists sel on public.activity_log;
create policy sel on public.activity_log for select to authenticated using (public.has_role(business_id));

revoke all on public.activity_log from anon;
revoke insert, update, delete on public.activity_log, public.price_history from authenticated;

-- =====================================================================
-- FUNCIONES DEL PANEL
-- =====================================================================

-- Empleados: marcar o quitar "agotado hoy" sin poder tocar nada más.
create or replace function public.set_sold_out(p_product uuid, p_sold_out boolean)
returns void language plpgsql security definer set search_path = public as $$
declare bid uuid;
begin
  select business_id into bid from public.products where id = p_product;
  if bid is null or not public.has_role(bid) then
    raise exception 'Sin permiso';
  end if;
  update public.products
     set sold_out_on = case when p_sold_out then public.today_madrid() end
   where id = p_product;
end $$;

-- Encargado/propietario: subir o bajar precios un % (solo los que tienen precio).
create or replace function public.bulk_adjust_prices(p_business uuid, p_percent numeric, p_category uuid default null)
returns integer language plpgsql security definer set search_path = public as $$
declare n integer;
begin
  if not public.is_editor(p_business) then raise exception 'Sin permiso'; end if;
  if p_percent is null or p_percent <= -90 or p_percent > 300 then raise exception 'Porcentaje no válido'; end if;
  update public.products
     set price = round(price * (1 + p_percent / 100.0), 2)
   where business_id = p_business and price is not null
     and (p_category is null or category_id = p_category);
  get diagnostics n = row_count;
  return n;
end $$;

-- Reordenar en un solo paso (lista de ids en el orden nuevo).
create or replace function public.reorder(p_table text, p_ids uuid[])
returns void language plpgsql security definer set search_path = public as $$
declare bid uuid;
begin
  if p_table not in ('categories','products','photos') then raise exception 'Tabla no válida'; end if;
  execute format('select business_id from public.%I where id = $1', p_table) into bid using p_ids[1];
  if bid is null or not public.is_editor(bid) then raise exception 'Sin permiso'; end if;
  execute format(
    'update public.%I t set position = x.ord from unnest($1) with ordinality as x(id, ord)
      where t.id = x.id and t.business_id = $2', p_table) using p_ids, bid;
end $$;

-- Añadir a alguien al equipo por su email (la persona debe tener ya cuenta;
-- se invita desde Supabase → Authentication → Invite user).
create or replace function public.add_member_by_email(p_business uuid, p_email text,
  p_role public.member_role, p_name text default '')
returns uuid language plpgsql security definer set search_path = public, auth as $$
declare uid uuid; mid uuid;
begin
  if not (public.has_role(p_business, array['owner']::public.member_role[])
          or (p_role = 'staff' and public.is_editor(p_business))) then
    raise exception 'Sin permiso';
  end if;
  select id into uid from auth.users where lower(email) = lower(trim(p_email));
  if uid is null then
    raise exception 'No existe ninguna cuenta con ese email. Invítala primero.';
  end if;
  insert into public.memberships(business_id, user_id, role, display_name)
  values (p_business, uid, p_role, coalesce(nullif(trim(p_name), ''), split_part(p_email, '@', 1)))
  on conflict (business_id, user_id) do update set role = excluded.role
  returning id into mid;
  return mid;
end $$;

-- Exportar todos los datos del negocio (botón "Descargar todos mis datos").
create or replace function public.export_business(p_business uuid)
returns jsonb language plpgsql stable security definer set search_path = public as $$
begin
  if not public.is_editor(p_business) then raise exception 'Sin permiso'; end if;
  return jsonb_build_object(
    'exportado', now(),
    'negocio',       (select to_jsonb(b) from public.businesses b where id = p_business),
    'datos',         (select to_jsonb(i) from public.business_info i where business_id = p_business),
    'horario',       (select coalesce(jsonb_agg(h order by weekday, opens), '[]') from public.opening_hours h where business_id = p_business),
    'excepciones',   (select coalesce(jsonb_agg(e order by day), '[]') from public.hours_exceptions e where business_id = p_business),
    'categorias',    (select coalesce(jsonb_agg(c order by position), '[]') from public.categories c where business_id = p_business),
    'productos',     (select coalesce(jsonb_agg(p order by position), '[]') from public.products p where business_id = p_business),
    'precios',       (select coalesce(jsonb_agg(ph order by created_at), '[]') from public.price_history ph where business_id = p_business),
    'fotos',         (select coalesce(jsonb_agg(f order by position), '[]') from public.photos f where business_id = p_business),
    'equipo',        (select coalesce(jsonb_agg(jsonb_build_object('nombre', display_name, 'rol', role)), '[]') from public.memberships where business_id = p_business),
    'actividad',     (select coalesce(jsonb_agg(a order by created_at), '[]') from public.activity_log a where business_id = p_business)
  );
end $$;

-- =====================================================================
-- WEB PÚBLICA: una sola llamada con todo lo que la web necesita.
-- No expone notas internas, equipo ni actividad.
-- =====================================================================
create or replace function public.public_site(p_slug text)
returns jsonb language plpgsql stable security definer set search_path = public as $$
declare
  b        public.businesses;
  info     public.business_info;
  today    date := public.today_madrid();
  now_t    time := (now() at time zone 'Europe/Madrid')::time;
  dow      int  := extract(isodow from today);
  exc      public.hours_exceptions;
  is_open  boolean;
  state    text;
begin
  select * into b from public.businesses where slug = p_slug;
  if b.id is null then return null; end if;
  select * into info from public.business_info where business_id = b.id;
  select * into exc from public.hours_exceptions where business_id = b.id and day = today;

  if info.status is not null and info.status <> 'auto' and info.status_date = today then
    state := info.status::text;
  elsif exc.id is not null and exc.closed then
    state := 'closed';
  else
    if exc.id is not null then
      is_open := now_t >= exc.opens and now_t < exc.closes;
    else
      select exists (select 1 from public.opening_hours h where h.business_id = b.id and h.weekday = dow
                     and not h.closed and now_t >= h.opens and now_t < h.closes) into is_open;
    end if;
    state := case when is_open then 'open' else 'closed' end;
  end if;

  return jsonb_build_object(
    'name', b.name,
    'status', state,
    'status_note', case when info.status_date = today then info.status_note else '' end,
    'info', jsonb_build_object(
      'address', info.address, 'phone', info.phone, 'whatsapp', info.whatsapp, 'email', info.email,
      'instagram', info.instagram, 'map_query', info.map_query, 'logo_url', info.logo_url,
      'hours_label', info.hours_label, 'hours_note', info.hours_note, 'menu_pdf_url', info.menu_pdf_url),
    'banner', case when info.banner_text <> ''
                    and (info.banner_start is null or info.banner_start <= today)
                    and (info.banner_end is null or info.banner_end >= today)
                   then info.banner_text else '' end,
    'hours', (select coalesce(jsonb_agg(jsonb_build_object('weekday', weekday, 'opens', to_char(opens, 'HH24:MI'),
                                 'closes', to_char(closes, 'HH24:MI'), 'closed', closed) order by weekday, opens), '[]')
                from public.opening_hours where business_id = b.id),
    'exceptions', (select coalesce(jsonb_agg(jsonb_build_object('day', day, 'closed', closed,
                     'opens', to_char(opens, 'HH24:MI'), 'closes', to_char(closes, 'HH24:MI'), 'note', note) order by day), '[]')
                from public.hours_exceptions where business_id = b.id and day between today and today + 60),
    'menu', (select coalesce(jsonb_agg(jsonb_build_object(
                'name', c.name, 'description', c.description,
                'products', (select coalesce(jsonb_agg(jsonb_build_object(
                     'name', p.name, 'description', p.description, 'price', p.price,
                     'photo_url', p.photo_url, 'tags', p.tags, 'allergens', p.allergens,
                     'sold_out', coalesce(p.sold_out_on = today, false)) order by p.position, p.name), '[]')
                   from public.products p where p.category_id = c.id and p.active))
              order by c.position), '[]')
             from public.categories c where c.business_id = b.id and c.visible),
    'photos', (select coalesce(jsonb_agg(jsonb_build_object('url', url, 'alt', alt, 'description', description,
                  'placements', placements, 'width', width, 'height', height) order by position), '[]')
               from public.photos where business_id = b.id)
  );
end $$;

-- ---------- Permisos de ejecución ----------
revoke execute on all functions in schema public from public, anon;
grant execute on function public.public_site(text) to anon, authenticated;
grant execute on function public.has_role(uuid, public.member_role[]), public.is_editor(uuid),
  public.set_sold_out(uuid, boolean), public.bulk_adjust_prices(uuid, numeric, uuid),
  public.reorder(text, uuid[]), public.add_member_by_email(uuid, text, public.member_role, text),
  public.export_business(uuid), public.today_madrid(), public.valid_allergens(text[])
  to authenticated;
