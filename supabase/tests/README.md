# Pruebas SQL de acceso indebido

Cada migración que toca permisos trae acá sus escenarios de acceso indebido (métrica PA de la propuesta). Se corren en un Postgres local que simula Supabase. **Nunca contra Supabase.**

## Un comando

En cmd, desde la raíz del repo. Hace falta PostgreSQL 15 o más nuevo (ver "Requisitos"); los scripts buscan los programas en `PGBIN` o, si no está definida, en `C:\Program Files\PostgreSQL\16\bin`.

```
npm run pg:levantar
npm run test:sql
npm run falla -- f1
npm run pg:apagar
```

| Comando | Qué hace |
| --- | --- |
| `npm run pg:levantar` | Crea (la primera vez) y levanta un Postgres descartable en `%TEMP%\lecxico-pg`, puerto 55432, con log en `%TEMP%\lecxico-pg.log`. No toca el servicio de Postgres instalado ni pide contraseña. Si ya estaba levantado, lo dice. `npm run pg:estado` muestra si está levantado. |
| `npm run test:sql` | Borra y recrea la base `lecxico_pruebas`, aplica `00_simular_supabase.sql` y las migraciones, corre los 8 archivos de escenarios y muestra cuántos pasan y fallan en cada uno, los que fallaron y el tiempo. Con la base sana: 405 de 405. Termina con 1 si algo falla. `--detalle` muestra la salida completa de psql; `--guardar` la escribe, con el resumen, en `docs/evidencias/defensa/test-sql-AAAA-MM-DD-HHMM.txt`. |
| `npm run falla -- f1` (o `f2`, `f3`) | Inyección de fallas de ida y vuelta (ver "Inyección de fallas"): base nueva, rompe la regla, corre los escenarios y muestra solo los que fallan, agrupados por fila de la matriz con la fila esperada primero; espera Enter, restaura la regla, comprueba que la función quedó idéntica a la de las migraciones y vuelve a correr todo (405 de 405). Termina con 0 solo si falló algún escenario de la fila esperada y, restaurada, pasan todos. `--sin-pausa` no espera Enter; `--detalle` y `--guardar` como en `test:sql` (`falla-fN-AAAA-MM-DD-HHMM.txt`). |
| `npm run pg:apagar` | Apaga el Postgres descartable. Los datos quedan en `%TEMP%\lecxico-pg` para la próxima vez. |

La conexión está fija en `scripts/sql-local.mjs` (`localhost:55432`, usuario `postgres`, base `lecxico_pruebas`): los scripts no leen `.env` ni las variables de Supabase, y quitan las variables `PG*` del entorno antes de llamar a psql. Si el servidor no está levantado, avisan: "El Postgres local no está levantado. Corré: npm run pg:levantar".

