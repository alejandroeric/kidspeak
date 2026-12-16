-- English Adventure · Etapa 7: Katy adaptativa.
-- Se aplica a mano, igual que 001 a 004 (no como migración del proyecto compartido).
--
-- Qué ayuda de "¿No entendí?" le sirvió a cada perfil, por tema y tipo de error, para que Katy
-- la use primero la próxima vez. Una fila por combinación; "veces" cuenta cuántas veces sirvió.

create table kidspeak.ayudas_que_sirven (
  adulto_id uuid not null default auth.uid() references auth.users (id) on delete cascade,
  perfil_id uuid not null references kidspeak.perfiles (id) on delete cascade,
  tema text not null check (char_length(tema) between 1 and 40),
  tipo_error text not null check (tipo_error in (
    'general', 'forma-del-verbo', 'falta-ayudante', 'orden', 'trampa-del-espanol', 'palabra-equivocada', 'ortografia'
  )),
  escalon text not null check (escalon in (
    'pista', 'significado', 'regla-simple', 'analogia', 'comparar-espanol', 'bloques-color',
    'ejemplo-cotidiano', 'paso-a-paso', 'modelo-y-repetir'
  )),
  veces integer not null check (veces between 1 and 100000),
  actualizado_en timestamptz not null,
  primary key (perfil_id, tema, tipo_error, escalon)
);

create index ayudas_que_sirven_adulto_id_idx on kidspeak.ayudas_que_sirven (adulto_id);

alter table kidspeak.ayudas_que_sirven enable row level security;

create policy "adulto miembro ve las ayudas de sus perfiles"
  on kidspeak.ayudas_que_sirven for select
  to authenticated
  using (
    (select auth.uid()) = adulto_id
    and exists (select 1 from kidspeak.miembros m where m.usuario_id = (select auth.uid()))
  );

create policy "adulto miembro anota ayudas de sus perfiles"
  on kidspeak.ayudas_que_sirven for insert
  to authenticated
  with check (
    (select auth.uid()) = adulto_id
    and exists (select 1 from kidspeak.miembros m where m.usuario_id = (select auth.uid()))
    and exists (select 1 from kidspeak.perfiles p where p.id = perfil_id and p.adulto_id = (select auth.uid()))
  );

-- using y with check: nadie puede pasarle una fila suya a otro adulto ni a otro perfil.
create policy "adulto miembro actualiza ayudas de sus perfiles"
  on kidspeak.ayudas_que_sirven for update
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

grant select, insert, update on kidspeak.ayudas_que_sirven to authenticated;
grant all on kidspeak.ayudas_que_sirven to service_role;
