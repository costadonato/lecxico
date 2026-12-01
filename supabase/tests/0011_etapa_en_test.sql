-- =====================================================================
-- Lecxico · Escenarios de la 0011 (PB-58): la evaluación guarda la etapa
-- =====================================================================
--
-- Requiere 00_simular_supabase.sql y las migraciones 0001 a 0011
-- aplicadas en un Postgres local (ver supabase/tests/README.md).
--
-- Qué se prueba:
--   - test.etapa_escolar la fija la base al insertar (trigger
--     test_fijar_etapa_escolar), con la etapa del niño en ese momento,
--     aunque el INSERT traiga otra.
--   - Si después cambia la etapa del niño, la evaluación conserva la suya.
--   - Nadie la modifica desde el cliente: ni el niño (PA-09), ni un
--     profesional, con o sin vínculo (PA-15), ni anon (PA-01).
--   - Las evaluaciones anteriores a la 0011 quedan en null.
--
-- Todo corre en UNA transacción que termina en ROLLBACK: la base queda
-- como estaba y el archivo se puede volver a correr.
--
-- Cada caso imprime "PASA <caso>" (NOTICE) o "FALLA <caso>" (WARNING). Al
-- final hay un resumen; si algún caso falló, el archivo termina con error.
--
-- Usuarios de prueba (los crea handle_new_user al insertar en auth.users):
--   A   profesional con vínculo activo con N1 (compartiendo) y con N2
--   B   profesional con vínculo activo con N1, sin compartir
--   C   profesional con vínculo pendiente con N1
--   D   profesional con vínculo dado de baja con N1
--   E   profesional sin vínculo
--   N1  niño en 1.er grado (primero)
--   N2  niño en 2.º grado (segundo)
--
-- Evaluaciones:
--   t1      N1, la guarda A con guardar_test (sección 2)
--   tSR     N1, INSERT de service_role que manda otra etapa (sección 2)
--   tN2     N2, la guarda A con guardar_test (sección 2)
--   t2      N1, la guarda A después del cambio de etapa (sección 3)
--   tD      N1, tomada por D antes de la baja (preparación)
--   tVieja  N1, anterior a la 0011: se inserta sin el trigger (sección 5)
-- =====================================================================

\set ON_ERROR_STOP on
\pset tuples_only on
\pset format unaligned

begin;

-- ---------------------------------------------------------------------
-- Ayudas (las mismas que en 0007_perfil_sin_resultados.sql)
-- ---------------------------------------------------------------------
create schema pruebas;
grant usage on schema pruebas to public;

create table pruebas.ids (alias text primary key, id uuid not null default gen_random_uuid());
create table pruebas.resultado (n serial primary key, caso text not null, pasa boolean not null, detalle text);

-- Id de un usuario o evaluación por su alias.
create function pruebas.id(p_alias text) returns uuid
language sql stable security definer set search_path = pruebas as $$
  select id from pruebas.ids where alias = p_alias;
$$;

-- Guarda un id (por ejemplo, el que devuelve guardar_test) con un alias.
create function pruebas.guardar_id(p_alias text, p_id uuid) returns uuid
language sql security definer set search_path = pruebas as $$
  insert into pruebas.ids (alias, id) values (p_alias, p_id) returning id;
$$;

-- Etapa guardada en una evaluación, leída como superusuario (sin RLS).
create function pruebas.etapa_de(p_alias text) returns text
language sql stable security definer set search_path = public as $$
  select etapa_escolar from public.test where id = pruebas.id(p_alias);
$$;

-- Registra un caso.
create function pruebas.ok(p_caso text, p_condicion boolean, p_detalle text default null) returns void
language plpgsql security definer set search_path = pruebas as $$
begin
  insert into pruebas.resultado (caso, pasa, detalle) values (p_caso, coalesce(p_condicion, false), p_detalle);
  if coalesce(p_condicion, false) then
    raise notice 'PASA  %', p_caso;
  else
    raise warning 'FALLA %  (%)', p_caso, coalesce(p_detalle, 'condición falsa');
  end if;
end $$;

