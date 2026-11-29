-- =====================================================================
-- Lecxico · Escenarios de la 0009 (S15a, tareas para el hogar)
-- =====================================================================
--
-- Requiere 00_simular_supabase.sql y las migraciones 0001 a 0009
-- aplicadas en un Postgres local (ver supabase/tests/README.md).
--
-- Qué se prueba: fecha de hoy en Argentina, crear_tarea con fechas, letra
-- y entregas fuera de término; qué tareas ve el niño (por la tabla y con
-- tareas_del_nino); partidas de tarea antes de empezar, vencidas y fuera
-- de término; cancelar; autores_de_tareas; y los accesos indebidos.
--
-- Las tareas con fechas pasadas se insertan directamente como
-- superusuario: así los escenarios no dependen del día en que se corren.
--
-- Todo corre en UNA transacción que termina en ROLLBACK.
--
-- Usuarios: A (profesional, comparte el historial de N1), B (profesional,
-- no comparte), E (profesional sin vínculo), P (invitación pendiente con
-- N1), D (vínculo dado de baja con N1), N1 (sala de 5, inicial), N2
-- (primer grado, primario, vinculado con A).
-- =====================================================================

\set ON_ERROR_STOP on
\pset tuples_only on
\pset format unaligned

begin;

-- ---------------------------------------------------------------------
-- Ayudas (las mismas que en 0008_entrenamiento.sql)
-- ---------------------------------------------------------------------
create schema pruebas;
grant usage on schema pruebas to public;

create table pruebas.ids (alias text primary key, id uuid not null default gen_random_uuid());
create table pruebas.resultado (n serial primary key, caso text not null, pasa boolean not null, detalle text);

create function pruebas.id(p_alias text) returns uuid
language sql stable security definer set search_path = pruebas as $$
  select id from pruebas.ids where alias = p_alias;
$$;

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

create function pruebas.guardar_id(p_alias text, p_id uuid) returns uuid
language sql security definer set search_path = pruebas as $$
  insert into pruebas.ids (alias, id) values (p_alias, p_id) returning id;
$$;

-- Tareas e ítems que ve la sesión actual (con su RLS).
create function pruebas.tareas_visibles() returns setof uuid
language sql stable as $$ select id from public.entrenamiento_tarea; $$;
create function pruebas.items_visibles(p_tarea uuid) returns bigint
language sql stable as $$ select count(*) from public.entrenamiento_tarea_item where tarea_id = p_tarea; $$;

-- Una tarea de tareas_del_nino() por id (null si no está).
create function pruebas.tarea_del_nino(p_tarea uuid) returns jsonb
language sql stable as $$
  select t from jsonb_array_elements(public.tareas_del_nino()) t where (t ->> 'id')::uuid = p_tarea;
$$;

-- jugado de un ítem (juego) de una tarea de tareas_del_nino().
create function pruebas.jugado(p_tarea uuid, p_juego text) returns boolean
language sql stable as $$
  select (i ->> 'jugado')::boolean
  from jsonb_array_elements(pruebas.tarea_del_nino(p_tarea) -> 'items') i
  where i ->> 'juego' = p_juego;
$$;

-- Grado habilitado en casa de un juego (con la sesión actual).
create function pruebas.habilitado_ar(p_nino uuid, p_juego text) returns int
language sql as $$ select grado from public.grados_habilitados(p_nino) where juego = p_juego; $$;

-- Inserta una tarea con fechas relativas a hoy (como superusuario).
create function pruebas.tarea(p_alias text, p_nino text, p_autor text, p_desde int, p_limite int,
                              p_acepta boolean, p_items jsonb) returns uuid
language plpgsql security definer set search_path = public as $$
declare v_id uuid; v_item jsonb; v_orden int := 0;
begin
  insert into public.entrenamiento_tarea (nino_id, profesional_id, fecha_desde, fecha_limite, letra, acepta_tardias)
  values (pruebas.id(p_nino), pruebas.id(p_autor), public.hoy_ar() + p_desde, public.hoy_ar() + p_limite,
          'mayuscula', p_acepta)
  returning id into v_id;
  for v_item in select * from jsonb_array_elements(p_items) loop
    v_orden := v_orden + 1;
    insert into public.entrenamiento_tarea_item (tarea_id, orden, juego, grado)
    values (v_id, v_orden, v_item ->> 'juego', (v_item ->> 'grado')::smallint);
  end loop;
  perform pruebas.guardar_id(p_alias, v_id);
  return v_id;
end $$;