| Archivo | Qué hace |
| --- | --- |
| `00_simular_supabase.sql` | Roles `anon`, `authenticated` y `service_role`, permisos por defecto de Supabase, esquema `auth` con `auth.users`, `auth.uid()` y `auth.jwt()`, y la tabla `entrenamientos` que existía antes de la 0001. Se corre una vez, antes de las migraciones. |
| `0001_0004_base_y_vinculacion.sql` | Escenarios de las 0001 a 0004: tablas base (`profiles`, `ninos`, `profesional_nino`, `test`, `test_bloque_resultado`), su RLS y permisos, invitaciones (`invitar_nino`, `cancelar_invitacion`, `desvincular`, `vinculos_del_profesional`) y `ninos_para_test` (62 escenarios: 48 de acceso indebido y 14 válidos). |
| `0005_s8_contrasena_tutor.sql` | Escenarios de la 0005 (S8): funciones del tutor, sesión del niño, historial compartido, compromiso y eliminación de la cuenta. |
| `0006_denominacion_rapida.sql` | Escenarios de la 0006 (S9): `guardar_test` con denominación rápida (tiempo, errores y detalle), accesos indebidos y constraints de la tabla. |
| `0007_perfil_sin_resultados.sql` | Escenarios de la 0007 (S10): el niño ya no lee `test` ni `test_bloque_resultado`; el profesional con vínculo activo sí, según el historial compartido. |
| `0008_entrenamiento.sql` | Escenarios de la 0008 (S12): desbloqueo del 80 %, quién registra cada origen (consulta, tarea, práctica), juegos de solo consulta y de otro nivel, visibilidad de partidas y tareas, letra del entrenamiento y borrado en cascada (55 escenarios). Desde la 0009, sus llamadas a `crear_tarea` usan la firma nueva (hoy, hoy + 7, mayúscula, sin entregas fuera de término). |
| `0009_tareas.sql` | Escenarios de la 0009 (S15a): `hoy_ar()`, `crear_tarea` con fechas, letra y entregas fuera de término; qué tareas ve el niño (tabla y `tareas_del_nino`); partidas antes de empezar, vencidas y fuera de término; cancelar; `autores_de_tareas` (75 escenarios: 24 de acceso indebido). Desde S15b, 8 escenarios válidos de misiones (las partidas con `p_mision` no desbloquean y la misión propia se marca hecha con el tercer desafío): 83 en total. |
| `0010_informe_tutor.sql` | Escenarios de la 0010 (S17b): `informe_tutor` e `informe_tutor_acceso` sin permisos fuera de `service_role` (PA-03d y PA-04), `informe_tutor_abrir` con el mismo error para otra cuenta, vencido, inexistente o sin usuario, registro de cada acceso, límite de 3 pedidos por día y por niño, constraints y borrado en cascada (40 escenarios: 13 de acceso indebido). |
| `0011_etapa_en_test.sql` | Escenarios de la 0011 (PB-58): `test.etapa_escolar` la fija el trigger `test_fijar_etapa_escolar` con la etapa del niño al guardar, aunque el INSERT mande otra; si después cambia la etapa del niño, la evaluación conserva la suya; nadie la modifica desde el cliente: el niño u otro niño (PA-09), un profesional con vínculo activo, pendiente, dado de baja o sin vínculo (PA-15) ni anon (PA-01); las evaluaciones anteriores a la 0011 quedan en null (36 escenarios: 12 de acceso indebido). |

Los archivos de escenarios corren después de **todas** las migraciones, así que reflejan la regla vigente: por ejemplo, desde la 0007 el escenario 4.6 de la 0005 espera que el niño no vea sus evaluaciones.

### Numeración de los escenarios

En **todos** los archivos, cada escenario (de acceso indebido o válido) tiene un número propio `<sección>.<n>`: la sección es la del archivo, en el orden en que aparece, y `n` cuenta los escenarios dentro de ella. Ningún número se repite dentro de un archivo.

- Un escenario de acceso indebido empieza con su código de la matriz `docs/matriz-pa.md` y sigue con el número: `PA-03a 1.10 la sesión del niño no puede aceptar…`, `PA-03e 6.2 la sesión de N1 no borra su perfil`. La métrica PA se calcula sobre esos códigos.
- Un escenario válido lleva el número después de la palabra que ya usa el archivo (`VÁLIDO 8.4 N1 lee su propio perfil` en la 0001_0004 y la 0009) o al principio (`1.7 service_role sí tiene EXECUTE…`).
- Un escenario nuevo que no encaje en ninguna fila se avisa; la matriz no se amplía.

Los archivos de escenarios corren en una sola transacción que termina en `rollback`: no dejan datos y se pueden repetir. Cada caso imprime `PASA …` o `FALLA …` (la 0006 muestra una tabla con la columna `ok`), y al final hay un resumen. Un caso que falla no corta el archivo: se registra y el archivo termina con error recién al final, así que el resumen siempre lista todos los que fallaron.

## Contar la matriz

```
npm run pa:contar
```

