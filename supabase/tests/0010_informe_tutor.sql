-- =====================================================================
-- Lecxico · Escenarios de acceso indebido de la 0010 (S17)
-- =====================================================================
--
-- Requiere 00_simular_supabase.sql y las migraciones hasta la 0010
-- aplicadas en un Postgres local (ver supabase/tests/README.md).
--
-- Qué se prueba (matriz PA: PA-03d y PA-04):
--   * Nadie fuera de service_role lee ni escribe informe_tutor ni
--     informe_tutor_acceso, ni ejecuta sus funciones: ni el niño (sesión
--     compartida con el tutor), ni un profesional vinculado, ni anon.
--     Así, pedir el informe solo es posible desde el servidor, después de
--     verificar la contraseña del tutor (PA-03d).
--   * informe_tutor_abrir rechaza, con el mismo mensaje, un enlace
--     inexistente, vencido, de otra cuenta o sin usuario (PA-04), y
--     registra cada acceso válido.
--   * Límite de 3 pedidos por día por niño.
--   * Constraints de la tabla y borrado en cascada con la cuenta del niño.
--
-- Todo corre en UNA transacción que termina en ROLLBACK.
--
-- Usuarios de prueba:
--   A       profesional con vínculo activo con N1, compartiendo el historial
--   N1, N2  niños
-- =====================================================================

\set ON_ERROR_STOP on
\pset tuples_only on
\pset format unaligned

begin;

-- ---------------------------------------------------------------------
-- Ayudas (las mismas que en los archivos anteriores)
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

-- Un hash de 64 caracteres hex a partir de un texto (para los tokens de prueba).
create function pruebas.hash(p_texto text) returns text
language sql immutable as $$
  select md5(p_texto) || md5(p_texto || '2');
$$;


-- ---------------------------------------------------------------------
-- Preparación (como superusuario)
-- ---------------------------------------------------------------------
insert into pruebas.ids (alias) values ('A'), ('N1'), ('N2');

insert into auth.users (id, email, raw_user_meta_data) values
  (pruebas.id('A'), 'a@prueba.test',
   '{"rol":"profesional","nombre":"ana","apellido":"arias","nombre_usuario":"prof_a","acepta_tyc":true,"acepta_compromiso":true}'),
  (pruebas.id('N1'), 'tutor1@prueba.test',
   '{"rol":"nino","nombre":"nico","apellido":"uno","nombre_usuario":"nino_uno","acepta_tyc":true,"fecha_nacimiento":"2020-05-01","etapa_escolar":"sala_5"}'),
  (pruebas.id('N2'), 'tutor2@prueba.test',
   '{"rol":"nino","nombre":"nina","apellido":"dos","nombre_usuario":"nino_dos","acepta_tyc":true,"fecha_nacimiento":"2019-03-01","etapa_escolar":"primero"}');

insert into public.profesional_nino (profesional_id, nino_id, estado, fecha_afiliacion, comparte_historial) values
  (pruebas.id('A'), pruebas.id('N1'), 'activa', now(), true);

-- Un pedido vigente de N1 y uno vencido de N1, cargados por service_role.
select pruebas.sesion('service_role');
select pruebas.ok('0.1 service_role registra un pedido con la función',
  (public.informe_tutor_registrar(pruebas.id('N1'), pruebas.hash('vigente'), 'tutor1@prueba.test',
     '{"nino":{"nombre":"nico"}}'::jsonb) ->> 'informe') is not null);
select pruebas.sesion('postgres');
insert into public.informe_tutor (nino_id, token_hash, correo, datos, pedido_at, vence_at)
values (pruebas.id('N1'), pruebas.hash('vencido'), 'tutor1@prueba.test', '{}'::jsonb,
        now() - interval '10 days', now() - interval '3 days');


-- =====================================================================
-- 1. Estructura y permisos
-- =====================================================================
select pruebas.ok('1.1 RLS activada en informe_tutor e informe_tutor_acceso',
  (select bool_and(relrowsecurity) from pg_class
   where oid in ('public.informe_tutor'::regclass, 'public.informe_tutor_acceso'::regclass)));
select pruebas.ok('1.2 ninguna de las dos tablas tiene políticas',
  not exists (select 1 from pg_policies where schemaname = 'public'
              and tablename in ('informe_tutor', 'informe_tutor_acceso')));
select pruebas.ok('1.3 authenticated y anon no tienen ningún permiso sobre las tablas',
  not has_table_privilege('authenticated', 'public.informe_tutor', 'select,insert,update,delete')
  and not has_table_privilege('anon', 'public.informe_tutor', 'select,insert,update,delete')
  and not has_table_privilege('authenticated', 'public.informe_tutor_acceso', 'select,insert,update,delete')
  and not has_table_privilege('anon', 'public.informe_tutor_acceso', 'select,insert,update,delete'));
