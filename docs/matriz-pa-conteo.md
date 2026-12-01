# Conteo de la matriz PA

> No editar a mano: lo genera `npm run pa:contar` (`scripts/contar-pa.mjs`).

Generado el 01/12/2026, commit `b7610f9`, con cambios sin commitear en `supabase/tests/` o en la matriz.

Cuenta los escenarios escritos en `supabase/tests/0*.sql` (salvo `00_simular_supabase.sql`) y los agrupa por fila de `docs/matriz-pa.md`. Un escenario es de acceso indebido si su etiqueta empieza con un código PA; si no, es válido. Que todos den PASA se comprueba corriendo los archivos en el Postgres local (`supabase/tests/README.md`).

Funciones que cuentan como escenario: `pruebas.ok`, `pruebas.falla`, `pruebas.anda`, `pruebas.sin_cambios`, `pg_temp.probar`, `pg_temp.probar_sql` y el INSERT directo en `resultado` de la 0006.

## Por archivo

| Archivo | Escenarios | De acceso indebido | Válidos |
| --- | ---: | ---: | ---: |
| `0001_0004_base_y_vinculacion.sql` | 62 | 48 | 14 |
| `0005_s8_contrasena_tutor.sql` | 82 | 38 | 44 |
| `0006_denominacion_rapida.sql` | 23 | 5 | 18 |
| `0007_perfil_sin_resultados.sql` | 24 | 15 | 9 |
| `0008_entrenamiento.sql` | 55 | 16 | 39 |
| `0009_tareas.sql` | 83 | 24 | 59 |
| `0010_informe_tutor.sql` | 40 | 13 | 27 |
| `0011_etapa_en_test.sql` | 36 | 12 | 24 |
| **Total** | **405** | **171** | **234** |

## Por fila de la matriz

Los números son los de cada archivo (`<sección>.<n>`).

| ID | Escenario de acceso indebido | Escenarios que lo verifican | Cantidad |
| --- | --- | --- | ---: |
| PA-01 | Usuario sin sesión | 0001 a 0004: 1.1, 1.2, 1.3, 1.4, 1.5, 1.6, 1.7, 1.8; 0005: 1.1, 1.2, 1.3, 1.8, 1.9; 0006: 1.16; 0007: 6.1, 6.2; 0008: 4.4; 0009: 2.1, 2.2, 2.3, 2.4, 2.5; 0011: 4.11 | 23 |
| PA-02 | Cuenta de niño que intenta ver datos de otro niño | 0001 a 0004: 2.1, 2.2, 2.3, 2.4, 2.5; 0005: 4.17; 0007: 3.1, 3.2; 0008: 2.17; 0009: 6.20, 6.21, 8.5 | 12 |
| PA-03a | Sesión abierta que intenta aceptar una invitación sin la contraseña o llamando directamente a las funciones | 0005: 1.4, 1.10, 2.1, 2.5, 3.1, 3.2, 3.3 | 7 |
| PA-03b | Ídem, dar de baja un vínculo | 0005: 1.5, 1.11, 2.2, 5.1, 5.2, 5.3 | 6 |
| PA-03c | Ídem, modificar la etapa escolar | 0005: 1.6, 1.12, 1.13, 2.3, 6.3, 6.4 | 6 |
| PA-03d | Ídem, pedir el informe (S17) | 0010: 2.3, 2.4 | 2 |
| PA-03e | Ídem, eliminar la cuenta | 0001 a 0004: 6.1, 6.2, 6.3, 6.4, 6.5 | 5 |
| PA-04 | Acceso al enlace del informe sin sesión, con otra cuenta o vencido (S17) | 0010: 2.1, 2.2, 2.5, 3.1, 3.3, 3.4, 4.1, 4.4, 4.5, 4.6, 4.7 | 11 |
| PA-05 | Profesional sin vínculo que intenta leer datos del niño | 0001 a 0004: 3.1, 3.2, 3.3, 3.4; 0007: 5.3; 0008: 3.7, 4.3, 6.4; 0009: 5.7, 8.3 | 10 |
| PA-06 | Profesional con la invitación pendiente | 0005: 4.4, 4.5; 0006: 1.14; 0007: 5.1; 0009: 5.8 | 5 |
| PA-07 | Profesional con el vínculo dado de baja, incluidas las evaluaciones que tomó | 0005: 4.9; 0006: 1.15; 0007: 5.2; 0009: 5.9, 5.10, 8.4 | 6 |
| PA-08 | Profesional que intenta ver lo registrado por otro sin que el tutor lo haya compartido | 0005: 4.1, 4.2, 4.14, 4.16; 0007: 4.5, 4.6; 0008: 4.2, 5.6, 5.7; 0009: 5.1, 5.2, 5.4, 8.2 | 13 |
| PA-09 | Cuenta de niño que intenta modificar resultados ya registrados | 0001 a 0004: 4.1, 4.2, 4.3, 4.4; 0006: 1.12; 0007: 2.6; 0008: 2.11, 2.12, 2.16; 0009: 4.5; 0011: 4.1, 4.2, 4.3 | 13 |
| PA-10 | Cuenta de niño que intenta asignarse un grado sin cumplir la regla de desbloqueo | 0008: 2.4 | 1 |
| PA-11 | Profesional sin vínculo activo que intenta crear tareas o evaluaciones | 0006: 1.13; 0008: 3.6, 5.5; 0009: 4.1, 4.2, 4.3, 4.4 | 7 |
| PA-12 | Cuenta de niño que intenta leer sus propias evaluaciones o partidas (definición del 14/10) | 0005: 4.6; 0007: 2.1, 2.2, 2.3, 2.4, 2.5; 0008: 2.15; 0009: 6.10 | 8 |
| PA-13 | Escrituras indebidas sobre el perfil (compromiso, rol, práctica registrada por un profesional) | 0001 a 0004: 7.1, 7.2, 7.3, 7.4, 7.5, 7.6, 7.7, 7.8; 0005: 7.4, 7.5, 7.6, 7.7, 7.8; 0008: 3.4 | 14 |
| PA-14 | Uso indebido de las invitaciones | 0001 a 0004: 9.2, 9.3, 9.4, 9.5, 9.6, 9.7, 9.8, 9.9 | 8 |
| PA-15 | Profesional que intenta modificar o borrar una evaluación o una partida registrada | 0001 a 0004: 5.1, 5.2, 5.3, 5.4, 5.5, 5.6; 0011: 4.4, 4.5, 4.6, 4.7, 4.8, 4.9, 4.10, 5.3 | 14 |
| **Total** | | | **171** |

## Origen de las filas

| Origen | Filas | Escenarios |
| --- | --- | ---: |
| Lista de la propuesta V6.1 (6.3) | PA-01 a PA-11 (15 filas, con PA-03a a PA-03e y PA-04) | 127 |
| Agregadas por el equipo | PA-12 a PA-15 (4 filas) | 44 |
| **Total** | 19 filas | **171** |
