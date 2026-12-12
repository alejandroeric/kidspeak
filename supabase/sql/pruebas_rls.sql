-- Prueba de RLS del esquema kidspeak. Todo corre dentro de una transacción que se deshace:
-- no deja datos. Reemplazar <ID_MIEMBRO> por el id de un usuario que esté en kidspeak.miembros.
-- Resultado esperado:
--   miembro ve perfiles      1
--   no-miembro ve perfiles   0
--   no-miembro ve miembros   0
--   no-miembro inserta       bloqueado: 42501
--   anon lee perfiles        bloqueado: 42501

begin;
create temp table resultados (prueba text, valor text) on commit drop;
grant all on resultados to authenticated, anon;

set local role authenticated;
set local request.jwt.claims = '{"sub":"<ID_MIEMBRO>","role":"authenticated"}';
insert into kidspeak.perfiles (apodo, fecha_nacimiento, grado) values ('Prueba', '2016-05-01', 4);
insert into resultados select 'miembro ve perfiles', count(*)::text from kidspeak.perfiles;

set local request.jwt.claims = '{"sub":"00000000-0000-0000-0000-000000000001","role":"authenticated"}';
insert into resultados select 'no-miembro ve perfiles', count(*)::text from kidspeak.perfiles;
insert into resultados select 'no-miembro ve miembros', count(*)::text from kidspeak.miembros;
reset role;

do $$ begin
  set local role authenticated;
  perform set_config('request.jwt.claims', '{"sub":"00000000-0000-0000-0000-000000000001","role":"authenticated"}', true);
  begin
    insert into kidspeak.perfiles (adulto_id, apodo, fecha_nacimiento, grado)
      values ('<ID_MIEMBRO>', 'Intruso', '2016-05-01', 4);
    insert into resultados values ('no-miembro inserta', 'PERMITIDO (mal)');
  exception when others then insert into resultados values ('no-miembro inserta', 'bloqueado: ' || sqlstate);
  end;
  reset role;
end $$;

do $$ begin
  set local role anon;
  begin
    perform count(*) from kidspeak.perfiles;
    insert into resultados values ('anon lee perfiles', 'PERMITIDO (mal)');
  exception when others then insert into resultados values ('anon lee perfiles', 'bloqueado: ' || sqlstate);
  end;
  reset role;
end $$;

select * from resultados;
rollback;