select pruebas.ok('1.4 authenticated y anon no ejecutan las funciones',
  not has_function_privilege('authenticated', 'public.informe_tutor_registrar(uuid, text, text, jsonb)', 'execute')
  and not has_function_privilege('anon', 'public.informe_tutor_registrar(uuid, text, text, jsonb)', 'execute')
  and not has_function_privilege('authenticated', 'public.informe_tutor_abrir(text, uuid)', 'execute')
  and not has_function_privilege('anon', 'public.informe_tutor_abrir(text, uuid)', 'execute'));
select pruebas.ok('1.5 service_role ejecuta las dos funciones',
  has_function_privilege('service_role', 'public.informe_tutor_registrar(uuid, text, text, jsonb)', 'execute')
  and has_function_privilege('service_role', 'public.informe_tutor_abrir(text, uuid)', 'execute'));


-- =====================================================================
-- 2. La sesión del niño (compartida con el tutor) no llega a nada
-- =====================================================================
select pruebas.sesion('authenticated', pruebas.id('N1'));
select pruebas.falla('PA-04 2.1 el niño no lee informe_tutor, ni sus propios pedidos',
  $q$select count(*) from public.informe_tutor$q$, 'permission denied');
select pruebas.falla('PA-04 2.2 el niño no lee informe_tutor_acceso',
  $q$select count(*) from public.informe_tutor_acceso$q$, 'permission denied');
select pruebas.falla('PA-03d 2.3 el niño no inserta un pedido directo en la tabla',
  $q$insert into public.informe_tutor (nino_id, token_hash, correo, datos)
     values (pruebas.id('N1'), pruebas.hash('directo'), 'x@prueba.test', '{}')$q$, 'permission denied');
select pruebas.falla('PA-03d 2.4 el niño no pide el informe llamando a la función (sin contraseña)',
  $q$select public.informe_tutor_registrar(pruebas.id('N1'), pruebas.hash('sin_clave'), 'x@prueba.test', '{}')$q$,
  'permission denied');
select pruebas.falla('PA-04 2.5 el niño no abre el enlace llamando a la función directo',
  $q$select public.informe_tutor_abrir(pruebas.hash('vigente'), pruebas.id('N1'))$q$, 'permission denied');
select pruebas.falla('2.6 el niño no actualiza un pedido',
  $q$update public.informe_tutor set vence_at = now() + interval '1 year'$q$, 'permission denied');
select pruebas.falla('2.7 el niño no borra el registro de accesos',
  $q$delete from public.informe_tutor_acceso$q$, 'permission denied');


-- =====================================================================
-- 3. Un profesional vinculado y anon tampoco
-- =====================================================================
select pruebas.sesion('authenticated', pruebas.id('A'));
select pruebas.falla('PA-04 3.1 el profesional vinculado no lee los pedidos del tutor',
  $q$select count(*) from public.informe_tutor$q$, 'permission denied');
select pruebas.falla('3.2 el profesional vinculado no abre el enlace',
  $q$select public.informe_tutor_abrir(pruebas.hash('vigente'), pruebas.id('A'))$q$, 'permission denied');

select pruebas.sesion('anon');
select pruebas.falla('PA-04 3.3 anon no lee los pedidos',
  $q$select count(*) from public.informe_tutor$q$, 'permission denied');
select pruebas.falla('PA-04 3.4 anon no abre el enlace',
  $q$select public.informe_tutor_abrir(pruebas.hash('vigente'), null)$q$, 'permission denied');


-- =====================================================================
-- 4. Abrir el enlace (desde el servidor, con service_role)
-- =====================================================================
select pruebas.sesion('service_role');
select pruebas.ok('PA-04 4.1 con la cuenta del niño y antes de vencer devuelve la foto',
  (public.informe_tutor_abrir(pruebas.hash('vigente'), pruebas.id('N1')) -> 'datos' -> 'nino' ->> 'nombre') = 'nico');
select pruebas.ok('4.2 el acceso quedó registrado con el usuario',
  (select count(*) from public.informe_tutor_acceso a
   join public.informe_tutor i on i.id = a.informe_id
   where i.token_hash = pruebas.hash('vigente') and a.user_id = pruebas.id('N1')) = 1);
select public.informe_tutor_abrir(pruebas.hash('vigente'), pruebas.id('N1')) is not null;
-- En otra sentencia: una misma sentencia no ve lo que insertó la función.
select pruebas.ok('4.3 cada apertura suma un registro',
  (select count(*) from public.informe_tutor_acceso) = 2);
select pruebas.falla('PA-04 4.4 con otra cuenta: error genérico',
  $q$select public.informe_tutor_abrir(pruebas.hash('vigente'), pruebas.id('N2'))$q$, 'Enlace no válido');
select pruebas.falla('PA-04 4.5 vencido: error genérico',
  $q$select public.informe_tutor_abrir(pruebas.hash('vencido'), pruebas.id('N1'))$q$, 'Enlace no válido');
