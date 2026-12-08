-- =====================================================================
-- Lecxico · Inyección de fallas · Restaurar F2: historial compartido
-- =====================================================================
--
-- NUNCA contra Supabase. Solo en una base descartable del Postgres local
-- (ver supabase/tests/README.md).
--
-- Deshace f2_historial_compartido.sql: vuelve a crear
-- profesional_puede_ver_registro(p_nino, p_autor) como está en las
-- migraciones. Es una copia textual de la versión vigente,
-- 0005_s8_contrasena_tutor.sql (apartado 6), sin cambios posteriores:
-- misma firma, mismos atributos (sql, stable, security definer,
-- search_path = public), mismo cuerpo y los mismos revoke/grant.
--
-- Lo aplica scripts/falla-ida-y-vuelta.mjs (npm run falla -- f2), que
-- después compara pg_get_functiondef con la definición guardada antes de
-- romperla. Si la 0005 o una migración posterior cambia esta función, hay
-- que actualizar este archivo.
-- =====================================================================

begin;

-- 6. profesional_puede_ver_registro
-- ---------------------------------------------------------------------
-- ¿El usuario actual (profesional) puede ver un registro del niño p_nino
-- cuyo autor es el profesional p_autor? Sí, si tiene vínculo ACTIVO con el
-- niño y además:
--   * el registro es suyo (p_autor = auth.uid()), incluidas las
--     evaluaciones que tomó en un vínculo anterior, o
--   * el tutor eligió compartir el historial en ese vínculo.
-- Un registro con autor null (de un profesional que borró su cuenta)
-- cuenta como "de los demás": solo se ve si se comparte el historial.
--
-- La usan test_select y test_bloque_resultado_select. S12 la va a usar
-- para las tareas: las tareas de otros profesionales solo se ven si el
-- tutor compartió el historial (tabla 5 de la propuesta). La práctica en
-- casa no tiene autor profesional y la ven todos los profesionales con
-- vínculo activo: para eso se usa es_profesional_vinculado(), no esta.
--
-- SECURITY DEFINER: lee profesional_nino sin pasar por su RLS, así las
-- políticas la pueden usar sin recursión (igual que es_profesional_vinculado).
create or replace function public.profesional_puede_ver_registro(p_nino uuid, p_autor uuid)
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
      and (
        (p_autor is not null and p_autor = auth.uid())
        or pn.comparte_historial
      )
  );
$$;

revoke all     on function public.profesional_puede_ver_registro(uuid, uuid) from public, anon;
grant  execute on function public.profesional_puede_ver_registro(uuid, uuid) to authenticated;

commit;
