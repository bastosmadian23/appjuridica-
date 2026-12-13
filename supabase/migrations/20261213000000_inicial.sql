-- Esquema inicial de la app jurídica.
-- Todo pertenece a un "estudio". Cada usuario nuevo recibe su propio estudio y queda
-- como titular; más adelante se pueden sumar miembros al mismo estudio.
-- La seguridad (RLS) garantiza que cada usuario sólo vea los datos de sus estudios.

create extension if not exists pgcrypto;

-- ------------------------------------------------------------------ Estudios y miembros

create table public.estudios (
  id uuid primary key default gen_random_uuid(),
  nombre text not null default 'Mi estudio',
  creado_en timestamptz not null default now()
);

create type public.rol_miembro as enum ('titular', 'abogado', 'asistente');

create table public.miembros (
  estudio_id uuid not null references public.estudios(id) on delete cascade,
  usuario_id uuid not null references auth.users(id) on delete cascade,
  rol public.rol_miembro not null default 'abogado',
  creado_en timestamptz not null default now(),
  primary key (estudio_id, usuario_id)
);
create index miembros_usuario_idx on public.miembros (usuario_id);

-- Función auxiliar para las políticas. SECURITY DEFINER evita la recursión de RLS
-- sobre la tabla miembros; search_path fijo por seguridad.
create or replace function public.es_miembro(p_estudio uuid)
returns boolean
language sql
stable
security definer
set search_path = public
as $$
  select exists (
    select 1 from public.miembros m
    where m.estudio_id = p_estudio and m.usuario_id = auth.uid()
  );
$$;

create or replace function public.es_titular(p_estudio uuid)
returns boolean
language sql
stable
security definer
set search_path = public
as $$
  select exists (
    select 1 from public.miembros m
    where m.estudio_id = p_estudio and m.usuario_id = auth.uid() and m.rol = 'titular'
  );
$$;

alter table public.estudios enable row level security;
alter table public.miembros enable row level security;

create policy "ver mis estudios" on public.estudios
  for select to authenticated using (public.es_miembro(id));
create policy "el titular edita el estudio" on public.estudios
  for update to authenticated using (public.es_titular(id)) with check (public.es_titular(id));

create policy "ver miembros de mis estudios" on public.miembros
  for select to authenticated using (public.es_miembro(estudio_id));
create policy "el titular agrega miembros" on public.miembros
  for insert to authenticated with check (public.es_titular(estudio_id));
create policy "el titular cambia roles" on public.miembros
  for update to authenticated using (public.es_titular(estudio_id)) with check (public.es_titular(estudio_id));
create policy "el titular quita miembros" on public.miembros
  for delete to authenticated using (public.es_titular(estudio_id));

-- Al registrarse, cada usuario recibe su estudio y queda como titular.
create or replace function public.crear_estudio_para_usuario_nuevo()
returns trigger
language plpgsql
security definer
set search_path = public
as $$
declare
  nuevo uuid;
begin
  insert into public.estudios (nombre)
  values (coalesce(nullif(new.raw_user_meta_data->>'estudio', ''), 'Mi estudio'))
  returning id into nuevo;
  insert into public.miembros (estudio_id, usuario_id, rol) values (nuevo, new.id, 'titular');
  return new;
end;
$$;

create trigger al_crear_usuario
  after insert on auth.users
  for each row execute function public.crear_estudio_para_usuario_nuevo();

-- ------------------------------------------------------------------ Datos del estudio

create type public.jurisdiccion as enum ('nacional', 'buenos_aires', 'caba', 'otra');

create table public.clientes (
  id uuid primary key default gen_random_uuid(),
  estudio_id uuid not null references public.estudios(id) on delete cascade,
  creado_en timestamptz not null default now(),
  nombre text not null check (length(nombre) between 1 and 200),
  telefono text not null default '',
  email text not null default '',
  documento text not null default '',
  notas text not null default ''
);

