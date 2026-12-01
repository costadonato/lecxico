# Inyección de fallas en las reglas de acceso

**Fecha:** 01/12/2026 · **Commit:** `913a72b`, con los cambios de S18 sin commitear (numeración de escenarios y archivos de `supabase/tests/fallas/`) · **Postgres local:** 16.2

El objetivo es demostrar que los escenarios de acceso indebido (métrica PA) detectan una regla rota, no solo que pasan con la regla correcta.

## Procedimiento

Para cada falla, por separado, en una base descartable nueva del Postgres local (nunca en Supabase):

1. `00_simular_supabase.sql` y las migraciones `0001` a `0010`, en el orden de `supabase/tests/README.md`.
2. El archivo de la falla, de `supabase/tests/fallas/`. Reemplaza la regla por una versión rota, con la misma firma, los mismos atributos (`security definer`, `search_path`) y los mismos permisos que la versión vigente.
3. Los siete archivos de escenarios.
4. Se anotan los escenarios que dan `FALLA` (en la 0006, `ok = f` en la tabla del final).

Ningún archivo cortó antes del resumen. Cada caso atrapa su propio error y el archivo solo termina con error al final, así que en las tres corridas los siete archivos registraron todos sus escenarios (62, 82, 23, 24, 55, 83 y 40).

## Resultado

Los números son los de cada archivo (`<sección>.<n>`, como en `docs/matriz-pa-conteo.md`).

| Regla rota | Cómo se rompió | Escenarios de la fila esperada que fallaron | Filas | Cantidad |
| --- | --- | --- | --- | ---: |
| `es_profesional_vinculado` (vínculo activo, 0001) | Devuelve siempre verdadero (`f1_vinculo_activo.sql`) | 0001 a 0004: 3.1, 3.2 · 0006: 1.13, 1.14, 1.15 · 0008: 3.6, 3.7, 4.3, 5.5, 6.4 · 0009: 4.1, 4.2, 4.3, 4.4, 5.10 | PA-05 (5), PA-06 (1), PA-07 (2), PA-11 (7) | 15 de 27 |
| `profesional_puede_ver_registro` (historial compartido, 0005) | Devuelve siempre verdadero (`f2_historial_compartido.sql`) | 0005: 4.1, 4.2, 4.14, 4.16 · 0007: 4.5, 4.6 · 0008: 4.2, 5.6 · 0009: 5.1, 5.2, 8.2 | PA-08 (11) | 11 de 35 |
| Grado habilitado en `guardar_partida` (0009) | Se quitó el control del grado en la rama de práctica; el resto de la función, igual (`f3_grado_habilitado.sql`) | 0008: 2.4 | PA-10 (1) | 1 de 5 |

Detalle por fila de la matriz:

- **F1:** PA-05: 0001 a 0004 3.1, 3.2; 0008 3.7, 4.3, 6.4. PA-06: 0006 1.14. PA-07: 0006 1.15; 0009 5.10. PA-11: 0006 1.13; 0008 3.6, 5.5; 0009 4.1, 4.2, 4.3, 4.4.
- **F2:** PA-08: 0005 4.1, 4.2, 4.14, 4.16; 0007 4.5, 4.6; 0008 4.2, 5.6; 0009 5.1, 5.2, 8.2.
- **F3:** PA-10: 0008 2.4 ("rechaza el grado 2 sin desbloquear": la partida se guardó sin error).

## Escenarios que fallaron fuera de la fila esperada

Fallan por dos motivos. Uno es el efecto directo de la regla rota en otras políticas: por ejemplo, con F1 o F2 la cuenta del niño también pasa la regla. El otro es en cascada: una escritura indebida que no se rechazó cambia los datos que ven los escenarios siguientes.

| Falla | Escenarios | Filas | Cantidad |
| --- | --- | --- | ---: |
| F1 | 0001 a 0004: 2.1, 2.3, 2.4 (PA-02), VÁLIDO 8.5 · 0006: 2.2 (válido; en cascada: quedaron guardadas las evaluaciones de 1.13 a 1.15) · 0008: 2.11 (PA-09), 2.15 (PA-12), 2.17 (PA-02), 4.1 y 5.8 (válidos, en cascada) · 0009: VÁLIDO 6.4 y VÁLIDO 8.1 (en cascada: tareas de 4.1 a 4.4) | PA-02 (4), PA-09 (1), PA-12 (1), válidos (6) | 12 |
| F2 | 0005: 4.4 (PA-06), 4.6 (PA-12), 4.9 (PA-07), 4.15 (válido), 4.17 (PA-02) · 0007: 2.1, 2.2, 2.3, 2.5 (PA-12), 3.1, 3.2 (PA-02), 5.1 (PA-06), 5.2 (PA-07), 5.3 (PA-05) · 0008: 4.3 (PA-05) · 0009: 5.7, 8.3 (PA-05), 5.8 (PA-06), 5.9, 8.4 (PA-07), 6.1, 6.2 (sin fila), 6.21, 8.5 (PA-02) | PA-02 (5), PA-05 (4), PA-06 (3), PA-07 (4), PA-12 (5), sin fila (2), válido (1) | 24 |
| F3 | 0008: 2.5, 2.7, 4.1 (válidos), 4.2 (PA-08) | PA-08 (1, en cascada), válidos (3) | 4 |

En F2, las políticas de lectura de evaluaciones y tareas usan solo `profesional_puede_ver_registro`, sin un control de vínculo aparte. Por eso, con la regla rota, también fallan los escenarios de PA-05, PA-06 y PA-07 y los de la cuenta del niño (PA-02 y PA-12). En F3, el PA-08 4.2 de la 0008 no detecta la falla de F3: falla porque la partida en grado 2 del escenario 2.4 quedó guardada y cambia el conteo de prácticas.

## Corrida limpia final

En una base nueva, sin ninguna falla: **369 escenarios, todos PASA** (62, 82, 23, 24, 55, 83 y 40).

## Conclusión

Cada una de las tres reglas rotas hace fallar al menos un escenario de su fila de la matriz (F1: 15, F2: 11, F3: 1): no se encontraron huecos. PA-10 depende de un solo escenario (0008 2.4).
