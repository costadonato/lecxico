# S18 — Numeración de los escenarios PA, conteo automático de la matriz e inyección de fallas

**Rama:** `s18-pa-conteo-fallas`, creada desde `main` actualizada · **Migración:** ninguna · **Dueño:** Camila

## Contexto

Leé primero `CLAUDE.md`, `docs/estado-proyecto.md`, `docs/matriz-pa.md` y `supabase/tests/README.md`.

El director pidió tres cosas sobre la métrica PA (devolución del 27/11, P-06.3, y extensión del 30/11, P-14.1):

1. **Trazabilidad individual.** En `0005` a `0008` cada escenario de acceso indebido tiene su número (por ejemplo, `PA-03a 1.10 …`). En `0001_0004_base_y_vinculacion.sql`, `0009_tareas.sql` y `0010_informe_tutor.sql`, muchos escenarios tienen el código PA pero no un número propio, así que la matriz los cuenta como "N casos" y no se pueden auditar uno por uno.
2. **Cifras generadas por el repositorio.** Hoy la tabla de la matriz del informe y los totales se cuentan a mano. Hace falta un script que los cuente desde los archivos SQL y controle la matriz.
3. **Inyección de fallas.** Demostrar que las pruebas de PA detectan una regla de acceso rota. Hasta ahora sabemos que pasan, pero no que fallarían si la regla estuviera mal.
No cambies ninguna migración ni la lógica de ningún escenario. No hagas commits, no cambies de rama, no hagas push y no apliques nada en Supabase: todo corre en el Postgres local, como dice `supabase/tests/README.md`.

## 1. Numerar los escenarios

En `0001_0004_base_y_vinculacion.sql`, `0009_tareas.sql` y `0010_informe_tutor.sql`:

- Dale a **cada escenario** (los de acceso indebido y los válidos) un número propio con el mismo formato que usan `0005` a `0008`: `<sección>.<n>`, con las secciones del archivo en el orden en que aparecen.
  - Si el escenario tiene código PA, el número va después del código: `PA-03e 2.3 la sesión de N1 no borra su perfil`.
  - Si es válido, después de la palabra que ya usa el archivo: `VÁLIDO 1.4 …`.
- **Cambiá solo el texto de la etiqueta.** No toques la sentencia, el resultado esperado ni el orden. El código PA de cada escenario queda como está.
- Ningún número se repite dentro de un archivo.
- Volvé a correr la cadena completa (`00_simular_supabase.sql`, las migraciones `0001` a `0010` y los siete archivos de escenarios) y confirmá que dan exactamente lo mismo que antes: **369 escenarios, todos PASA, 159 de acceso indebido**. Por archivo: 62, 82, 23, 24, 55, 83 y 40.
## 2. Script que cuenta la matriz

Creá `scripts/contar-pa.mjs`, en Node sin dependencias nuevas, y sumalo a `package.json` como `"pa:contar": "node scripts/contar-pa.mjs"`.

**Qué lee:**
- Los archivos `supabase/tests/0*.sql`, salvo `00_simular_supabase.sql`.
- La tabla de filas de `docs/matriz-pa.md`: la columna ID, de `PA-01` a `PA-15`.
**Qué es un escenario:** cada llamada a una función de `pruebas` que imprime `PASA`/`FALLA` y lleva una etiqueta como primer argumento. Revisá en `00_simular_supabase.sql` y en los archivos cuáles son (por ejemplo `pruebas.falla`, `pruebas.ok`, `pruebas.anda`, `pruebas.sin_cambios`, y las que correspondan). Las que solo arman datos, como `pruebas.id` o `pruebas.sesion`, no cuentan. Dejá la lista de funciones en una constante comentada al principio del script.

**Controles.** Si alguno falla, el script termina con código 1 y dice cuál:
- todo código PA de una etiqueta existe en la matriz;
- toda fila de la matriz tiene al menos un escenario;
- todo escenario con código PA tiene número;
- ningún número se repite dentro de un archivo.
**Salida:** escribe `docs/matriz-pa-conteo.md`, marcado como generado ("No editar a mano: lo genera `npm run pa:contar`"), con la fecha y el commit (`git rev-parse --short HEAD`, si está disponible). Lleva tres tablas:
1. **Por archivo:** archivo, escenarios, de acceso indebido y válidos, más una fila de total.
2. **Por fila de la matriz:** ID, escenario (el texto de `docs/matriz-pa.md`), los escenarios que lo verifican agrupados por archivo con sus números (`0001 a 0004: 1.1, 1.2, 2.3; 0005: 1.4, 1.10`) y la cantidad, más una fila de total.
3. **Origen:** filas de la lista de la propuesta (PA-01 a PA-11, con PA-03a a PA-03e y PA-04) y filas agregadas por el equipo (PA-12 a PA-15), con su cantidad.
Corré el script. Los totales tienen que coincidir con la corrida del punto 1 (369 y 159) y con el resumen que imprime cada archivo. Si no coinciden, no ajustes el script hasta que dé: buscá la diferencia y decila en el resumen.

## 3. Inyección de fallas