-- ---------------------------------------------------------------------
-- Preparación (como superusuario)
-- ---------------------------------------------------------------------
insert into pruebas.ids (alias) values ('A'), ('B'), ('E'), ('P'), ('D'), ('N1'), ('N2');

insert into auth.users (id, email, raw_user_meta_data) values
  (pruebas.id('A'), 'a@prueba.test',
   '{"rol":"profesional","nombre":"ana","apellido":"arias","nombre_usuario":"prof_a","acepta_tyc":true,"acepta_compromiso":true}'),
  (pruebas.id('B'), 'b@prueba.test',
   '{"rol":"profesional","nombre":"beto","apellido":"basso","nombre_usuario":"prof_b","acepta_tyc":true,"acepta_compromiso":true}'),
  (pruebas.id('E'), 'e@prueba.test',
   '{"rol":"profesional","nombre":"eva","apellido":"estévez","nombre_usuario":"prof_e","acepta_tyc":true,"acepta_compromiso":true}'),
  (pruebas.id('P'), 'p@prueba.test',
   '{"rol":"profesional","nombre":"pablo","apellido":"paz","nombre_usuario":"prof_p","acepta_tyc":true,"acepta_compromiso":true}'),
  (pruebas.id('D'), 'd@prueba.test',
   '{"rol":"profesional","nombre":"dora","apellido":"díaz","nombre_usuario":"prof_d","acepta_tyc":true,"acepta_compromiso":true}'),
  (pruebas.id('N1'), 'tutor1@prueba.test',
   '{"rol":"nino","nombre":"nico","apellido":"uno","nombre_usuario":"nino_uno","acepta_tyc":true,"fecha_nacimiento":"2020-05-01","etapa_escolar":"sala_5"}'),
  (pruebas.id('N2'), 'tutor2@prueba.test',
   '{"rol":"nino","nombre":"nina","apellido":"dos","nombre_usuario":"nino_dos","acepta_tyc":true,"fecha_nacimiento":"2019-03-01","etapa_escolar":"primero"}');

insert into public.profesional_nino (profesional_id, nino_id, estado, fecha_afiliacion, fecha_baja, comparte_historial) values
  (pruebas.id('A'), pruebas.id('N1'), 'activa',    now(), null,  true),
  (pruebas.id('B'), pruebas.id('N1'), 'activa',    now(), null,  false),
  (pruebas.id('P'), pruebas.id('N1'), 'pendiente', null,  null,  null),
  (pruebas.id('D'), pruebas.id('N1'), 'inactiva',  now() - interval '30 days', now(), true),
  (pruebas.id('A'), pruebas.id('N2'), 'activa',    now(), null,  false);


-- =====================================================================
-- 1. Estructura
-- =====================================================================
select pruebas.ok('1.1 hoy_ar() es la fecha de hoy en Argentina',
  public.hoy_ar() = (now() at time zone 'America/Argentina/Buenos_Aires')::date);
select pruebas.ok('1.2 las columnas nuevas no aceptan nulos',
  (select bool_and(is_nullable = 'NO') from information_schema.columns
   where table_schema = 'public' and table_name = 'entrenamiento_tarea'
     and column_name in ('fecha_desde', 'fecha_limite', 'letra', 'acepta_tardias')));
select pruebas.ok('1.3 la firma de crear_tarea de la 0008 ya no existe',
  to_regprocedure('public.crear_tarea(uuid, jsonb, text, boolean)') is null);
select pruebas.falla('1.4 la tabla rechaza un límite anterior al inicio',
  $q$insert into public.entrenamiento_tarea (nino_id, fecha_desde, fecha_limite, letra, acepta_tardias)
     values (pruebas.id('N1'), current_date, current_date - 1, 'mayuscula', false)$q$, 'entrenamiento_tarea_fechas');
select pruebas.falla('1.5 la tabla rechaza una letra inválida',
  $q$insert into public.entrenamiento_tarea (nino_id, fecha_desde, fecha_limite, letra, acepta_tardias)
     values (pruebas.id('N1'), current_date, current_date, 'cursiva', false)$q$, 'entrenamiento_tarea_letra');


-- =====================================================================
-- 2. Sin sesión
-- =====================================================================
select pruebas.sesion('anon');
select pruebas.falla('PA-01 2.1 anon no crea tareas',
  $q$select public.crear_tarea(pruebas.id('N1'), '[{"juego":"rima","grado":1}]', current_date, current_date + 7, 'mayuscula', false)$q$,
  'permission denied');
