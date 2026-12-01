-- =====================================================================
-- Lecxico · Inyección de fallas · F2: historial compartido
-- =====================================================================
--
-- NUNCA contra Supabase. NUNCA con la suite normal. Solo en una base
-- descartable del Postgres local (ver supabase/tests/README.md).
--
-- Rompe a propósito profesional_puede_ver_registro(p_nino, p_autor):
-- devuelve siempre verdadero. Así un profesional ve lo registrado por
-- otro aunque el tutor no haya compartido el historial (y aunque no tenga
-- vínculo activo, en las políticas que solo usan esta función).
--
-- Versión vigente: 0005_s8_contrasena_tutor.sql, sin cambios posteriores.
-- Misma firma, mismos atributos (sql, stable, security definer,
-- search_path = public) y mismos permisos.
--
-- Orden: 00_simular_supabase.sql, migraciones 0001 a 0010, este archivo,
-- los siete archivos de escenarios. Resultado esperado: algún escenario
-- de PA-08 da FALLA. Ver docs/inyeccion-fallas.md.
-- =====================================================================

begin;

create or replace function public.profesional_puede_ver_registro(p_nino uuid, p_autor uuid)
returns boolean
language sql
stable
security definer
set search_path = public
as $$
  -- FALLA INYECTADA: no consulta el vínculo ni comparte_historial.
  select true;
$$;

revoke all     on function public.profesional_puede_ver_registro(uuid, uuid) from public, anon;
grant  execute on function public.profesional_puede_ver_registro(uuid, uuid) to authenticated;

commit;
