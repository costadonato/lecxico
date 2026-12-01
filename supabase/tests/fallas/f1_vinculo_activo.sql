-- =====================================================================
-- Lecxico · Inyección de fallas · F1: vínculo activo
-- =====================================================================
--
-- NUNCA contra Supabase. NUNCA con la suite normal. Solo en una base
-- descartable del Postgres local (ver supabase/tests/README.md).
--
-- Rompe a propósito es_profesional_vinculado(p_nino): devuelve siempre
-- verdadero, para cualquier usuario y cualquier niño. Así cualquier
-- profesional (sin vínculo, con la invitación pendiente o dado de baja)
-- pasa las políticas y funciones que dependen del vínculo activo.
--
-- Versión vigente: 0001_slice1_esquema_rls.sql (6.2), sin cambios
-- posteriores. Misma firma, mismos atributos (sql, stable, security
-- definer, search_path = public) y mismos permisos.
--
-- Orden: 00_simular_supabase.sql, migraciones 0001 a 0010, este archivo,
-- los siete archivos de escenarios. Resultado esperado: algún escenario
-- de PA-05, PA-06, PA-07 o PA-11 da FALLA. Ver docs/inyeccion-fallas.md.
-- =====================================================================

begin;

create or replace function public.es_profesional_vinculado(p_nino uuid)
returns boolean
language sql
stable
security definer
set search_path = public
as $$
  -- FALLA INYECTADA: no consulta profesional_nino.
  select true;
$$;

revoke all on function public.es_profesional_vinculado(uuid) from public, anon;
grant execute on function public.es_profesional_vinculado(uuid) to authenticated;

commit;