select pruebas.falla('PA-01 2.2 anon no cancela tareas',
  $q$select public.cancelar_tarea(gen_random_uuid())$q$, 'permission denied');
select pruebas.falla('PA-01 2.3 anon no llama a tareas_del_nino',
  $q$select public.tareas_del_nino()$q$, 'permission denied');
select pruebas.falla('PA-01 2.4 anon no llama a autores_de_tareas',
  $q$select * from public.autores_de_tareas(pruebas.id('N1'))$q$, 'permission denied');
select pruebas.falla('PA-01 2.5 anon no lee tareas',
  $q$select count(*) from public.entrenamiento_tarea$q$, 'permission denied');
select pruebas.sesion('postgres');


-- =====================================================================
-- 3. Crear (A, vínculo activo con N1)
-- =====================================================================
select pruebas.sesion('authenticated', pruebas.id('A'));
select pruebas.guardar_id('T1', public.crear_tarea(pruebas.id('N1'),
  '[{"juego":"memotono","grado":2},{"juego":"tocalo","grado":1}]',
  public.hoy_ar(), public.hoy_ar() + 7, 'minuscula', false, 'Sonidos de la semana'));
select pruebas.ok('VÁLIDO 3.1 A crea una tarea de hoy a 7 días', pruebas.id('T1') is not null);
select pruebas.ok('VÁLIDO 3.2 guarda fechas, letra, entregas fuera de término, nombre y que no es misión',
  (select fecha_desde = public.hoy_ar() and fecha_limite = public.hoy_ar() + 7 and letra = 'minuscula'
          and not acepta_tardias and nombre = 'Sonidos de la semana' and not es_mision
          and profesional_id = pruebas.id('A')
   from public.entrenamiento_tarea where id = pruebas.id('T1')));
select pruebas.falla('VÁLIDO 3.3 la fecha de inicio no puede ser ayer',
  $q$select public.crear_tarea(pruebas.id('N1'), '[{"juego":"rima","grado":1}]', public.hoy_ar() - 1, public.hoy_ar() + 7, 'mayuscula', false)$q$,
  'anterior a hoy');
select pruebas.falla('VÁLIDO 3.4 la fecha límite no puede ser hoy',
  $q$select public.crear_tarea(pruebas.id('N1'), '[{"juego":"rima","grado":1}]', public.hoy_ar(), public.hoy_ar(), 'mayuscula', false)$q$,
  'mañana o después');
select pruebas.falla('VÁLIDO 3.5 la fecha límite no puede ser anterior al inicio',
  $q$select public.crear_tarea(pruebas.id('N1'), '[{"juego":"rima","grado":1}]', public.hoy_ar() + 5, public.hoy_ar() + 3, 'mayuscula', false)$q$,
  'anterior a la fecha de inicio');
select pruebas.falla('VÁLIDO 3.6 la fecha límite no puede pasar los 90 días',
  $q$select public.crear_tarea(pruebas.id('N1'), '[{"juego":"rima","grado":1}]', public.hoy_ar() + 2, public.hoy_ar() + 93, 'mayuscula', false)$q$,
  '90 días');
select pruebas.ok('VÁLIDO 3.7 un límite de exactamente 90 días se acepta',
  public.crear_tarea(pruebas.id('N1'), '[{"juego":"rima","grado":1}]', public.hoy_ar() + 2, public.hoy_ar() + 92, 'mayuscula', true) is not null);
select pruebas.falla('VÁLIDO 3.8 falta la fecha de inicio',
  $q$select public.crear_tarea(pruebas.id('N1'), '[{"juego":"rima","grado":1}]', null, public.hoy_ar() + 7, 'mayuscula', false)$q$,
  'Falta la fecha de inicio');
select pruebas.falla('VÁLIDO 3.9 falta la fecha límite',
  $q$select public.crear_tarea(pruebas.id('N1'), '[{"juego":"rima","grado":1}]', public.hoy_ar(), null, 'mayuscula', false)$q$,
  'Falta la fecha límite');
select pruebas.falla('VÁLIDO 3.10 una letra inválida se rechaza',
  $q$select public.crear_tarea(pruebas.id('N1'), '[{"juego":"rima","grado":1}]', public.hoy_ar(), public.hoy_ar() + 7, 'cursiva', false)$q$,
  'mayúscula o minúscula');
select pruebas.falla('VÁLIDO 3.11 falta indicar si acepta entregas fuera de término',
  $q$select public.crear_tarea(pruebas.id('N1'), '[{"juego":"rima","grado":1}]', public.hoy_ar(), public.hoy_ar() + 7, 'mayuscula', null)$q$,
  'fuera de término');