create table public.causas (
  id uuid primary key default gen_random_uuid(),
  estudio_id uuid not null references public.estudios(id) on delete cascade,
  creado_en timestamptz not null default now(),
  caratula text not null check (length(caratula) between 1 and 500),
  expediente text not null default '',
  jurisdiccion public.jurisdiccion not null default 'nacional',
  fuero text not null default '',
  juzgado text not null default '',
  cliente_id uuid references public.clientes(id) on delete set null,
  estado text not null default 'activa' check (estado in ('activa', 'en_pausa', 'archivada')),
  notas text not null default ''
);

create table public.eventos (
  id uuid primary key default gen_random_uuid(),
  estudio_id uuid not null references public.estudios(id) on delete cascade,
  creado_en timestamptz not null default now(),
  causa_id uuid references public.causas(id) on delete cascade,
  tipo text not null default 'plazo' check (tipo in ('plazo', 'audiencia', 'tarea')),
  titulo text not null check (length(titulo) between 1 and 300),
  fecha date not null,
  hora text not null default '',
  lugar text not null default '',
  notificado_el date,
  dias_habiles int check (dias_habiles is null or dias_habiles between 1 and 365),
  completado boolean not null default false
);

create table public.honorarios (
  id uuid primary key default gen_random_uuid(),
  estudio_id uuid not null references public.estudios(id) on delete cascade,
  creado_en timestamptz not null default now(),
  cliente_id uuid references public.clientes(id) on delete set null,
  causa_id uuid references public.causas(id) on delete set null,
  concepto text not null,
  monto_total numeric(14, 2) not null check (monto_total >= 0),
  cuotas int not null default 1 check (cuotas between 1 and 120),
  primera_cuota date not null
);

create table public.pagos (
  id uuid primary key default gen_random_uuid(),
  estudio_id uuid not null references public.estudios(id) on delete cascade,
  creado_en timestamptz not null default now(),
  honorario_id uuid not null references public.honorarios(id) on delete cascade,
  monto numeric(14, 2) not null check (monto > 0),
  fecha date not null,
  medio text not null default 'transferencia'
    check (medio in ('efectivo', 'transferencia', 'mercado_pago', 'cheque', 'otro')),
  nota text not null default ''
);

create table public.dias_inhabiles (
  id uuid primary key default gen_random_uuid(),
  estudio_id uuid not null references public.estudios(id) on delete cascade,
  creado_en timestamptz not null default now(),
  fecha date not null,
  motivo text not null,
  jurisdiccion text not null default 'todas'
    check (jurisdiccion in ('todas', 'nacional', 'buenos_aires', 'caba', 'otra'))
);

create index clientes_estudio_idx on public.clientes (estudio_id);
create index causas_estudio_idx on public.causas (estudio_id);
create index eventos_estudio_fecha_idx on public.eventos (estudio_id, fecha);
create index honorarios_estudio_idx on public.honorarios (estudio_id);
create index pagos_estudio_idx on public.pagos (estudio_id);
create index pagos_honorario_idx on public.pagos (honorario_id);
create index dias_inhabiles_estudio_idx on public.dias_inhabiles (estudio_id, fecha);

-- Las mismas cuatro políticas para cada tabla del estudio.
do $$
declare
  t text;
begin
  foreach t in array array['clientes', 'causas', 'eventos', 'honorarios', 'pagos', 'dias_inhabiles'] loop
    execute format('alter table public.%I enable row level security', t);
    execute format('create policy "leer" on public.%I for select to authenticated using (public.es_miembro(estudio_id))', t);
    execute format('create policy "crear" on public.%I for insert to authenticated with check (public.es_miembro(estudio_id))', t);
    execute format('create policy "editar" on public.%I for update to authenticated using (public.es_miembro(estudio_id)) with check (public.es_miembro(estudio_id))', t);
    execute format('create policy "borrar" on public.%I for delete to authenticated using (public.es_miembro(estudio_id))', t);
  end loop;
end;
$$;
