-- KidSpeak · Etapa 2: esquema propio dentro de un proyecto de Supabase compartido.
--
-- Por qué así: el plan gratis ya tiene sus 2 proyectos activos, así que KidSpeak vive en el
-- esquema "kidspeak", separado del resto. Este SQL se aplica a mano (execute_sql o el editor SQL)
-- y NO como migración, para no mezclarse con el historial de migraciones del otro proyecto.
--
-- Pasos manuales en el panel (una sola vez):
--   1. Integrations → Data API → Exposed schemas: agregar "kidspeak".
--   2. Agregar al adulto como miembro (fuera de este archivo, para no publicar su id):
--        insert into kidspeak.miembros (usuario_id) values ('<id de auth.users>');

create schema if not exists kidspeak;

-- Solo usuarios logueados (y el servidor). "anon" no tiene acceso a nada de este esquema.
grant usage on schema kidspeak to authenticated, service_role;

create type kidspeak.nivel_cefr as enum ('preA1', 'A1', 'A2');

-- Lista de permitidos: aunque otra persona tenga cuenta en el proyecto, si no está acá no ve
-- ni guarda nada de KidSpeak (y más adelante, no puede usar la IA).
create table kidspeak.miembros (
  usuario_id uuid primary key references auth.users (id) on delete cascade,
  creado_en timestamptz not null default now()
);

alter table kidspeak.miembros enable row level security;

-- Cada miembro puede ver solo su propia fila (la app la usa para saber si tiene acceso).
-- Nadie puede agregarse solo: no hay políticas de insert, update ni delete.
create policy "miembro ve su fila"
  on kidspeak.miembros for select
  to authenticated
  using ((select auth.uid()) = usuario_id);

grant select on kidspeak.miembros to authenticated;
grant all on kidspeak.miembros to service_role;

-- Perfil de la alumna. Lo administra el adulto dueño de la cuenta.
create table kidspeak.perfiles (
  id uuid primary key default gen_random_uuid(),
  adulto_id uuid not null default auth.uid() references auth.users (id) on delete cascade,
  apodo text not null check (char_length(apodo) between 1 and 30),
  fecha_nacimiento date not null check (fecha_nacimiento > date '2005-01-01'),
  grado smallint not null check (grado between 1 and 7),
  nivel_escuchar kidspeak.nivel_cefr not null default 'preA1',
  nivel_hablar kidspeak.nivel_cefr not null default 'preA1',
  nivel_leer kidspeak.nivel_cefr not null default 'preA1',
  nivel_escribir kidspeak.nivel_cefr not null default 'preA1',
  intereses text[] not null default '{}' check (cardinality(intereses) <= 12),
  -- voz (en-US / en-GB), velocidad, bajo estímulo y tamaño de letra. La app la valida.
  preferencias jsonb not null default '{}'::jsonb,
  creado_en timestamptz not null default now(),
  -- Lo pone la app al editar: con la copia local, gana el cambio más reciente.
  actualizado_en timestamptz not null default now()
);

create index perfiles_adulto_id_idx on kidspeak.perfiles (adulto_id);

alter table kidspeak.perfiles enable row level security;

-- Dueño del perfil Y miembro de KidSpeak. La subconsulta a miembros respeta su propia RLS
-- (cada uno ve solo su fila), así que no hace falta ninguna función SECURITY DEFINER.
create policy "adulto miembro ve sus perfiles"
  on kidspeak.perfiles for select
  to authenticated
  using (
    (select auth.uid()) = adulto_id
    and exists (select 1 from kidspeak.miembros m where m.usuario_id = (select auth.uid()))
  );

create policy "adulto miembro crea perfiles"
  on kidspeak.perfiles for insert
  to authenticated
  with check (
    (select auth.uid()) = adulto_id
    and exists (select 1 from kidspeak.miembros m where m.usuario_id = (select auth.uid()))
  );

create policy "adulto miembro edita sus perfiles"
  on kidspeak.perfiles for update
  to authenticated
  using (
    (select auth.uid()) = adulto_id
    and exists (select 1 from kidspeak.miembros m where m.usuario_id = (select auth.uid()))
  )
  with check (
    (select auth.uid()) = adulto_id
    and exists (select 1 from kidspeak.miembros m where m.usuario_id = (select auth.uid()))
  );

create policy "adulto miembro borra sus perfiles"
  on kidspeak.perfiles for delete
  to authenticated
  using (
    (select auth.uid()) = adulto_id
    and exists (select 1 from kidspeak.miembros m where m.usuario_id = (select auth.uid()))
  );

grant select, insert, update, delete on kidspeak.perfiles to authenticated;
grant all on kidspeak.perfiles to service_role;
grant usage on type kidspeak.nivel_cefr to authenticated;