select pruebas.falla('VÁLIDO 3.12 un juego repetido (aunque cambie el grado) se rechaza',
  $q$select public.crear_tarea(pruebas.id('N1'), '[{"juego":"rima","grado":1},{"juego":"rima","grado":2}]', public.hoy_ar(), public.hoy_ar() + 7, 'mayuscula', false)$q$,
  'no se puede repetir');
select pruebas.falla('VÁLIDO 3.13 más de 10 juegos se rechaza',
  $q$select public.crear_tarea(pruebas.id('N1'), (select jsonb_agg(jsonb_build_object('juego', 'rima', 'grado', 1)) from generate_series(1, 11)), public.hoy_ar(), public.hoy_ar() + 7, 'mayuscula', false)$q$,
  'entre 1 y 10');
select pruebas.falla('VÁLIDO 3.14 un nombre de más de 80 caracteres se rechaza',
  $q$select public.crear_tarea(pruebas.id('N1'), '[{"juego":"rima","grado":1}]', public.hoy_ar(), public.hoy_ar() + 7, 'mayuscula', false, repeat('a', 81))$q$,
  '80 caracteres');
select pruebas.falla('VÁLIDO 3.15 un grado inválido se rechaza',
  $q$select public.crear_tarea(pruebas.id('N1'), '[{"juego":"rima","grado":4}]', public.hoy_ar(), public.hoy_ar() + 7, 'mayuscula', false)$q$,
  '1, 2 o 3');
select pruebas.falla('VÁLIDO 3.16 Nombrá rápido (solo consulta) no se asigna',
  $q$select public.crear_tarea(pruebas.id('N1'), '[{"juego":"nombra","grado":1}]', public.hoy_ar(), public.hoy_ar() + 7, 'mayuscula', false)$q$,
  'no se puede asignar');
select pruebas.falla('VÁLIDO 3.17 una misión sigue pidiendo 3 juegos distintos',
  $q$select public.crear_tarea(pruebas.id('N1'), '[{"juego":"rima","grado":1},{"juego":"palmas","grado":1}]', public.hoy_ar(), public.hoy_ar() + 7, 'mayuscula', false, 'Misión', true)$q$,
  '3 juegos distintos');
select pruebas.guardar_id('TF', public.crear_tarea(pruebas.id('N1'),
  '[{"juego":"rima","grado":1}]', public.hoy_ar() + 1, public.hoy_ar() + 3, 'mayuscula', false));
select pruebas.ok('VÁLIDO 3.18 A crea una tarea que empieza mañana', pruebas.id('TF') is not null);
select pruebas.sesion('authenticated', pruebas.id('B'));
select pruebas.guardar_id('TB', public.crear_tarea(pruebas.id('N1'),
  '[{"juego":"palmas","grado":1}]', public.hoy_ar(), public.hoy_ar() + 5, 'mayuscula', false));
select pruebas.ok('VÁLIDO 3.19 B también le asigna una tarea a N1', pruebas.id('TB') is not null);
select pruebas.sesion('postgres');


-- =====================================================================
-- 4. Profesional sin vínculo activo que intenta crear una tarea
-- =====================================================================
select pruebas.sesion('authenticated', pruebas.id('E'));
select pruebas.falla('PA-11 4.1 E, sin vínculo, no crea tareas',
  $q$select public.crear_tarea(pruebas.id('N1'), '[{"juego":"rima","grado":1}]', public.hoy_ar(), public.hoy_ar() + 7, 'mayuscula', false)$q$,
  'vínculo activo');
select pruebas.sesion('authenticated', pruebas.id('P'));
select pruebas.falla('PA-11 4.2 P, con la invitación pendiente, no crea tareas',
  $q$select public.crear_tarea(pruebas.id('N1'), '[{"juego":"rima","grado":1}]', public.hoy_ar(), public.hoy_ar() + 7, 'mayuscula', false)$q$,
  'vínculo activo');
select pruebas.sesion('authenticated', pruebas.id('D'));
select pruebas.falla('PA-11 4.3 D, dado de baja, no crea tareas',
  $q$select public.crear_tarea(pruebas.id('N1'), '[{"juego":"rima","grado":1}]', public.hoy_ar(), public.hoy_ar() + 7, 'mayuscula', false)$q$,
  'vínculo activo');
select pruebas.sesion('authenticated', pruebas.id('N1'));
select pruebas.falla('PA-11 4.4 el niño no se crea tareas',
  $q$select public.crear_tarea(pruebas.id('N1'), '[{"juego":"rima","grado":1}]', public.hoy_ar(), public.hoy_ar() + 7, 'mayuscula', false)$q$,
  'vínculo activo');
