-- Seguridad y rendimiento, según los avisos de Supabase.
-- 1) Las funciones auxiliares de las políticas pasan a un esquema privado que la API no expone,
--    así no se pueden llamar por /rest/v1/rpc.
-- 2) La función del trigger de registro no la puede ejecutar nadie desde la API.
-- 3) Índices para las claves foráneas.

create schema if not exists privado;
revoke all on schema privado from public;
grant usage on schema privado to authenticated;

create or replace function privado.es_miembro(p_estudio uuid)
returns boolean
language sql
stable
security definer
set search_path = ''
as $$
  select exists (
    select 1 from public.miembros m
    where m.estudio_id = p_estudio and m.usuario_id = (select auth.uid())
  );
$$;

create or replace function privado.es_titular(p_estudio uuid)
returns boolean
language sql
stable
security definer
set search_path = ''
as $$
  select exists (
    select 1 from public.miembros m
    where m.estudio_id = p_estudio and m.usuario_id = (select auth.uid()) and m.rol = 'titular'
  );
$$;

revoke all on function privado.es_miembro(uuid) from public;
revoke all on function privado.es_titular(uuid) from public;
grant execute on function privado.es_miembro(uuid) to authenticated;
grant execute on function privado.es_titular(uuid) to authenticated;

-- Rehacer las políticas apuntando al esquema privado.
drop policy "ver mis estudios" on public.estudios;
drop policy "el titular edita el estudio" on public.estudios;
drop policy "ver miembros de mis estudios" on public.miembros;
drop policy "el titular agrega miembros" on public.miembros;
drop policy "el titular cambia roles" on public.miembros;
drop policy "el titular quita miembros" on public.miembros;

create policy "ver mis estudios" on public.estudios
  for select to authenticated using (privado.es_miembro(id));
create policy "el titular edita el estudio" on public.estudios
  for update to authenticated using (privado.es_titular(id)) with check (privado.es_titular(id));
create policy "ver miembros de mis estudios" on public.miembros
  for select to authenticated using (privado.es_miembro(estudio_id));
create policy "el titular agrega miembros" on public.miembros
  for insert to authenticated with check (privado.es_titular(estudio_id));
create policy "el titular cambia roles" on public.miembros
  for update to authenticated using (privado.es_titular(estudio_id)) with check (privado.es_titular(estudio_id));
create policy "el titular quita miembros" on public.miembros
  for delete to authenticated using (privado.es_titular(estudio_id));

do $$
declare
  t text;
begin
  foreach t in array array['clientes', 'causas', 'eventos', 'honorarios', 'pagos', 'dias_inhabiles'] loop
    execute format('drop policy "leer" on public.%I', t);
    execute format('drop policy "crear" on public.%I', t);
    execute format('drop policy "editar" on public.%I', t);
    execute format('drop policy "borrar" on public.%I', t);
    execute format('create policy "leer" on public.%I for select to authenticated using (privado.es_miembro(estudio_id))', t);
    execute format('create policy "crear" on public.%I for insert to authenticated with check (privado.es_miembro(estudio_id))', t);
    execute format('create policy "editar" on public.%I for update to authenticated using (privado.es_miembro(estudio_id)) with check (privado.es_miembro(estudio_id))', t);
    execute format('create policy "borrar" on public.%I for delete to authenticated using (privado.es_miembro(estudio_id))', t);
  end loop;
end;
$$;

drop function public.es_miembro(uuid);
drop function public.es_titular(uuid);

-- La función del trigger corre sólo desde el trigger.
alter function public.crear_estudio_para_usuario_nuevo() set search_path = '';
create or replace function public.crear_estudio_para_usuario_nuevo()
returns trigger
language plpgsql
security definer
set search_path = ''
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
revoke all on function public.crear_estudio_para_usuario_nuevo() from public, anon, authenticated;

create index causas_cliente_idx on public.causas (cliente_id);
create index eventos_causa_idx on public.eventos (causa_id);
create index honorarios_causa_idx on public.honorarios (causa_id);
create index honorarios_cliente_idx on public.honorarios (cliente_id);