select pruebas.falla('PA-04 4.6 token inexistente: error genérico',
  $q$select public.informe_tutor_abrir(pruebas.hash('no_existe'), pruebas.id('N1'))$q$, 'Enlace no válido');
select pruebas.falla('PA-04 4.7 sin usuario (sin sesión): error genérico',
  $q$select public.informe_tutor_abrir(pruebas.hash('vigente'), null)$q$, 'Enlace no válido');
select pruebas.ok('4.8 los intentos rechazados no registran accesos',
  (select count(*) from public.informe_tutor_acceso) = 2);


-- =====================================================================
-- 5. Límite diario y validaciones de registrar
-- =====================================================================
select pruebas.ok('5.1 segundo pedido del día de N1: se registra',
  (public.informe_tutor_registrar(pruebas.id('N1'), pruebas.hash('p2'), 'tutor1@prueba.test', '{}') ->> 'informe') is not null);
select pruebas.ok('5.2 tercer pedido del día de N1: se registra',
  (public.informe_tutor_registrar(pruebas.id('N1'), pruebas.hash('p3'), 'tutor1@prueba.test', '{}') ->> 'informe') is not null);
select pruebas.falla('5.3 cuarto pedido del día de N1: rechazado por el límite',
  $q$select public.informe_tutor_registrar(pruebas.id('N1'), pruebas.hash('p4'), 'tutor1@prueba.test', '{}')$q$,
  'Límite de pedidos');
select pruebas.ok('5.4 el pedido vencido de hace 10 días no cuenta para el límite (siguen 3 de hoy)',
  (select count(*) from public.informe_tutor
   where nino_id = pruebas.id('N1')
     and (pedido_at at time zone 'America/Argentina/Buenos_Aires')::date
         = (now() at time zone 'America/Argentina/Buenos_Aires')::date) = 3);
select pruebas.ok('5.5 el límite es por niño: N2 puede pedir',
  (public.informe_tutor_registrar(pruebas.id('N2'), pruebas.hash('n2'), 'tutor2@prueba.test', '{}') ->> 'informe') is not null);
select pruebas.ok('5.6 el vencimiento por defecto es a los 7 días',
  (select vence_at - pedido_at from public.informe_tutor where token_hash = pruebas.hash('n2')) = interval '7 days');
select pruebas.falla('5.7 un niño que no existe: rechazado',
  $q$select public.informe_tutor_registrar(pruebas.id('A'), pruebas.hash('prof'), 'a@prueba.test', '{}')$q$,
  'no existe');
select pruebas.falla('5.8 token_hash que no es SHA-256 en hex: rechazado',
  $q$select public.informe_tutor_registrar(pruebas.id('N2'), 'token-en-texto', 'tutor2@prueba.test', '{}')$q$,
  'check');
select pruebas.falla('5.9 el mismo token dos veces: rechazado',
  $q$select public.informe_tutor_registrar(pruebas.id('N2'), pruebas.hash('n2'), 'tutor2@prueba.test', '{}')$q$,
  'unique');
select pruebas.falla('5.10 datos que no son un objeto JSON: rechazado',
  $q$select public.informe_tutor_registrar(pruebas.id('N2'), pruebas.hash('arr'), 'tutor2@prueba.test', '[]')$q$,
  'check');


-- =====================================================================
-- 6. Constraints y cascada
-- =====================================================================
select pruebas.sesion('postgres');
select pruebas.falla('6.1 vencimiento anterior al pedido: rechazado',
  $q$insert into public.informe_tutor (nino_id, token_hash, correo, datos, pedido_at, vence_at)
     values (pruebas.id('N2'), pruebas.hash('mal'), 'tutor2@prueba.test', '{}', now(), now() - interval '1 day')$q$,
  'informe_tutor_vence_check');
select pruebas.falla('6.2 correo sin arroba: rechazado',
  $q$insert into public.informe_tutor (nino_id, token_hash, correo, datos)
     values (pruebas.id('N2'), pruebas.hash('correo'), 'sin-arroba', '{}')$q$, 'check');

delete from auth.users where id = pruebas.id('N1');
select pruebas.ok('6.3 borrar la cuenta de N1 borra sus pedidos',
  not exists (select 1 from public.informe_tutor where nino_id = pruebas.id('N1')));
select pruebas.ok('6.4 y sus registros de acceso',
  (select count(*) from public.informe_tutor_acceso) = 0);
select pruebas.ok('6.5 los pedidos de N2 siguen',
  exists (select 1 from public.informe_tutor where nino_id = pruebas.id('N2')));


-- ---------------------------------------------------------------------
-- Resumen
-- ---------------------------------------------------------------------
select pruebas.sesion('postgres');
select format('Resumen 0010: %s pasan, %s fallan',
  count(*) filter (where pasa), count(*) filter (where not pasa)) from pruebas.resultado;

do $$
begin
  if exists (select 1 from pruebas.resultado where not pasa) then
    raise exception 'Hay escenarios de la 0010 que fallan';
  end if;
end $$;

rollback;
