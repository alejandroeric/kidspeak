-- English Adventure · Etapa 4b: unidades armadas por la IA, caché y tope diario.
-- Se aplica a mano, igual que 001 y 002 (no como migración del proyecto compartido).
--
-- Quién escribe qué:
--   - study_units: SOLO el servidor (Edge Function, service_role), después de pasar todos los
--     controles. La app las lee y el adulto las puede borrar, pero nunca puede guardar una unidad
--     propia: así nada sin controlar llega a la alumna.
--   - ai_cache y ai_usage: solo el servidor. La app no tiene ningún permiso sobre ellas.

-- ---------- Unidades de estudio ----------

create table kidspeak.study_units (
  id uuid primary key default gen_random_uuid(),
  adulto_id uuid not null references auth.users (id) on delete cascade,
  perfil_id uuid not null references kidspeak.perfiles (id) on delete cascade,
  -- Id del tema en el mapa del currículo (por ejemplo "there-is" o "to-be").
  tema text not null check (char_length(tema) between 1 and 40),
  nivel kidspeak.nivel_cefr not null,
  -- "preparado": uno de los 6 temas escritos a mano; "generado": lo armó la IA.
  origen text not null check (origen in ('preparado', 'generado')),
  vocabulario text[] not null default '{}' check (cardinality(vocabulario) <= 60),
  -- Lo que se leyó de la tarea, ya sin nombres propios. La foto no se guarda.
  texto_extraido text not null default '' check (char_length(texto_extraido) <= 6000),
  -- La unidad completa (explicación, ejemplos, ejercicios). La valida el servidor antes de guardar.
  unidad jsonb not null,
  -- Mismo contenido cargado otra vez = misma clave: no se arma de nuevo.
  clave_cache text not null check (char_length(clave_cache) = 64),
  creado_en timestamptz not null default now(),
  unique (perfil_id, clave_cache)
);

create index study_units_adulto_id_idx on kidspeak.study_units (adulto_id);

alter table kidspeak.study_units enable row level security;

create policy "adulto miembro ve sus unidades"
  on kidspeak.study_units for select
  to authenticated
  using (
    (select auth.uid()) = adulto_id
    and exists (select 1 from kidspeak.miembros m where m.usuario_id = (select auth.uid()))
  );

create policy "adulto miembro borra sus unidades"
  on kidspeak.study_units for delete
  to authenticated
  using (
    (select auth.uid()) = adulto_id
    and exists (select 1 from kidspeak.miembros m where m.usuario_id = (select auth.uid()))
  );

grant select, delete on kidspeak.study_units to authenticated;
grant all on kidspeak.study_units to service_role;

-- ---------- Caché de pedidos a la IA (solo servidor) ----------

create table kidspeak.ai_cache (
  -- SHA-256 del tipo de pedido + el contenido (texto sin nombres o foto).
  clave text primary key check (char_length(clave) = 64),
  tipo text not null check (tipo in ('leer-tarea', 'armar-unidad', 'ayuda-nueva')),
  respuesta jsonb not null,
  creado_en timestamptz not null default now()
);

alter table kidspeak.ai_cache enable row level security;
-- Sin políticas: authenticated y anon no ven nada. service_role salta la RLS.
grant all on kidspeak.ai_cache to service_role;

-- ---------- Llamadas a la IA por usuario y por día (solo servidor) ----------

create table kidspeak.ai_usage (
  usuario_id uuid not null references auth.users (id) on delete cascade,
  -- Día en Argentina, para que el tope se reinicie a la medianoche de acá.
  dia date not null default (now() at time zone 'America/Argentina/Buenos_Aires')::date,
  llamadas integer not null default 0 check (llamadas >= 0),
  primary key (usuario_id, dia)
);

alter table kidspeak.ai_usage enable row level security;
grant all on kidspeak.ai_usage to service_role;

-- Suma una llamada si todavía no se llegó al tope y dice si se pudo. El UPDATE con la condición
-- "llamadas < tope" es atómico: dos pedidos al mismo tiempo no pueden pasarse del tope.
-- (plpgsql y no un solo SQL con CTE: el UPDATE no vería la fila recién insertada en la misma sentencia.)
create function kidspeak.sumar_llamada(p_usuario uuid, p_tope integer)
returns boolean
language plpgsql
security invoker
set search_path = ''
as $$
declare
  hoy date := (now() at time zone 'America/Argentina/Buenos_Aires')::date;
begin
  insert into kidspeak.ai_usage (usuario_id, dia, llamadas)
  values (p_usuario, hoy, 0)
  on conflict (usuario_id, dia) do nothing;

  update kidspeak.ai_usage
  set llamadas = llamadas + 1
  where usuario_id = p_usuario and dia = hoy and llamadas < p_tope;

  return found;
end;
$$;

-- Solo el servidor la puede llamar.
revoke execute on function kidspeak.sumar_llamada(uuid, integer) from public, anon, authenticated;
grant execute on function kidspeak.sumar_llamada(uuid, integer) to service_role;