select pruebas.falla('PA-09 4.5 el niño no inserta tareas directamente',
  $q$insert into public.entrenamiento_tarea (nino_id, fecha_desde, fecha_limite, letra, acepta_tardias)
     values (pruebas.id('N1'), current_date, current_date + 1, 'mayuscula', true)$q$, 'permission denied');
select pruebas.sesion('postgres');


-- =====================================================================
-- 5. Ver y cancelar tareas de otro profesional
-- =====================================================================
-- Una tarea de D de cuando tenía vínculo (como superusuario).
select pruebas.tarea('TD', 'N1', 'D', 0, 5, false, '[{"juego":"lluvia","grado":1}]');

select pruebas.sesion('authenticated', pruebas.id('B'));
select pruebas.ok('PA-08 5.1 B (no comparte) no ve las tareas de A',
  not exists (select 1 from pruebas.tareas_visibles() t where t in (pruebas.id('T1'), pruebas.id('TF'))));
select pruebas.ok('PA-08 5.2 B no ve los juegos de una tarea de A', pruebas.items_visibles(pruebas.id('T1')) = 0);
select pruebas.ok('VÁLIDO 5.3 B ve la suya', exists (select 1 from pruebas.tareas_visibles() t where t = pruebas.id('TB')));
select pruebas.falla('PA-08 5.4 B no cancela una tarea de A',
  $q$select public.cancelar_tarea(pruebas.id('T1'))$q$, 'No se puede cancelar');
select pruebas.sesion('authenticated', pruebas.id('A'));
select pruebas.ok('VÁLIDO 5.5 A (comparte) ve las suyas, la de B y la de D',
  (select count(*) from pruebas.tareas_visibles() t
   where t in (pruebas.id('T1'), pruebas.id('TF'), pruebas.id('TB'), pruebas.id('TD'))) = 4);
-- Sin fila en la matriz: A puede ver la tarea de B (el tutor compartió), pero no cancelarla.
select pruebas.falla('5.6 A (comparte) ve la tarea de B pero no la cancela',
  $q$select public.cancelar_tarea(pruebas.id('TB'))$q$, 'No se puede cancelar');
select pruebas.sesion('authenticated', pruebas.id('E'));
select pruebas.ok('PA-05 5.7 E, sin vínculo, no ve ninguna tarea de N1', not exists (select 1 from pruebas.tareas_visibles()));
select pruebas.sesion('authenticated', pruebas.id('P'));
select pruebas.ok('PA-06 5.8 P, con la invitación pendiente, no ve las tareas', not exists (select 1 from pruebas.tareas_visibles()));
select pruebas.sesion('authenticated', pruebas.id('D'));
select pruebas.ok('PA-07 5.9 D, dado de baja, no ve ni la tarea que asignó', not exists (select 1 from pruebas.tareas_visibles()));
select pruebas.falla('PA-07 5.10 D, dado de baja, no cancela la tarea que asignó',
  $q$select public.cancelar_tarea(pruebas.id('TD'))$q$, 'No se puede cancelar');
select pruebas.sesion('postgres');


-- =====================================================================
-- 6. Lo que ve el niño
-- =====================================================================
-- Tareas con fechas pasadas (como superusuario): una vencida y cerrada y
-- una atrasada que acepta entregas fuera de término; una de N2; una de un
-- profesional que borró su cuenta.
select pruebas.tarea('TV', 'N1', 'A', -10, -2, false, '[{"juego":"rima","grado":1}]');
select pruebas.tarea('TT', 'N1', 'A', -10, -1, true,  '[{"juego":"palmas","grado":2},{"juego":"rima","grado":3}]');
select pruebas.tarea('TN2', 'N2', 'A', 0, 7, false,   '[{"juego":"rompe","grado":1}]');
select pruebas.tarea('TX', 'N1', 'B', -1, 3, false,   '[{"juego":"ojo_lince","grado":1}]');
update public.entrenamiento_tarea set profesional_id = null where id = pruebas.id('TX');

select pruebas.sesion('authenticated', pruebas.id('N1'));
-- Sin fila en la matriz: es el propio niño, antes de la fecha de inicio.
select pruebas.ok('6.1 el niño no lee por la tabla una tarea que todavía no empezó',
  not exists (select 1 from pruebas.tareas_visibles() t where t = pruebas.id('TF')));