-- El SQL tiene que fallar con un mensaje que contenga p_fragmento.
-- Corre con el rol de la sesión simulada (no es security definer).
create function pruebas.falla(p_caso text, p_sql text, p_fragmento text) returns void
language plpgsql as $$
begin
  begin
    execute p_sql;
  exception when others then
    perform pruebas.ok(p_caso, sqlerrm ilike '%' || p_fragmento || '%', 'error: ' || sqlerrm);
    return;
  end;
  perform pruebas.ok(p_caso, false, 'no dio error');
end $$;

-- El SQL tiene que andar sin error.
create function pruebas.anda(p_caso text, p_sql text) returns void
language plpgsql as $$
begin
  begin
    execute p_sql;
  exception when others then
    perform pruebas.ok(p_caso, false, 'error: ' || sqlerrm);
    return;
  end;
  perform pruebas.ok(p_caso, true);
end $$;

-- Simula una sesión: 'anon', 'authenticated' (con p_uid), 'service_role'
-- o 'postgres' (vuelve al superusuario, sin claims).
create function pruebas.sesion(p_rol text, p_uid uuid default null) returns void
language plpgsql as $$
begin
  perform set_config('role', p_rol, true);
  perform set_config(
    'request.jwt.claims',
    case when p_uid is null then '' else json_build_object('sub', p_uid, 'role', p_rol)::text end,
    true
  );
end $$;


-- ---------------------------------------------------------------------
-- Preparación: usuarios, vínculos y la evaluación de D (como superusuario)
-- ---------------------------------------------------------------------
insert into pruebas.ids (alias) values
  ('A'), ('B'), ('C'), ('D'), ('E'), ('N1'), ('N2'), ('tSR'), ('tD'), ('tVieja');

insert into auth.users (id, email, raw_user_meta_data) values
  (pruebas.id('A'), 'a@prueba.test',
   '{"rol":"profesional","nombre":"ana","apellido":"arias","nombre_usuario":"prof_a","acepta_tyc":true,"acepta_compromiso":true}'),
  (pruebas.id('B'), 'b@prueba.test',
   '{"rol":"profesional","nombre":"beto","apellido":"basso","nombre_usuario":"prof_b","acepta_tyc":true,"acepta_compromiso":true}'),
  (pruebas.id('C'), 'c@prueba.test',
   '{"rol":"profesional","nombre":"carla","apellido":"cruz","nombre_usuario":"prof_c","acepta_tyc":true,"acepta_compromiso":true}'),
  (pruebas.id('D'), 'd@prueba.test',
   '{"rol":"profesional","nombre":"dani","apellido":"díaz","nombre_usuario":"prof_d","acepta_tyc":true,"acepta_compromiso":true}'),
  (pruebas.id('E'), 'e@prueba.test',
   '{"rol":"profesional","nombre":"eva","apellido":"estévez","nombre_usuario":"prof_e","acepta_tyc":true,"acepta_compromiso":true}'),
  (pruebas.id('N1'), 'tutor1@prueba.test',
   '{"rol":"nino","nombre":"nico","apellido":"uno","nombre_usuario":"nino_uno","acepta_tyc":true,"fecha_nacimiento":"2019-05-01","etapa_escolar":"primero"}'),
  (pruebas.id('N2'), 'tutor2@prueba.test',
   '{"rol":"nino","nombre":"nina","apellido":"dos","nombre_usuario":"nino_dos","acepta_tyc":true,"fecha_nacimiento":"2018-03-01","etapa_escolar":"segundo"}');

insert into public.profesional_nino (profesional_id, nino_id, estado, fecha_afiliacion, fecha_baja, comparte_historial) values
  (pruebas.id('A'), pruebas.id('N1'), 'activa',    now(), null,  true),
  (pruebas.id('B'), pruebas.id('N1'), 'activa',    now(), null,  false),
  (pruebas.id('C'), pruebas.id('N1'), 'pendiente', null,  null,  null),
  (pruebas.id('D'), pruebas.id('N1'), 'inactiva',  now(), now(), true),
  (pruebas.id('A'), pruebas.id('N2'), 'activa',    now(), null,  false);