`scripts/contar-pa.mjs` lee los escenarios de los archivos `0*.sql` (salvo `00_simular_supabase.sql`) y la tabla de filas de `docs/matriz-pa.md`, y escribe `docs/matriz-pa-conteo.md` (no se edita a mano): escenarios por archivo, escenarios de cada fila con su archivo y número, y origen de las filas. Controla que todo código PA exista en la matriz, que cada fila tenga al menos un escenario, que todo escenario con código tenga número y que ningún número se repita en un archivo; si algo falla, lo dice y termina con código 1. No ejecuta SQL: sus totales tienen que coincidir con los que imprime cada archivo al correrlo.

## Inyección de fallas (`fallas/`)

La carpeta `fallas/` tiene versiones **rotas a propósito** de tres reglas de acceso, para demostrar que los escenarios detectan una regla mal escrita. Resultado: `docs/inyeccion-fallas.md`.

| Archivo | Regla que rompe |
| --- | --- |
| `fallas/f1_vinculo_activo.sql` | `es_profesional_vinculado` devuelve siempre verdadero |
| `fallas/f2_historial_compartido.sql` | `profesional_puede_ver_registro` devuelve siempre verdadero |
| `fallas/f3_grado_habilitado.sql` | `guardar_partida` sin el control del grado habilitado |
| `fallas/restaurar_f1.sql` | Deshace F1: copia textual de `es_profesional_vinculado` de la 0001 (6.2), con sus mismos permisos |
| `fallas/restaurar_f2.sql` | Deshace F2: copia textual de `profesional_puede_ver_registro` de la 0005, con sus mismos permisos |

F3 no tiene archivo de restaurar: `guardar_partida` es larga y la vigente es la de la 0009, así que se vuelve a armar la base desde las migraciones.

**Nunca contra Supabase y nunca con la suite normal.** Cada falla se prueba por separado, en una base descartable nueva: `00_simular_supabase.sql`, las migraciones `0001` a `0011`, el archivo de la falla y los ocho archivos de escenarios. Se espera que algún escenario de la fila esperada dé `FALLA` (F1: PA-05, PA-06, PA-07 o PA-11; F2: PA-08; F3: PA-10). Después se restaura la regla (o se descarta la base) y tienen que pasar todos.

`npm run falla -- f1` (o `f2`, `f3`) hace todo el recorrido de ida y vuelta (ver "Un comando"). Con la 0011 incluida, el 08/12 dio lo mismo que `docs/inyeccion-fallas.md` (01/12, con siete archivos): F1, 27 escenarios fallan (15 de su fila); F2, 35 (11); F3, 5 (1). Los 36 escenarios de la 0011 no fallan con ninguna de las tres.

## Requisitos

PostgreSQL 15 o más nuevo, con ICU (la 0004 usa la collation `und-x-icu`). El instalador oficial de Windows la trae.

## Base descartable (recomendado)

Así no se toca el servicio de Postgres instalado ni se necesita su contraseña. En cmd, desde la raíz del repo:

```
set PGBIN=C:\Program Files\PostgreSQL\16\bin
set PGCLIENTENCODING=UTF8
"%PGBIN%\initdb.exe" -D %TEMP%\lecxico-pg -U postgres -A trust -E UTF8 --locale=C
"%PGBIN%\pg_ctl.exe" -D %TEMP%\lecxico-pg -o "-p 55432" -l %TEMP%\lecxico-pg.log start
"%PGBIN%\psql.exe" -p 55432 -U postgres -c "create database lecxico_pruebas"
```

## Aplicar y probar

Esta es la lista manual, como referencia: `npm run test:sql` hace lo mismo y sigue la lista de `scripts/sql-local.mjs` (constantes `SIMULACION`, `MIGRACIONES` y `ESCENARIOS`). Si se suma una migración o un archivo de escenarios, va en los dos lugares.