select pruebas.ok('6.2 ni sus juegos', pruebas.items_visibles(pruebas.id('TF')) = 0);
select pruebas.ok('VÁLIDO 6.3 por la tabla ve la de hoy y la vencida (queda en su historial)',
  (select count(*) from pruebas.tareas_visibles() t where t in (pruebas.id('T1'), pruebas.id('TV'))) = 2);
-- (TD sigue siendo una tarea del niño aunque D se haya dado de baja.)
select pruebas.ok('VÁLIDO 6.4 tareas_del_nino trae las que puede hacer hoy: T1, TB, TD, TT y TX',
  (select array_agg((t ->> 'id')::uuid order by t ->> 'id') from jsonb_array_elements(public.tareas_del_nino()) t)
  = (select array_agg(x order by x::text)
     from unnest(array[pruebas.id('T1'), pruebas.id('TB'), pruebas.id('TD'), pruebas.id('TT'), pruebas.id('TX')]) x));
select pruebas.ok('VÁLIDO 6.5 no trae la que empieza mañana ni la vencida y cerrada',
  pruebas.tarea_del_nino(pruebas.id('TF')) is null and pruebas.tarea_del_nino(pruebas.id('TV')) is null);
select pruebas.ok('VÁLIDO 6.6 la atrasada viene marcada y la de hoy no',
  (pruebas.tarea_del_nino(pruebas.id('TT')) ->> 'atrasada')::boolean
  and not (pruebas.tarea_del_nino(pruebas.id('T1')) ->> 'atrasada')::boolean);
select pruebas.ok('VÁLIDO 6.7 trae nombre, letra, fechas y el profesional que la asignó',
  (select t ->> 'nombre' = 'Sonidos de la semana' and t ->> 'letra' = 'minuscula'
          and t ->> 'fecha_limite' = (public.hoy_ar() + 7)::text
          and t -> 'profesional' = '{"nombre":"Ana","apellido":"Arias"}'::jsonb
   from (select pruebas.tarea_del_nino(pruebas.id('T1')) as t) x));
select pruebas.ok('VÁLIDO 6.8 si el profesional borró su cuenta, el profesional viene en null',
  pruebas.tarea_del_nino(pruebas.id('TX')) -> 'profesional' = 'null'::jsonb);
select pruebas.ok('VÁLIDO 6.9 los juegos vienen en orden y sin jugar',
  (select jsonb_agg(i ->> 'juego') from jsonb_array_elements(pruebas.tarea_del_nino(pruebas.id('T1')) -> 'items') i)
    = '["memotono","tocalo"]'::jsonb
  and pruebas.jugado(pruebas.id('T1'), 'memotono') = false);
select pruebas.ok('PA-12 6.10 tareas_del_nino no expone aciertos ni porcentajes',
  public.tareas_del_nino()::text not like '%correctas%' and public.tareas_del_nino()::text not like '%porcentaje%'
  and public.tareas_del_nino()::text not like '%total%');

-- Partidas de tarea según las fechas.
-- Sin fila en la matriz: el niño intenta registrar una partida fuera de las fechas de su tarea.
select pruebas.falla('6.11 el niño no juega una tarea que todavía no empezó',
  $q$select public.guardar_partida(pruebas.id('N1'), 'rima', 1, 'tarea', 5, 8, p_tarea => pruebas.id('TF'))$q$, 'todavía no empezó');
select pruebas.falla('6.12 el niño no juega una tarea vencida que no acepta entregas fuera de término',
  $q$select public.guardar_partida(pruebas.id('N1'), 'rima', 1, 'tarea', 5, 8, p_tarea => pruebas.id('TV'))$q$, 'ya venció');
select pruebas.ok('VÁLIDO 6.13 juega una atrasada que acepta entregas fuera de término',
  (public.guardar_partida(pruebas.id('N1'), 'palmas', 2, 'tarea', 6, 8, p_tarea => pruebas.id('TT'))) ? 'partida');
select pruebas.ok('VÁLIDO 6.14 jugado pasa a true en ese juego y el otro sigue en false',
  pruebas.jugado(pruebas.id('TT'), 'palmas') and not pruebas.jugado(pruebas.id('TT'), 'rima'));
select public.guardar_partida(pruebas.id('N1'), 'rima', 3, 'tarea', 4, 8, p_tarea => pruebas.id('TT'));
select pruebas.ok('VÁLIDO 6.15 con el último juego la atrasada queda hecha y sale de tareas_del_nino',
  pruebas.tarea_del_nino(pruebas.id('TT')) is null
  and exists (select 1 from pruebas.tareas_visibles() t where t = pruebas.id('TT')));
