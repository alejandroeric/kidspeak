-- English Adventure · Etapa 6: "Mi cuaderno de repaso" (cajas Leitner).
-- Se aplica a mano, igual que 001 a 003 (no como migración del proyecto compartido).
--
-- Una fila por cosa que le costó: una estructura (parte de un tema) o una palabra. La app la crea
-- y la actualiza al repasar (caja y próxima fecha); las fechas las calcula el código de la app.
-- No se borran: lo aprendido queda con aprendido = true.

create table kidspeak.cuaderno (
  adulto_id uuid not null default auth.uid() references auth.users (id) on delete cascade,
  perfil_id uuid not null references kidspeak.perfiles (id) on delete cascade,
  tipo text not null check (tipo in ('estructura', 'palabra')),
  tema text not null check (char_length(tema) between 1 and 40),
  -- Estructura: id de la parte del tema. Palabra: la palabra en minúsculas.
  clave text not null check (char_length(clave) between 1 and 60),
  caja smallint not null check (caja between 1 and 5),
  proximo date not null,
  aprendido boolean not null default false,
  ultimo_ejercicio text not null check (char_length(ultimo_ejercicio) between 1 and 60),
  actualizado_en timestamptz not null,
  primary key (perfil_id, tipo, tema, clave)
);

create index cuaderno_adulto_id_idx on kidspeak.cuaderno (adulto_id);

alter table kidspeak.cuaderno enable row level security;

create policy "adulto miembro ve su cuaderno"
  on kidspeak.cuaderno for select
  to authenticated
  using (
    (select auth.uid()) = adulto_id
    and exists (select 1 from kidspeak.miembros m where m.usuario_id = (select auth.uid()))
  );

-- Además de ser miembro, el perfil tiene que ser suyo.
create policy "adulto miembro anota en el cuaderno de sus perfiles"
  on kidspeak.cuaderno for insert
  to authenticated
  with check (
    (select auth.uid()) = adulto_id
    and exists (select 1 from kidspeak.miembros m where m.usuario_id = (select auth.uid()))
    and exists (select 1 from kidspeak.perfiles p where p.id = perfil_id and p.adulto_id = (select auth.uid()))
  );

-- using y with check: nadie puede pasarle una fila suya a otro adulto ni a otro perfil.
create policy "adulto miembro actualiza el cuaderno de sus perfiles"
  on kidspeak.cuaderno for update
  to authenticated
  using (
    (select auth.uid()) = adulto_id
    and exists (select 1 from kidspeak.miembros m where m.usuario_id = (select auth.uid()))
  )
  with check (
    (select auth.uid()) = adulto_id
    and exists (select 1 from kidspeak.miembros m where m.usuario_id = (select auth.uid()))
    and exists (select 1 from kidspeak.perfiles p where p.id = perfil_id and p.adulto_id = (select auth.uid()))
  );

grant select, insert, update on kidspeak.cuaderno to authenticated;
grant all on kidspeak.cuaderno to service_role;