Las migraciones van en orden. Para comprobar la idempotencia, la última se aplica dos veces.

```
set PSQL="%PGBIN%\psql.exe" -p 55432 -U postgres -d lecxico_pruebas -q -v ON_ERROR_STOP=1
%PSQL% -f supabase\tests\00_simular_supabase.sql
%PSQL% -f supabase\migrations\0001_slice1_esquema_rls.sql
%PSQL% -f supabase\migrations\0002_slice2_auth.sql
%PSQL% -f supabase\migrations\0003_slice3_vinculacion.sql
%PSQL% -f supabase\migrations\0004_slice4_seleccion_nombres.sql
%PSQL% -f supabase\migrations\0005_s8_contrasena_tutor.sql
%PSQL% -f supabase\migrations\0006_s9_denominacion_rapida.sql
%PSQL% -f supabase\migrations\0007_s10_perfil_sin_resultados.sql
%PSQL% -f supabase\migrations\0008_s12_entrenamiento.sql
%PSQL% -f supabase\migrations\0009_s15_tareas.sql
%PSQL% -f supabase\migrations\0009_s15_tareas.sql
%PSQL% -f supabase\migrations\0010_s17_informe_tutor.sql
%PSQL% -f supabase\migrations\0010_s17_informe_tutor.sql
%PSQL% -f supabase\migrations\0011_etapa_en_test.sql
%PSQL% -f supabase\migrations\0011_etapa_en_test.sql
%PSQL% -f supabase\tests\0001_0004_base_y_vinculacion.sql
%PSQL% -f supabase\tests\0005_s8_contrasena_tutor.sql
%PSQL% -f supabase\tests\0006_denominacion_rapida.sql
%PSQL% -f supabase\tests\0007_perfil_sin_resultados.sql
%PSQL% -f supabase\tests\0008_entrenamiento.sql
%PSQL% -f supabase\tests\0009_tareas.sql
%PSQL% -f supabase\tests\0010_informe_tutor.sql
%PSQL% -f supabase\tests\0011_etapa_en_test.sql
```

La 0009 (S15) se aplica entre la 0008 y la 0010, y sus escenarios corren antes que los de la 0010. La 0010 no depende de ella. La 0011 (PB-58) va después de la 0010 y solo toca la tabla `test`.

Los `NOTICE: ... does not exist, skipping` de las migraciones son normales (vienen de los `drop ... if exists`).

## Empezar de cero y apagar

```
"%PGBIN%\psql.exe" -p 55432 -U postgres -c "drop database lecxico_pruebas" -c "create database lecxico_pruebas"
"%PGBIN%\pg_ctl.exe" -D %TEMP%\lecxico-pg stop
```

## Cómo se simula una sesión

Igual que en el SQL Editor de Supabase. Los escenarios usan `pruebas.sesion(rol, uid)`, que hace esto:

```sql
set local role authenticated;
select set_config('request.jwt.claims',
  json_build_object('sub', '<UID>', 'role', 'authenticated')::text, true);
```

Con `service_role` no hay claims (`auth.uid()` da null): así llama el servidor de Next.js a las funciones `tutor_*`.

## Al sumar una migración

1. Escribir `NNNN_sN_nombre.sql` acá, con el mismo armado (`begin`, ayudas de `pruebas`, casos, resumen, `rollback`).
2. Cubrir como mínimo: sesión anónima, la sesión del propio niño, otro niño, profesional sin vínculo, con vínculo pendiente y dado de baja. Cada escenario de acceso indebido empieza con su código PA-xx de `docs/matriz-pa.md`, y todos los escenarios llevan su número (ver "Numeración de los escenarios").
3. Sumar la migración y el archivo a la lista de "Aplicar y probar" y a `scripts/sql-local.mjs` (en `ESCENARIOS`, con su cantidad de escenarios esperados).
4. Correr `npm run pa:contar` y verificar que los totales coinciden con los de la corrida.