select pruebas.ok('VÁLIDO 6.16 juega memotono de T1 en el grado que fijó A',
  (public.guardar_partida(pruebas.id('N1'), 'memotono', 2, 'tarea', 3, 6, p_tarea => pruebas.id('T1'))) ? 'partida');
select pruebas.ok('VÁLIDO 6.17 T1 sigue disponible con memotono jugado',
  pruebas.jugado(pruebas.id('T1'), 'memotono') and not pruebas.jugado(pruebas.id('T1'), 'tocalo'));
select public.guardar_partida(pruebas.id('N1'), 'tocalo', 1, 'tarea', 10, 12, p_tarea => pruebas.id('T1'));
select pruebas.sesion('postgres');
select pruebas.ok('VÁLIDO 6.18 con el último juego T1 queda hecha, con fecha y A como autor de las partidas',
  (select estado = 'hecha' and completada_at is not null from public.entrenamiento_tarea where id = pruebas.id('T1'))
  and (select bool_and(profesional_id = pruebas.id('A')) from public.entrenamiento_partida where tarea_id = pruebas.id('T1')));
select pruebas.ok('VÁLIDO 6.19 TT quedó hecha después de la fecha límite',
  (select (completada_at at time zone 'America/Argentina/Buenos_Aires')::date > fecha_limite
   from public.entrenamiento_tarea where id = pruebas.id('TT')));

select pruebas.sesion('authenticated', pruebas.id('N2'));
select pruebas.ok('PA-02 6.20 tareas_del_nino de N2 trae solo la suya',
  (select array_agg((t ->> 'id')::uuid) from jsonb_array_elements(public.tareas_del_nino()) t) = array[pruebas.id('TN2')]);
select pruebas.ok('PA-02 6.21 N2 no lee por la tabla las tareas de N1',
  not exists (select 1 from pruebas.tareas_visibles() t where t <> pruebas.id('TN2')));
select pruebas.sesion('authenticated', pruebas.id('A'));
-- Sin fila en la matriz: tareas_del_nino es solo para la cuenta del niño.
select pruebas.falla('6.22 un profesional que llama a tareas_del_nino recibe un error',
  $q$select public.tareas_del_nino()$q$, 'Solo la cuenta del niño');
select pruebas.sesion('postgres');


-- =====================================================================
-- 7. Cancelar
-- =====================================================================
select pruebas.sesion('authenticated', pruebas.id('A'));
select pruebas.falla('VÁLIDO 7.1 una tarea vencida y cerrada no se cancela',
  $q$select public.cancelar_tarea(pruebas.id('TV'))$q$, 'vencida');
select pruebas.falla('VÁLIDO 7.2 una tarea hecha no se cancela',
  $q$select public.cancelar_tarea(pruebas.id('T1'))$q$, 'No se puede cancelar');
select public.cancelar_tarea(pruebas.id('TF'));
select pruebas.ok('VÁLIDO 7.3 A cancela una tarea programada',
  not exists (select 1 from public.entrenamiento_tarea where id = pruebas.id('TF')));
select pruebas.guardar_id('TC', public.crear_tarea(pruebas.id('N1'),
  '[{"juego":"detective","grado":1},{"juego":"lluvia","grado":2}]', public.hoy_ar(), public.hoy_ar() + 4, 'mayuscula', false));
select pruebas.sesion('authenticated', pruebas.id('N1'));
select pruebas.guardar_id('PC', ((public.guardar_partida(pruebas.id('N1'), 'detective', 1, 'tarea', 7, 8, p_tarea => pruebas.id('TC'))) ->> 'partida')::uuid);
select pruebas.sesion('authenticated', pruebas.id('A'));
select public.cancelar_tarea(pruebas.id('TC'));
select pruebas.sesion('postgres');
select pruebas.ok('VÁLIDO 7.4 al cancelar una tarea en curso, la partida jugada queda sin tarea',
  not exists (select 1 from public.entrenamiento_tarea where id = pruebas.id('TC'))
  and (select tarea_id is null and origen = 'tarea' from public.entrenamiento_partida where id = pruebas.id('PC')));


-- =====================================================================
-- 8. Autores de las tareas
-- =====================================================================
select pruebas.sesion('authenticated', pruebas.id('A'));
select pruebas.ok('VÁLIDO 8.1 A (comparte) recibe los autores A, B y D',
  (select array_agg(nombre order by nombre) from public.autores_de_tareas(pruebas.id('N1'))) = array['Ana', 'Beto', 'Dora']);