-- La que tomó D antes de la baja (la etapa la pone el trigger).
insert into public.test (id, nino_id, profesional_id, nivel, fecha, puntaje_total, porcentaje_total) values
  (pruebas.id('tD'), pruebas.id('N1'), pruebas.id('D'), 'primario', '2026-10-01', 3, 60);


-- =====================================================================
-- 1. La columna, el trigger y los permisos quedaron como define la 0011
-- =====================================================================
select pruebas.ok('1.1 test.etapa_escolar existe, es text, acepta null y no tiene valor por defecto',
  (select data_type = 'text' and is_nullable = 'YES' and column_default is null
   from information_schema.columns
   where table_schema = 'public' and table_name = 'test' and column_name = 'etapa_escolar'));
select pruebas.ok('1.2 la columna tiene su comentario',
  col_description('public.test'::regclass,
    (select attnum from pg_attribute where attrelid = 'public.test'::regclass and attname = 'etapa_escolar'))
  ilike '%al tomar la evaluación%');
select pruebas.ok('1.3 hay un solo trigger BEFORE INSERT activo que fija la etapa',
  (select count(*) from pg_trigger t
   where t.tgrelid = 'public.test'::regclass and not t.tgisinternal
     and t.tgname = 'test_fijar_etapa_escolar' and t.tgenabled = 'O'
     and (t.tgtype & 2) <> 0     -- BEFORE
     and (t.tgtype & 4) <> 0     -- INSERT
     and (t.tgtype & 16) = 0)    -- no UPDATE
  = 1);
select pruebas.falla('1.4 el check rechaza una etapa que no existe',
  $q$update public.test set etapa_escolar = 'cuarto' where id = pruebas.id('tD')$q$, 'test_etapa_escolar_check');
select pruebas.ok('1.5 anon y authenticated no tienen UPDATE ni DELETE sobre test, ni UPDATE sobre la columna',
  not has_table_privilege('authenticated', 'public.test', 'UPDATE')
  and not has_table_privilege('authenticated', 'public.test', 'DELETE')
  and not has_table_privilege('authenticated', 'public.test', 'INSERT')
  and not has_column_privilege('authenticated', 'public.test', 'etapa_escolar', 'UPDATE')
  and not has_table_privilege('anon', 'public.test', 'UPDATE')
  and not has_column_privilege('anon', 'public.test', 'etapa_escolar', 'UPDATE'));
select pruebas.ok('1.6 la función del trigger no la ejecutan anon ni authenticated',
  not has_function_privilege('authenticated', 'public.test_fijar_etapa_escolar()', 'EXECUTE')
  and not has_function_privilege('anon', 'public.test_fijar_etapa_escolar()', 'EXECUTE'));


-- =====================================================================
-- 2. Se guarda la etapa del niño en ese momento, aunque llegue otra
-- =====================================================================
select pruebas.sesion('authenticated', pruebas.id('A'));
select pruebas.anda('2.1 A guarda con guardar_test una evaluación de primario de N1 (1.º)',
  $q$select pruebas.guardar_id('t1', public.guardar_test(
       pruebas.id('N1'), 'primario', 3, 60, null,
       '[{"bloque_codigo":"correspondencia_sonido_letra","orden":6,"correctas":5,"total":6}]'::jsonb))$q$);
select pruebas.anda('2.2 A guarda con guardar_test una evaluación de N2 (2.º)',
  $q$select pruebas.guardar_id('tN2', public.guardar_test(
       pruebas.id('N2'), 'primario', 3, 60, null,
       '[{"bloque_codigo":"correspondencia_sonido_letra","orden":6,"correctas":5,"total":6}]'::jsonb))$q$);
select pruebas.sesion('postgres');

select pruebas.ok('2.3 la evaluación de N1 guardó "primero"',
  pruebas.etapa_de('t1') = 'primero');
select pruebas.ok('2.4 la de N2 guardó "segundo": cada evaluación lleva la etapa de su niño',
  pruebas.etapa_de('tN2') = 'segundo');

select pruebas.sesion('service_role');
select pruebas.anda('2.5 un INSERT de service_role que manda etapa "tercero" no da error',
  $q$insert into public.test (id, nino_id, profesional_id, nivel, puntaje_total, porcentaje_total, etapa_escolar)
     values (pruebas.id('tSR'), pruebas.id('N1'), pruebas.id('A'), 'primario', 1, 20, 'tercero')$q$);
