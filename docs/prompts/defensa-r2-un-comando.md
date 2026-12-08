# Defensa (R-2) — Suite SQL con un comando e inyección de fallas de ida y vuelta

**Rama:** `defensa-r2` · **Migración:** ninguna · **Dueña:** Camila

## Contexto

Preparamos la defensa oral del trabajo final (recomendación R-2 del tribunal). Tenemos que mostrar en vivo, desde la terminal (cmd de Windows), la suite de Vitest y la de escenarios SQL con UN comando cada una, y una inyección de fallas de ida y vuelta (romper una regla de acceso, ver fallar los escenarios, restaurarla, ver que pasan todos). Hoy la suite SQL son ~25 comandos psql sueltos (`supabase/tests/README.md`, "Aplicar y probar") y no hay forma de restaurar una función rota.

Estamos en la rama `defensa-r2`. Reglas: no toques código de la app, ni `supabase/migrations/`, ni los archivos de escenarios existentes de `supabase/tests/`, ni los tres archivos de `supabase/tests/fallas/`. No modifiques `docs/inyeccion-fallas.md`: es la evidencia del 01/12 que cita el informe. Nunca nada contra Supabase. Solo Node, sin dependencias nuevas.

## 1. `scripts/sql-local.mjs` (módulo compartido)

- Ubica psql, initdb y pg_ctl: variable `PGBIN` si existe; si no, `C:\Program Files\PostgreSQL\16\bin` en Windows y el PATH en otros sistemas.
- Conexión FIJA en el código: host localhost, puerto 55432, usuario postgres, base `lecxico_pruebas`. No lee `.env` ni variables de Supabase. psql siempre con `-q -v ON_ERROR_STOP=1` y `PGCLIENTENCODING=UTF8` en el entorno.
- Un solo lugar con la lista ordenada: `00_simular_supabase.sql`, las migraciones en el orden del README (incluida la doble aplicación de 0009, 0010 y 0011, que comprueba la idempotencia) y los 8 archivos de escenarios.
- `armarBase()`: borra y recrea `lecxico_pruebas` y aplica la simulación y las migraciones. Si no puede conectar: "El Postgres local no está levantado. Corré: npm run pg:levantar".
- `correrEscenarios()`: corre los 8 archivos y devuelve, por archivo, los escenarios que pasan y los que fallan (texto del caso, código PA si tiene, número) y si psql terminó con error. Formatos: la mayoría imprime "PASA <caso>" (NOTICE) o "FALLA <caso> (detalle)" (WARNING); la 0006 imprime una tabla con columna ok y al final un NOTICE "Todos los escenarios dieron lo esperado (N en total)" o un ERROR "FALLARON: caso; caso; …". Ojo: el ERROR final "FALLARON escenarios de la 0009 (ver arriba)" y "Hay escenarios que fallaron" no son escenarios. Un archivo que termina con error cuenta como fallido aunque no se haya podido contar.

## 2. `scripts/pg-local.mjs` y npm scripts `pg:levantar`, `pg:apagar`, `pg:estado`

- Datos en `path.join(os.tmpdir(), 'lecxico-pg')`, log en `os.tmpdir()/lecxico-pg.log`, puerto 55432.
- levantar: si la carpeta no existe, `initdb -U postgres -A trust -E UTF8 --locale=C`; después `pg_ctl start -o "-p 55432"` y espera a que acepte conexiones. Si ya estaba levantado, lo dice y sale con 0.

## 3. `scripts/pruebas-sql.mjs` y npm script `test:sql`

- `armarBase()` + `correrEscenarios()`. Imprime una línea por archivo ("0007_perfil_sin_resultados   24 pasan   0 fallan"), los escenarios que fallaron (si hay), el total y el tiempo total. Sale con 1 si algo falla.
- Con la base sana se esperan 62, 82, 23, 24, 55, 83, 40 y 36: 405. Si el conteo de un archivo no coincide con su propio resumen, avisarlo.
- `--detalle` muestra la salida completa de psql. `--guardar` escribe la salida completa y el resumen en `docs/evidencias/defensa/test-sql-AAAA-MM-DD-HHMM.txt`.

## 4. `supabase/tests/fallas/restaurar_f1.sql` y `restaurar_f2.sql`

- Copia textual de la versión vigente de `es_profesional_vinculado` (0001, apartado 6.2) y de `profesional_puede_ver_registro` (0005), con los mismos atributos y el mismo revoke/grant, en `begin; … commit;`, con un encabezado como el de los archivos de fallas.

## 5. `scripts/falla-ida-y-vuelta.mjs` y npm script `falla` (uso: `npm run falla -- f1 | f2 | f3`)

- `armarBase()`. Guarda `pg_get_functiondef` de la función que se va a romper (f1: `es_profesional_vinculado`; f2: `profesional_puede_ver_registro`).
- Paso 1, "Regla rota": aplica `fallas/fN_*.sql` y dice en una línea qué función se rompió y cómo.
- Paso 2: `correrEscenarios()` y muestra SOLO los escenarios que fallan, agrupados por fila de la matriz (PA-05, PA-06, …; los que no tienen código, como "válidos"), con archivo y número, y el total. Marca la fila esperada (f1: PA-05, PA-06, PA-07, PA-11; f2: PA-08; f3: PA-10).
- Pausa "Enter para restaurar la regla" (salvo con `--sin-pausa`).
- Paso 3: aplica `fallas/restaurar_fN.sql`, compara `pg_get_functiondef` con el guardado y muestra "Función restaurada: idéntica a la de las migraciones". Para f3 (no tiene archivo de restaurar) vuelve a armar la base desde las migraciones. Después `correrEscenarios()` y muestra "405 de 405 escenarios pasan".
- Sale con 0 solo si en el paso 2 falló al menos un escenario de la fila esperada y en el paso 3 pasan todos. `--guardar` como en el punto 3 (`falla-fN-AAAA-MM-DD-HHMM.txt`).
- La salida tiene que leerse bien proyectada: títulos de paso claros, sin la salida cruda de psql (salvo `--detalle`).

## 6. Documentación

- Al principio de `supabase/tests/README.md`, una sección "Un comando" con `pg:levantar`, `test:sql`, `falla` y `pg:apagar`. Mantener la lista manual de "Aplicar y probar" como referencia, con una nota de que el script la sigue desde `scripts/sql-local.mjs`.
- En la sección "Inyección de fallas" del README: hoy dice migraciones 0001 a 0010 y siete archivos de escenarios; ahora son 0001 a 0011 y ocho. Sumar los archivos de restaurar.
- Guardar este prompt en `docs/prompts/defensa-r2-un-comando.md`, con el formato de los demás.

## 7. Verificación antes de terminar (con el Postgres local)

- `npm run test:sql` → 405 pasan.
- `npm run falla -- f1 --sin-pausa` → 27 fallan; de su fila: PA-05 5, PA-06 1, PA-07 2, PA-11 7. El PA-05 5.3 de la 0007 NO debe fallar con f1.
- `npm run falla -- f2 --sin-pausa` → 35 fallan; PA-08 11; entre los que fallan, PA-05 5.3 de la 0007.
- `npm run falla -- f3 --sin-pausa` → falla PA-10 2.4 de la 0008.
- En los tres, el paso 3 termina con 405 de 405.
- `npm test` y `npx tsc --noEmit`.

Reportá los tiempos de cada comando. Si algún número no coincide, no lo ajustes: avisalo en el resumen.
