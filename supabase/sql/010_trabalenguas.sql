-- English Adventure: trabalenguas de cada tema para "Practicá cómo suena".
-- Se aplica a mano, igual que 001 a 009 (no como migración del proyecto compartido).
-- Orden: 1) este archivo, 2) desplegar la función trabalenguas.
--
-- Una fila por perfil y tema: no depende de la tarea cargada, así rehacerla o borrarla no los vuelve a cobrar.
-- La escribe SOLO el servidor, después de los controles. La app solo la lee.

create table kidspeak.trabalenguas (
  id uuid primary key default gen_random_uuid(),
  adulto_id uuid not null references auth.users (id) on delete cascade,
  perfil_id uuid not null references kidspeak.perfiles (id) on delete cascade,
  tema text not null check (char_length(tema) between 1 and 40),
  -- [{ texto, traduccion, sonido }]
  contenido jsonb not null,
  -- Cuántas veces se le pidieron a la IA (como mucho 2, lo controla el servidor).
  intentos smallint not null check (intentos between 1 and 10),
  creado_en timestamptz not null default now(),
  unique (perfil_id, tema)
);
create index trabalenguas_adulto_id_idx on kidspeak.trabalenguas (adulto_id);

alter table kidspeak.trabalenguas enable row level security;

create policy "adulto miembro ve los trabalenguas de sus perfiles"
  on kidspeak.trabalenguas for select
  to authenticated
  using (
    (select auth.uid()) = adulto_id
    and exists (select 1 from kidspeak.miembros m where m.usuario_id = (select auth.uid()))
  );

grant select on kidspeak.trabalenguas to authenticated;
grant all on kidspeak.trabalenguas to service_role;

-- Su propio tope diario (AI_TOPE_TRABALENGUAS).
alter table kidspeak.ai_usage drop constraint ai_usage_tipo_check;
alter table kidspeak.ai_usage add constraint ai_usage_tipo_check check (tipo in ('tarea', 'ayuda', 'material', 'trabalenguas'));
