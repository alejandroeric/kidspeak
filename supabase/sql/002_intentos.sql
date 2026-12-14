-- English Adventure · Etapa 4a: intentos de ejercicios.
-- Se aplica a mano, igual que 001 (no como migración del proyecto compartido).
--
-- Un intento por ejercicio resuelto en una Misión. Solo se agregan filas: no se editan ni se borran
-- desde la app. Más adelante alimentan el Cuaderno de Errores y la Katy adaptativa.

create table kidspeak.intentos (
  -- Lo genera la app: si la subida se repite por un corte de red, no se duplica.
  id uuid primary key,
  adulto_id uuid not null default auth.uid() references auth.users (id) on delete cascade,
  perfil_id uuid not null references kidspeak.perfiles (id) on delete cascade,
  ejercicio_id text not null check (char_length(ejercicio_id) between 1 and 60),
  tema text not null check (char_length(tema) between 1 and 40),
  estacion text not null check (estacion in ('practica', 'proba', 'repaso')),
  acierto_primer_intento boolean not null,
  intentos smallint not null check (intentos between 1 and 50),
  pistas_usadas smallint not null default 0 check (pistas_usadas between 0 and 10),
  resuelto boolean not null,
  creado_en timestamptz not null
);

create index intentos_adulto_id_idx on kidspeak.intentos (adulto_id);
create index intentos_perfil_id_idx on kidspeak.intentos (perfil_id);

alter table kidspeak.intentos enable row level security;

create policy "adulto miembro ve sus intentos"
  on kidspeak.intentos for select
  to authenticated
  using (
    (select auth.uid()) = adulto_id
    and exists (select 1 from kidspeak.miembros m where m.usuario_id = (select auth.uid()))
  );

-- Además de ser miembro, el perfil tiene que ser suyo.
create policy "adulto miembro guarda intentos de sus perfiles"
  on kidspeak.intentos for insert
  to authenticated
  with check (
    (select auth.uid()) = adulto_id
    and exists (select 1 from kidspeak.miembros m where m.usuario_id = (select auth.uid()))
    and exists (select 1 from kidspeak.perfiles p where p.id = perfil_id and p.adulto_id = (select auth.uid()))
  );

grant select, insert on kidspeak.intentos to authenticated;
grant all on kidspeak.intentos to service_role;
