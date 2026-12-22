-- English Adventure: ejercicios y preguntas nuevos para repasar un tema ya terminado.
-- Se aplica a mano, igual que 001 a 008 (no como migración del proyecto compartido).
-- Orden: 1) este archivo, 2) desplegar las funciones material-extra y cambiar-nivel.
--
-- material_extra: una fila por perfil y tema (o por tarea cargada). La escribe SOLO el servidor, después de
-- los controles, igual que study_units: así nada sin controlar llega a la alumna. La app solo la lee.

create table kidspeak.material_extra (
  id uuid primary key default gen_random_uuid(),
  adulto_id uuid not null references auth.users (id) on delete cascade,
  perfil_id uuid not null references kidspeak.perfiles (id) on delete cascade,
  -- La tarea cargada de la que sale. Vacío: uno de los 6 temas escritos a mano.
  unidad_id uuid references kidspeak.study_units (id) on delete cascade,
  tema text not null check (char_length(tema) between 1 and 40),
  -- { ejercicios: [...], preguntas: [[5 preguntas], ...] }
  contenido jsonb not null,
  -- Cuántas veces se le pidió a la IA el material de este tema (como mucho 2, lo controla el servidor).
  intentos smallint not null check (intentos between 1 and 10),
  creado_en timestamptz not null default now()
);

-- Una sola fila por tarea cargada, y una sola por tema escrito a mano.
create unique index material_extra_unidad_idx on kidspeak.material_extra (unidad_id) where unidad_id is not null;
create unique index material_extra_tema_idx on kidspeak.material_extra (perfil_id, tema) where unidad_id is null;
create index material_extra_adulto_id_idx on kidspeak.material_extra (adulto_id);
create index material_extra_perfil_id_idx on kidspeak.material_extra (perfil_id);

alter table kidspeak.material_extra enable row level security;

create policy "adulto miembro ve el material de sus perfiles"
  on kidspeak.material_extra for select
  to authenticated
  using (
    (select auth.uid()) = adulto_id
    and exists (select 1 from kidspeak.miembros m where m.usuario_id = (select auth.uid()))
  );

grant select on kidspeak.material_extra to authenticated;
grant all on kidspeak.material_extra to service_role;

-- Su propio tope diario (AI_TOPE_MATERIAL), aparte del de las tareas y las ayudas.
alter table kidspeak.ai_usage drop constraint ai_usage_tipo_check;
alter table kidspeak.ai_usage add constraint ai_usage_tipo_check check (tipo in ('tarea', 'ayuda', 'material'));