select pruebas.sesion('postgres');
select pruebas.ok('2.6 la base ignoró "tercero" y guardó la etapa de N1, "primero"',
  pruebas.etapa_de('tSR') = 'primero');

select pruebas.anda('2.7 un INSERT que manda una etapa inválida tampoco la guarda (el trigger corre antes del check)',
  $q$insert into public.test (nino_id, profesional_id, nivel, puntaje_total, porcentaje_total, etapa_escolar)
     values (pruebas.id('N1'), pruebas.id('A'), 'primario', 1, 20, 'cuarto')$q$);
select pruebas.ok('2.8 esa evaluación también quedó en "primero"',
  (select count(*) from public.test where nino_id = pruebas.id('N1') and etapa_escolar = 'cuarto') = 0
  and (select count(*) from public.test where nino_id = pruebas.id('N1') and etapa_escolar = 'primero') = 4);
select pruebas.ok('2.9 la de D (insertada en la preparación) también tiene "primero"',
  pruebas.etapa_de('tD') = 'primero');


-- =====================================================================
-- 3. Si cambia la etapa del niño, la evaluación conserva la suya
-- =====================================================================
select pruebas.sesion('service_role');
select pruebas.anda('3.1 el tutor pasa a N1 a 2.º (tutor_cambiar_etapa, como el servidor)',
  $q$select public.tutor_cambiar_etapa(pruebas.id('N1'), 'segundo')$q$);
select pruebas.sesion('postgres');
select pruebas.ok('3.2 N1 está en "segundo"',
  (select etapa_escolar from public.ninos where profile_id = pruebas.id('N1')) = 'segundo');
select pruebas.ok('3.3 la evaluación tomada en 1.º sigue con "primero"',
  pruebas.etapa_de('t1') = 'primero' and pruebas.etapa_de('tSR') = 'primero' and pruebas.etapa_de('tD') = 'primero');

select pruebas.sesion('authenticated', pruebas.id('A'));
select pruebas.anda('3.4 A guarda otra evaluación de N1, ya en 2.º',
  $q$select pruebas.guardar_id('t2', public.guardar_test(
       pruebas.id('N1'), 'primario', 3, 60, null,
       '[{"bloque_codigo":"correspondencia_sonido_letra","orden":6,"correctas":5,"total":6}]'::jsonb))$q$);
select pruebas.ok('3.5 A lee las dos con la RLS de siempre: la vieja con "primero" y la nueva con "segundo"',
  (select etapa_escolar from public.test where id = pruebas.id('t1')) = 'primero'
  and (select etapa_escolar from public.test where id = pruebas.id('t2')) = 'segundo');
select pruebas.sesion('postgres');


-- =====================================================================
-- 4. Nadie modifica la etapa de una evaluación guardada
-- =====================================================================
-- La cuenta del niño (que comparte con su tutor)
select pruebas.sesion('authenticated', pruebas.id('N1'));
select pruebas.falla('PA-09 4.1 N1 no puede cambiar la etapa de su evaluación',
  $q$update public.test set etapa_escolar = 'segundo' where id = pruebas.id('t1')$q$, 'permission denied');
select pruebas.falla('PA-09 4.2 N1 no puede borrarla para que se lea con la etapa actual',
  $q$update public.test set etapa_escolar = null where id = pruebas.id('t1')$q$, 'permission denied');

-- Otro niño
select pruebas.sesion('authenticated', pruebas.id('N2'));
select pruebas.falla('PA-09 4.3 N2 no puede cambiar la etapa de una evaluación de N1',
  $q$update public.test set etapa_escolar = 'tercero' where nino_id = pruebas.id('N1')$q$, 'permission denied');

-- Profesionales
select pruebas.sesion('authenticated', pruebas.id('A'));
select pruebas.falla('PA-15 4.4 A no puede cambiar la etapa de la evaluación que tomó',
  $q$update public.test set etapa_escolar = 'segundo' where id = pruebas.id('t1')$q$, 'permission denied');
