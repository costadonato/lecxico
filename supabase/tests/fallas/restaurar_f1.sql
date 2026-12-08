-- =====================================================================
-- Lecxico · Inyección de fallas · Restaurar F1: vínculo activo
-- =====================================================================
--
-- NUNCA contra Supabase. Solo en una base descartable del Postgres local
-- (ver supabase/tests/README.md).
--
-- Deshace f1_vinculo_activo.sql: vuelve a crear es_profesional_vinculado
-- (p_nino) como está en las migraciones. Es una copia textual de la
-- versión vigente, 0001_slice1_esquema_rls.sql (6.2), sin cambios
-- posteriores: misma firma, mismos atributos (sql, stable, security
-- definer, search_path = public), mismo cuerpo y los mismos revoke/grant
-- del apartado 10 de la 0001.
--
-- Lo aplica scripts/falla-ida-y-vuelta.mjs (npm run falla -- f1), que
-- después compara pg_get_functiondef con la definición guardada antes de
-- romperla. Si la 0001 o una migración posterior cambia esta función, hay
-- que actualizar este archivo.
-- =====================================================================

begin;

-- 6.2 ¿El usuario actual es profesional con vínculo ACTIVO con p_nino?
--     SECURITY DEFINER: lee profesional_nino sin pasar por su RLS, así las
--     políticas de otras tablas pueden usarla sin recursión.
create or replace function public.es_profesional_vinculado(p_nino uuid)
returns boolean
language sql
stable
security definer
set search_path = public
as $$
  select exists (
    select 1
    from public.profesional_nino pn
    where pn.profesional_id = auth.uid()
      and pn.nino_id        = p_nino
      and pn.estado         = 'activa'
  );
$$;

-- Permisos: los mismos del apartado 10 de la 0001.
revoke all on function public.es_profesional_vinculado(uuid)                  from public, anon;
grant execute on function public.es_profesional_vinculado(uuid)                  to authenticated;

commit;
