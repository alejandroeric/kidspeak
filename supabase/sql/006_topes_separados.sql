-- English Adventure · Etapa 9c: topes de IA separados.
-- Se aplica a mano, igual que 001 a 005 (no como migración del proyecto compartido).
--
-- Antes había un solo tope diario para todo. Ahora se cuentan aparte:
--   - 'tarea': leer una tarea o cambiarle el nivel (la parte cara: escribe una unidad entera).
--   - 'ayuda': una ayuda nueva de Katy (casi gratis), para que no gaste el cupo de las tareas.
-- Los números los pone el servidor (AI_TOPE_TAREAS y AI_TOPE_AYUDAS).
--
-- Orden para no cortar el servicio: 1) esta parte, 2) desplegar las funciones, 3) el bloque del final.

alter table kidspeak.ai_usage add column tipo text not null default 'tarea' check (tipo in ('tarea', 'ayuda'));
alter table kidspeak.ai_usage drop constraint ai_usage_pkey;
alter table kidspeak.ai_usage add primary key (usuario_id, dia, tipo);

-- Igual que la anterior (UPDATE con "llamadas < tope": atómico), pero por tipo.
create function kidspeak.sumar_llamada(p_usuario uuid, p_tope integer, p_tipo text)
returns boolean
language plpgsql
security invoker
set search_path = ''
as $$
declare
  hoy date := (now() at time zone 'America/Argentina/Buenos_Aires')::date;
begin
  insert into kidspeak.ai_usage (usuario_id, dia, tipo, llamadas)
  values (p_usuario, hoy, p_tipo, 0)
  on conflict (usuario_id, dia, tipo) do nothing;

  update kidspeak.ai_usage
  set llamadas = llamadas + 1
  where usuario_id = p_usuario and dia = hoy and tipo = p_tipo and llamadas < p_tope;

  return found;
end;
$$;

-- Solo el servidor la puede llamar.
revoke execute on function kidspeak.sumar_llamada(uuid, integer, text) from public, anon, authenticated;
grant execute on function kidspeak.sumar_llamada(uuid, integer, text) to service_role;

-- 3) Después de desplegar las funciones nuevas: la versión vieja ya no la usa nadie.
-- drop function kidspeak.sumar_llamada(uuid, integer);