select pruebas.sesion('authenticated', pruebas.id('B'));
select pruebas.ok('PA-08 8.2 B (no comparte) recibe solo su propio nombre',
  (select array_agg(nombre) from public.autores_de_tareas(pruebas.id('N1'))) = array['Beto']);
select pruebas.sesion('authenticated', pruebas.id('E'));
select pruebas.ok('PA-05 8.3 E, sin vínculo, no recibe ningún autor',
  not exists (select 1 from public.autores_de_tareas(pruebas.id('N1'))));
select pruebas.sesion('authenticated', pruebas.id('D'));
select pruebas.ok('PA-07 8.4 D, dado de baja, no recibe ningún autor',
  not exists (select 1 from public.autores_de_tareas(pruebas.id('N1'))));
select pruebas.sesion('authenticated', pruebas.id('N2'));
select pruebas.ok('PA-02 8.5 N2 no recibe los autores de las tareas de N1',
  not exists (select 1 from public.autores_de_tareas(pruebas.id('N1'))));
select pruebas.sesion('postgres');


-- =====================================================================
-- 9. Misiones de Lex y Lumo (S15b, sin migración)
-- =====================================================================
-- Misión propia: una tarea con es_mision cuyas partidas llevan
-- p_mision = id de la tarea. Misión genérica: práctica con un uuid nuevo.
-- Ninguna desbloquea, aunque tenga 80 % o más.
select pruebas.sesion('authenticated', pruebas.id('A'));
select pruebas.guardar_id('TM', public.crear_tarea(pruebas.id('N2'),
  '[{"juego":"rompe","grado":1},{"juego":"lee","grado":2},{"juego":"eco","grado":1}]',
  public.hoy_ar(), public.hoy_ar() + 7, 'mayuscula', false, null, true));
select pruebas.ok('VÁLIDO 9.1 A arma una misión de 3 juegos distintos',
  (select es_mision from public.entrenamiento_tarea where id = pruebas.id('TM')));
select pruebas.sesion('authenticated', pruebas.id('N2'));
select pruebas.ok('VÁLIDO 9.2 tareas_del_nino la trae como misión',
  (pruebas.tarea_del_nino(pruebas.id('TM')) ->> 'es_mision')::boolean);
select public.guardar_partida(pruebas.id('N2'), 'rompe', 1, 'tarea', 8, 8, p_tarea => pruebas.id('TM'), p_mision => pruebas.id('TM'));
select public.guardar_partida(pruebas.id('N2'), 'lee', 2, 'tarea', 6, 6, p_tarea => pruebas.id('TM'), p_mision => pruebas.id('TM'));
select pruebas.ok('VÁLIDO 9.3 con 2 de 3 desafíos sigue pendiente y marca los jugados',
  pruebas.jugado(pruebas.id('TM'), 'rompe') and pruebas.jugado(pruebas.id('TM'), 'lee')
  and not pruebas.jugado(pruebas.id('TM'), 'eco'));
select public.guardar_partida(pruebas.id('N2'), 'eco', 1, 'tarea', 8, 8, p_tarea => pruebas.id('TM'), p_mision => pruebas.id('TM'));
select pruebas.ok('VÁLIDO 9.4 el tercer desafío la marca hecha',
  pruebas.tarea_del_nino(pruebas.id('TM')) is null);
select pruebas.ok('VÁLIDO 9.5 las partidas de la misión propia (100 %) no desbloquean',
  (select bool_and(grado = 1) from public.grados_habilitados(pruebas.id('N2')) where juego in ('rompe', 'lee', 'eco')));
select pruebas.ok('VÁLIDO 9.6 una práctica de misión genérica con 100 % en un grado habilitado se guarda',
  (public.guardar_partida(pruebas.id('N2'), 'detective', 1, 'practica', 8, 8, p_mision => gen_random_uuid())) ? 'partida');
select pruebas.ok('VÁLIDO 9.7 y no desbloquea el grado 2', pruebas.habilitado_ar(pruebas.id('N2'), 'detective') = 1);
select pruebas.sesion('postgres');
select pruebas.ok('VÁLIDO 9.8 las partidas de la misión propia quedan agrupadas por el id de la tarea y con A como autor',
  (select count(*) = 3 and bool_and(mision = pruebas.id('TM') and profesional_id = pruebas.id('A'))
   from public.entrenamiento_partida where tarea_id = pruebas.id('TM')));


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
    raise exception 'FALLARON escenarios de la 0009 (ver arriba).';
  end if;
end $$;

rollback;
