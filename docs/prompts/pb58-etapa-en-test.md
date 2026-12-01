# PB-58 — La evaluación guarda la etapa escolar del niño (migración 0011)

**Rama:** `pb58-etapa-en-test`, creada desde `main` actualizada · **Migración:** `0011` · **Dueña:** Camila

## Contexto

Leé primero `CLAUDE.md`, `docs/estado-proyecto.md` y `docs/valores-de-corte.md`.

Hoy la tabla `test` no guarda la etapa escolar del niño al tomar la evaluación. Por eso los bloques cuyo corte depende del grado (correspondencia sonido-letra y denominación rápida del primario) usan la etapa escolar **actual** del niño (`gradoParaFranja` en `lib/test/franjas.ts`). Si una evaluación se tomó en 1.º y se mira cuando el niño ya está en 2.º, queda con la franja del grado equivocado. El director lo señaló como un error de resultado (devolución del 27/11), y el equipo decidió corregirlo antes del cierre del 04/12.

No hagas commits, no cambies de rama, no hagas push y no apliques la migración en Supabase: probala solo en el Postgres local (`supabase/tests/README.md`). Este PR trae una migración, así que lo revisa Donato antes de integrarlo y de aplicarla (Definición de Hecho, punto 6).

## 1. Migración `supabase/migrations/0011_etapa_en_test.sql`

Idempotente, como las anteriores, sin modificar ninguna migración aplicada:

- **Columna nueva** `test.etapa_escolar text null`, con el mismo `check` de valores que `ninos.etapa_escolar` (`sala_4`, `sala_5`, `primero`, `segundo`, `tercero`).
- **La fija la base, nunca el cliente.** Un trigger `before insert` en `test` toma la etapa escolar de la fila de `ninos` del niño en ese momento y la escribe en `etapa_escolar`, ignorando cualquier valor que venga en el insert. Así funciona con `guardar_test` sin cambiar su firma ni la interfaz.
- **No se puede cambiar después:** ni el niño ni el profesional pueden modificar `etapa_escolar` de una evaluación ya guardada. Revisá que las políticas y los permisos vigentes ya lo impidan (hoy nadie actualiza `test` desde el cliente). Si hace falta, agregá lo mínimo.
- **Evaluaciones anteriores:** quedan con `etapa_escolar` en `null`. No se rellenan con la etapa actual, porque eso es justamente lo que estaría mal.
- Sumá un comentario en la columna explicando qué guarda y por qué.
## 2. Usar la etapa de la evaluación

- En `lib/test/franjas.ts`, el grado para la franja sale de la etapa escolar **de la evaluación**. Si es `null` (una evaluación anterior a la 0011), se usa la etapa escolar actual del niño, como hasta ahora. Elegí la forma más clara: por ejemplo, un helper que reciba las dos etapas. Actualizá el comentario de `gradoParaFranja`.
- Cambiá todos los lugares que hoy calculan la franja con la etapa actual. Buscá con `grep -rn "gradoParaFranja" lib app components`: al menos `components/test/resultados-evaluacion.tsx`, `lib/seguimiento/evaluaciones.ts`, `lib/informes/modelo.ts` y la recomendación (`disponibilidadRecomendacion`). Asegurate de que las consultas que traen las evaluaciones (`lib/ninos/detalle.ts`, `lib/informes/datos.ts`, `lib/informes/foto*.ts` y las que haya) incluyan `etapa_escolar`.
- **La recomendación** sigue usando la última evaluación, con el grado de esa evaluación.
- `lib/types/database.ts`: sumá la columna.
## 3. Pruebas

**Vitest**, en los módulos medidos, manteniendo los umbrales de `docs/cobertura.md`:
- una evaluación de 1.º mirada cuando el niño está en 2.º usa los cortes de 1.º;
- una evaluación con `etapa_escolar` en `null` usa la etapa actual;
- inicial no usa grado;
- la recomendación usa el grado de la última evaluación.
**SQL**, en `supabase/tests/0011_etapa_en_test.sql`, con el formato y la numeración de los demás archivos:
- `guardar_test` guarda la etapa del niño en ese momento, aunque el cliente mande otra;
- si después cambia la etapa del niño, la evaluación guardada conserva la suya;
- intentos de modificar `etapa_escolar` de una evaluación guardada, con su código: desde la cuenta del niño, `PA-09`; desde un profesional, `PA-15`;
- un escenario válido que compruebe que las evaluaciones anteriores quedan en `null`.
Corré la cadena completa (`00_simular_supabase.sql`, migraciones `0001` a `0011`, con la `0011` aplicada dos veces para probar la idempotencia, y los ocho archivos de escenarios): todos PASA. Si en `main` ya existe `npm run pa:contar`, correlo también: tiene que terminar con código 0, con los escenarios nuevos sumados.

## 4. Documentación

- **`docs/valores-de-corte.md`:** la línea "El grado sale de la etapa escolar actual del niño, porque la tabla `test` no la guarda…" pasa a decir que sale de la etapa guardada con la evaluación desde la 0011, y de la etapa actual en las evaluaciones anteriores.
- **`docs/estado-proyecto.md`:** la 0011 en la tabla de migraciones y en el plan, con el estado "En revisión, sin aplicar". Sacá de "Pendientes y riesgos" la limitación de la etapa escolar, o marcala como resuelta con la 0011.
- **`supabase/tests/README.md`:** la fila del archivo `0011`.
- **`docs/prompts/pb58-etapa-en-test.md`:** guardá este prompt tal cual.
## Verificación

- `npm run build`, `npx tsc --noEmit`, `npm test` y `npm run coverage`, con los umbrales.
- La cadena SQL completa en el Postgres local.
- Pasos para probar a mano: tomar una evaluación de primario a un niño de 1.º, cambiarle la etapa a 2.º y ver que la franja de correspondencia sonido-letra de esa evaluación no cambie, en el detalle del niño, en el seguimiento y en el informe PDF.
## Al terminar, resumí

1. Cómo quedó la migración: columna, trigger, permisos.
2. Los lugares del código que cambiaste.
3. El resultado del build, los tipos, las pruebas y la cobertura, y la cadena SQL con la cantidad de escenarios de la `0011` (cuántos de acceso indebido).
4. Los pasos para aplicar la migración en Supabase después de la revisión de Donato. No la apliques vos.
5. Los archivos modificados y creados, y cualquier decisión fuera de lo pedido.