select pruebas.falla('PA-15 4.5 A no puede dejarla en null para que se lea con la etapa actual',
  $q$update public.test set etapa_escolar = null where id = pruebas.id('t1')$q$, 'permission denied');
select pruebas.falla('PA-15 4.6 A no puede borrar la evaluación para volver a tomarla con la etapa nueva',
  $q$delete from public.test where id = pruebas.id('t1')$q$, 'permission denied');

select pruebas.sesion('authenticated', pruebas.id('B'));
select pruebas.falla('PA-15 4.7 B (vínculo activo, sin compartir) no puede cambiar la etapa de una de A',
  $q$update public.test set etapa_escolar = 'segundo' where id = pruebas.id('t1')$q$, 'permission denied');

select pruebas.sesion('authenticated', pruebas.id('C'));
select pruebas.falla('PA-15 4.8 C (vínculo pendiente) no puede cambiar la etapa',
  $q$update public.test set etapa_escolar = 'segundo' where nino_id = pruebas.id('N1')$q$, 'permission denied');

select pruebas.sesion('authenticated', pruebas.id('D'));
select pruebas.falla('PA-15 4.9 D (dado de baja) no puede cambiar la etapa ni de la que tomó él',
  $q$update public.test set etapa_escolar = 'segundo' where id = pruebas.id('tD')$q$, 'permission denied');

select pruebas.sesion('authenticated', pruebas.id('E'));
select pruebas.falla('PA-15 4.10 E (sin vínculo) no puede cambiar la etapa',
  $q$update public.test set etapa_escolar = 'segundo' where nino_id = pruebas.id('N1')$q$, 'permission denied');

-- Sesión anónima
select pruebas.sesion('anon');
select pruebas.falla('PA-01 4.11 anon no puede cambiar la etapa',
  $q$update public.test set etapa_escolar = 'segundo' where id = pruebas.id('t1')$q$, 'permission denied');
select pruebas.sesion('postgres');

select pruebas.ok('4.12 después de todos los intentos, las evaluaciones de N1 conservan su etapa',
  pruebas.etapa_de('t1') = 'primero' and pruebas.etapa_de('tD') = 'primero' and pruebas.etapa_de('t2') = 'segundo');


-- =====================================================================
-- 5. Las evaluaciones anteriores a la 0011 quedan en null
-- =====================================================================
-- Una fila guardada antes de la 0011 no tiene etapa. Se simula insertando
-- sin triggers (session_replication_role = replica), como superusuario.
set local session_replication_role = replica;
insert into public.test (id, nino_id, profesional_id, nivel, fecha, puntaje_total, porcentaje_total) values
  (pruebas.id('tVieja'), pruebas.id('N1'), pruebas.id('A'), 'primario', '2026-09-01', 3, 60);
set local session_replication_role = origin;

select pruebas.ok('5.1 la evaluación anterior a la 0011 queda con etapa_escolar en null',
  (select etapa_escolar is null from public.test where id = pruebas.id('tVieja')));
select pruebas.sesion('authenticated', pruebas.id('A'));
select pruebas.ok('5.2 A la lee con etapa_escolar en null: el código usa la etapa actual del niño',
  (select etapa_escolar is null from public.test where id = pruebas.id('tVieja')));
select pruebas.falla('PA-15 5.3 A no puede completarle la etapa a mano',
  $q$update public.test set etapa_escolar = 'primero' where id = pruebas.id('tVieja')$q$, 'permission denied');
select pruebas.sesion('postgres');
select pruebas.ok('5.4 sigue en null y las demás conservan la suya',
  pruebas.etapa_de('tVieja') is null and pruebas.etapa_de('t1') = 'primero');


-- ---------------------------------------------------------------------
-- Resumen
-- ---------------------------------------------------------------------
\pset tuples_only off
\pset format aligned
select count(*) filter (where pasa) as pasan, count(*) filter (where not pasa) as fallan
from pruebas.resultado;

select caso, detalle from pruebas.resultado where not pasa order by n;

do $$
begin
  if exists (select 1 from pruebas.resultado where not pasa) then
    raise exception 'Hay escenarios que fallaron (ver arriba).';
  end if;
end $$;

rollback;
