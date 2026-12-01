-- =====================================================================
-- Lecxico · PB-58 — La evaluación guarda la etapa escolar del niño
-- =====================================================================
--
-- Requiere la 0001 a la 0010 aplicadas. Solo toca la tabla test.
--
-- Cómo correrla: pegar el archivo completo en el SQL Editor de Supabase
-- y ejecutarlo. Está envuelta en BEGIN/COMMIT: si algo falla, no queda
-- nada a medias.
--
-- Idempotencia: se puede volver a correr sin perder datos (ADD COLUMN IF
-- NOT EXISTS, DROP CONSTRAINT IF EXISTS + ADD, CREATE OR REPLACE,
-- DROP TRIGGER IF EXISTS + CREATE y REVOKE).
--
-- Por qué: los cortes de correspondencia sonido-letra y de denominación
-- rápida del primario dependen del grado (lib/test/franjas.ts). Hasta
-- ahora la tabla test no guardaba la etapa escolar, así que se usaba la
-- etapa ACTUAL del niño: una evaluación tomada en 1.º y mirada con el niño
-- en 2.º quedaba con la franja de 2.º (devolución del director, 27/11).
--
-- Cambios:
--   1. test.etapa_escolar: columna nueva, nullable, con los mismos valores
--      que ninos.etapa_escolar. Sin valor por defecto.
--   2. Trigger BEFORE INSERT test_fijar_etapa_escolar: la toma de la fila
--      de ninos del niño en ese momento e ignora lo que venga en el INSERT.
--      Así funciona con guardar_test sin cambiar su firma ni la interfaz.
--   3. Las evaluaciones anteriores quedan en null: NO se rellenan con la
--      etapa actual, porque eso es justamente lo que estaría mal. El código
--      usa la etapa actual solo cuando la de la evaluación es null.
--
-- Qué no cambia: nadie puede modificar una evaluación guardada desde el
-- cliente. Desde la 0001, anon no tiene ningún permiso sobre test y
-- authenticated solo tiene SELECT (sin UPDATE de tabla ni de columna); la
-- única escritura es guardar_test, que inserta. Por eso no hace falta
-- ninguna política ni trigger nuevo para que etapa_escolar no se pueda
-- cambiar: lo prueban los escenarios PA-09 y PA-15 de
-- supabase/tests/0011_etapa_en_test.sql.
-- =====================================================================

begin;

-- ---------------------------------------------------------------------
-- 1. Columna test.etapa_escolar
-- ---------------------------------------------------------------------
alter table public.test
  add column if not exists etapa_escolar text;

-- Mismos valores que ninos_etapa_escolar_check (0001). Null = evaluación
-- anterior a la 0011.
alter table public.test
  drop constraint if exists test_etapa_escolar_check;
alter table public.test
  add constraint test_etapa_escolar_check
  check (etapa_escolar is null or etapa_escolar in ('sala_4', 'sala_5', 'primero', 'segundo', 'tercero'));

comment on column public.test.etapa_escolar is
  'Etapa escolar del niño al tomar la evaluación (0011, PB-58). La fija el trigger test_fijar_etapa_escolar con la de ninos en ese momento, nunca el cliente, y no se modifica después. Da el grado de las franjas que dependen del grado (correspondencia sonido-letra y denominación rápida del primario), para que una evaluación de 1.º se siga leyendo con los cortes de 1.º aunque el niño pase de grado. Null en las evaluaciones anteriores a la 0011: ahí se usa la etapa actual del niño.';


-- ---------------------------------------------------------------------
-- 2. Trigger: la etapa sale de ninos, no del INSERT
-- ---------------------------------------------------------------------
-- SECURITY DEFINER para leer ninos sin depender de la RLS ni de los
-- permisos de quien inserta (guardar_test, o service_role). Si el niño no
-- tiene fila en ninos, queda null; guardar_test ya rechaza ese caso antes.
create or replace function public.test_fijar_etapa_escolar()
returns trigger
language plpgsql
security definer
set search_path = public
as $$
begin
  new.etapa_escolar := (
    select n.etapa_escolar
    from public.ninos n
    where n.profile_id = new.nino_id
  );
  return new;
end;
$$;

comment on function public.test_fijar_etapa_escolar() is
  'Trigger BEFORE INSERT de test (0011): copia la etapa escolar actual del niño en test.etapa_escolar e ignora el valor del INSERT.';

-- Una función de trigger no se puede llamar directamente, pero se quitan
-- igual los permisos por defecto (PUBLIC y los de Supabase).
revoke all on function public.test_fijar_etapa_escolar() from public, anon, authenticated;

drop trigger if exists test_fijar_etapa_escolar on public.test;
create trigger test_fijar_etapa_escolar
  before insert on public.test
  for each row
  execute function public.test_fijar_etapa_escolar();

commit;
