-- English Adventure · Etapa 10: álbum de stickers.
-- Se aplica a mano, igual que 001 a 007 (no como migración del proyecto compartido).
--
-- stickers: cada sticker que ganó un perfil. Se gana una sola vez y nunca se pierde: solo se
-- agregan filas. Qué sticker toca lo decide el código de la app (src/stickers).
-- dias_practicados: un día por fila, para contar los días que practicó en total (no seguidos).

create table kidspeak.stickers (
  adulto_id uuid not null default auth.uid() references auth.users (id) on delete cascade,
  perfil_id uuid not null references kidspeak.perfiles (id) on delete cascade,
  sticker text not null check (char_length(sticker) between 1 and 60),
  -- Cuándo lo ganó.
  actualizado_en timestamptz not null,
  primary key (perfil_id, sticker)
);

create table kidspeak.dias_practicados (
  adulto_id uuid not null default auth.uid() references auth.users (id) on delete cascade,
  perfil_id uuid not null references kidspeak.perfiles (id) on delete cascade,
  -- El día de la alumna (la fecha de su compu), calculado por la app.
  dia date not null,
  actualizado_en timestamptz not null,
  primary key (perfil_id, dia)
);

create index stickers_adulto_id_idx on kidspeak.stickers (adulto_id);
create index dias_practicados_adulto_id_idx on kidspeak.dias_practicados (adulto_id);

alter table kidspeak.stickers enable row level security;
alter table kidspeak.dias_practicados enable row level security;

create policy "adulto miembro ve los stickers de sus perfiles"
  on kidspeak.stickers for select
  to authenticated
  using (
    (select auth.uid()) = adulto_id
    and exists (select 1 from kidspeak.miembros m where m.usuario_id = (select auth.uid()))
  );

-- Además de ser miembro, el perfil tiene que ser suyo. Sin update ni delete: un sticker no se pierde.
create policy "adulto miembro suma stickers a sus perfiles"
  on kidspeak.stickers for insert
  to authenticated
  with check (
    (select auth.uid()) = adulto_id
    and exists (select 1 from kidspeak.miembros m where m.usuario_id = (select auth.uid()))
    and exists (select 1 from kidspeak.perfiles p where p.id = perfil_id and p.adulto_id = (select auth.uid()))
  );

create policy "adulto miembro ve los dias de sus perfiles"
  on kidspeak.dias_practicados for select
  to authenticated
  using (
    (select auth.uid()) = adulto_id
    and exists (select 1 from kidspeak.miembros m where m.usuario_id = (select auth.uid()))
  );

create policy "adulto miembro anota dias de sus perfiles"
  on kidspeak.dias_practicados for insert
  to authenticated
  with check (
    (select auth.uid()) = adulto_id
    and exists (select 1 from kidspeak.miembros m where m.usuario_id = (select auth.uid()))
    and exists (select 1 from kidspeak.perfiles p where p.id = perfil_id and p.adulto_id = (select auth.uid()))
  );

grant select, insert on kidspeak.stickers to authenticated;
grant select, insert on kidspeak.dias_practicados to authenticated;
grant all on kidspeak.stickers to service_role;
grant all on kidspeak.dias_practicados to service_role;