Creá la carpeta `supabase/tests/fallas/`, que **no** se corre con la suite normal, con tres archivos. Cada uno reemplaza una regla por una versión rota, con la misma firma y los mismos permisos (`security definer`, `search_path`, `grant`) que la versión vigente después de la `0010`:

| Archivo | Regla | Versión rota |
| --- | --- | --- |
| `f1_vinculo_activo.sql` | `es_profesional_vinculado` | Devuelve siempre verdadero |
| `f2_historial_compartido.sql` | `profesional_puede_ver_registro` | Devuelve siempre verdadero |
| `f3_grado_habilitado.sql` | El control del grado habilitado dentro de `guardar_partida` | La misma función, con ese control quitado y todo lo demás igual |

Antes de escribir cada versión rota, buscá su definición vigente: la última migración que la redefine.

**Procedimiento para cada falla, por separado,** en una base descartable nueva:
1. `00_simular_supabase.sql` y las migraciones `0001` a `0010`.
2. El archivo de la falla.
3. Los siete archivos de escenarios.
4. Anotá cada escenario que dio `FALLA`: archivo, número y código PA.
Si un archivo de escenarios corta en el primer `FALLA` en lugar de seguir hasta el resumen, buscá cómo registrar todos sin modificar los archivos de escenarios. Si no se puede, anotá lo que se pueda y decilo.

Al final, en una base nueva y sin ninguna falla, volvé a correr todo y confirmá que vuelven a dar 369 PASA.

**Qué se espera:** cada falla hace fallar al menos un escenario de su fila de la matriz. Para `f1`, filas como PA-05, PA-06, PA-07 o PA-11; para `f2`, PA-08; para `f3`, PA-10. **Si alguna falla no la detecta ningún escenario, encontraste un hueco. No agregues escenarios: frená y decilo en el resumen**, con lo que propondrías agregar.

**Resultado:** `docs/inyeccion-fallas.md`, con:
- la fecha, el commit y el procedimiento, en pocas líneas;
- una tabla: regla rota, cómo se rompió, escenarios que fallaron (archivo y número), filas de la matriz a las que pertenecen y cantidad;
- los escenarios que fallaron sin ser de esa fila, si los hay, aparte;
- la corrida limpia final;
- una línea de conclusión.
## 4. Documentación

- **`supabase/tests/README.md`:** el formato de numeración vale para todos los archivos; cómo correr `npm run pa:contar`; qué es la carpeta `fallas/` y cómo se usa (nunca contra Supabase, nunca con la suite normal).
- **`docs/matriz-pa.md`:** una línea arriba que diga que el conteo por fila está en `docs/matriz-pa-conteo.md`, generado por el script, y que la inyección de fallas está en `docs/inyeccion-fallas.md`. Si menciona cantidades a mano, sacalas o remití al conteo.
- **`docs/revisiones-especialistas.md`:**
  - En la tabla "Conformidad de la evaluación (objetivo 1)", completá las 14 filas: Última revisión `28/11/2026 (por mensaje); firmada el 30/11/2026`, Conforme `Sí`. Debajo, una línea: "Constancia firmada por la Lic. Mónica Chávez (matrícula 020) el 30/11/2026: `docs/evidencias/conformidad-evaluacion-firmada.pdf`. No alcanza a los valores de corte ni a los juegos."
  - Columna Asistentes de la tabla de reuniones: el promotor estuvo en las reuniones con las especialistas. Agregá "B. Stampone" el 14/08, el 27/08, el 04/09, el 14/10 y el 19/11. El 14/10 queda así: "Equipo, Lic. Chávez, Lic. Spillmann (se retiró antes), B. Stampone".
  - Debajo de la tabla, una línea: "El promotor asiste a las reuniones con las especialistas, pero no pidió correcciones; las correcciones las pidió la Lic. Chávez."
  - En "Conformidad de los juegos (objetivo 3)", donde dice "banco en revisión", poné "banco filtrado por el equipo; muestra revisada en el mockup". El banco de 803 ítems no se revisa ítem por ítem con las especialistas.
- **`docs/estado-proyecto.md`:** en la fila de S18 del plan, sumá: numeración de los escenarios, `npm run pa:contar` e inyección de fallas, con la fecha. Sin tocar otras filas.
- **`docs/prompts/s18-pa-conteo-fallas.md`:** guardá este prompt tal cual.
El archivo `docs/evidencias/conformidad-evaluacion-firmada.pdf` lo agrega el desarrollador a mano. Si no está, no lo crees; mencionalo en el resumen.

## Verificación

- La cadena completa en el Postgres local, antes y después de numerar: 369 PASA.
- `npm run pa:contar`: termina con código 0 y totales 369 y 159.
- Las tres corridas con falla y la corrida limpia final.
- `npm run build`, `npx tsc --noEmit` y `npm test`.
## Al terminar, resumí

1. Por archivo, cuántos escenarios numeraste y confirmación de que los resultados no cambiaron.
2. La salida de `npm run pa:contar`: los totales y la tabla de origen (lista de la propuesta y agregados).
3. Para cada falla, los escenarios que la detectaron, con su código, y si hubo algún hueco.
4. Las funciones de `pruebas` que contaste como escenario y por qué.
5. Los archivos modificados y creados.
6. Cualquier decisión que tomaste fuera de lo pedido.
