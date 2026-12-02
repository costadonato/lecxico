# Correcciones a los juegos pedidas el 26/11 (PB-34 y PB-35)

**Rama:** `correcciones-juegos-26-11`, creada desde `main` actualizada (e2b0f2d o posterior) · **Migración:** ninguna · **Dueño:** Donato

## Contexto

Leé primero `CLAUDE.md`, `docs/estado-proyecto.md` (sección del entrenamiento) y `docs/revisiones-especialistas.md`. En este último, mirá la "Reunión del 19/11/2026" y la "Reunión del 26/11/2026: correcciones a los juegos del entrenamiento".

El 26/11 la Lic. Chávez pidió cinco correcciones a los juegos. Solo está aplicada la 4 (el cambio de letra). Este prompt aplica la 1, la 2, la 3 y la 5 antes de la revisión de los juegos con las especialistas del 03/12.

**Reglas:**
- No hagas commits, no cambies de rama, no hagas push y no apliques nada en Supabase.
- No crees migraciones. Si alguna corrección necesita un cambio en la base (por ejemplo, porque `guardar_partida` rechaza el detalle nuevo), frená y avisá antes de seguir.
- La lógica nueva va en `lib/` como funciones puras, con sus pruebas de Vitest, como el resto del entrenamiento. Los componentes solo la usan.
- Mantené los umbrales de cobertura: 80 % de líneas y 90 % de ramas en los módulos medidos. Si agregás un módulo de lógica, sumalo a `vitest.config.mts` y a `docs/cobertura.md`.
- No cambies la regla de desbloqueo del 80 % ni el cálculo de las partidas de los juegos que no se nombran acá.

## 1. Segunda oportunidad en los juegos de selección (corrección 1)

Hoy los juegos de una sola respuesta ya tienen el reintento de `lib/entrenamiento/rondas.ts`, validado el 19/11. Los de selección se corrigen de una sola vez (`resolver`) y están en `JUEGOS_SIN_REINTENTO` (`presentacion.ts`): Caza errores, Memopalabras, Ojo de lince y Lluvia.

Sumales una segunda oportunidad a **Caza errores, Memopalabras y Ojo de lince**, con esta regla:

- **Primer "Finalizar" o "Listo" con la selección perfecta** (todo encontrado y nada de más): la ronda es correcta, igual que hoy.
- **Primer "Finalizar" o "Listo" con la selección no perfecta:**
  - No se muestra la corrección. Se avisa, sin decir cuáles: "Revisá: te falta encontrar alguno o marcaste alguno de más". Si no se puede saber cuál de los dos pasa sin revelar la respuesta, usá ese texto genérico.
  - Las marcas quedan como estaban y el niño puede cambiarlas.
  - El segundo "Finalizar" o "Listo" es el definitivo y muestra la corrección como hoy.
- **Puntaje:**
  - La ronda que necesitó la segunda oportunidad cuenta como error aunque la segunda selección sea perfecta. Es la misma regla de `rondas.ts`: "un reintento acertado cuenta como error".
  - El puntaje de selección de la ronda (`puntajeSeleccion`) es el del **primer intento**. Así, la segunda oportunidad no infla el desbloqueo.
  - El detalle guarda las dos selecciones y `intentos: 1 | 2`.
- **En Ojo de lince, grado 3,** la segunda oportunidad usa el tiempo que queda (ver el punto 4). Si el tiempo se terminó en el primer intento, la ronda se resuelve directamente, sin segunda oportunidad.

Quedan **sin** segunda oportunidad, y tienen que quedar documentados con el motivo:
- **Lluvia:** es en tiempo real; los elementos ya cayeron.
- **¡Rápido, tocalo!:** mide velocidad; el primer toque decide.
- **Nombrá rápido:** es solo de consulta y lo corrige el profesional.
- **Palabras de otro planeta en consulta:** el profesional marca Bien o Mal.

Actualizá `JUEGOS_SIN_REINTENTO` y el texto de la pantalla final ("Un reintento acertado cuenta como error"), que ahora también aparece en estos tres juegos.

## 2. Detective de sonidos con dos palabras, primeros lectores, grados 2 y 3 (corrección 2)

Solo en **primeros lectores (primario), grados 2 y 3**. El nivel inicial y el grado 1 de primario no cambian.

- **Ronda:** "Escuchar" dice **dos palabras** seguidas, con `decirSecuencia` y la pausa de primario. Hay **cuatro dibujos**: las dos palabras y un distractor de cada una, en orden al azar fijo para la partida. Se mantienen 3 reproducciones por ronda.
- **Respuesta:** el niño toca dos dibujos, en cualquier orden. Al tocar el segundo, se corrige. Antes de tocar el segundo puede destocar el primero.
- **Corrección:** es correcta si eligió las dos palabras. Usa el reintento de `rondas.ts`, igual que hoy: si falla, se avisa sin mostrar la respuesta y se borran las dos elecciones.
- **Contenido:** sin ítems nuevos. Armá los pares con el banco que ya existe para ese grado, sin repetir una palabra en la misma partida, con una función pura en `lib/` y con pruebas.
  - La partida tiene la mitad de rondas que ítems usa hoy, redondeando para arriba.
  - Si en algún grado no alcanzan las palabras, avisá cuántas rondas quedan.
  - El id de la ronda combina los dos ítems (por ejemplo, `DET-2-03+DET-2-11`).
- **Textos:** actualizá la descripción de los grados 2 y 3 de primario en `lib/entrenamiento/juegos.ts` y la consigna si hace falta ("Escuchá las dos palabras y tocá los dos dibujos").

## 3. Leé y descubrí: cronómetro visible (corrección 3)

- **Texto separado de las preguntas:** ya se cumple. La historia se lee en su pantalla ("Ya la leí") y después vienen las preguntas, sin poder volver. Confirmalo y no lo cambies.
- **Cronómetro:** sumá un cronómetro visible (m:ss) del tiempo de respuesta de **cada pregunta**. Empieza en 0:00 al mostrarse la pregunta y se reinicia en la siguiente.
  - **No se guarda:** no va al detalle de la partida ni cambia el puntaje. El `lecturaMs` que ya existe queda igual.
- **Accesibilidad:**
  - el cronómetro no se anuncia en el lector de pantalla;
  - no tiene animación, ni siquiera con "reducir movimiento" desactivado;
  - tiene un botón "Ocultar cronómetro" / "Mostrar cronómetro". Así se cumple el criterio 2.2.2 de WCAG para contenido que se actualiza solo;
  - el contraste y el tamaño son los del resto de la pantalla.

## 4. Ojo de lince, grado 3: límite de tiempo (corrección 5)

En el **grado 3** de Ojo de lince, en **los dos niveles**:

- **Límite:** 60 segundos por defecto. Una cuenta regresiva visible (m:ss) arranca cuando se muestra la cuadrícula.
- **Lo modifica el profesional:** en **consulta**, en la pantalla de la consigna, con un selector de 30, 45, 60, 90 o 120 segundos (60 elegido por defecto). En práctica en casa y en tareas, el límite es siempre de 60 segundos. Cambiarlo en las tareas obligaría a guardar el dato en la tarea y tocar la base: queda fuera de este prompt, como trabajo futuro.
- **Al terminarse el tiempo:** se finaliza solo con lo marcado hasta ese momento y se avisa "Se terminó el tiempo". Ver también el punto 1.
- **Detalle de la partida:** guarda `limiteSegundos`, `agotado` (sí o no) y el tiempo usado.
- **Accesibilidad:** la cuenta regresiva no se anuncia segundo a segundo. Avisá una sola vez cuando quedan 10 segundos y cuando se termina.
- **Grados 1 y 2:** sin cambios.

## 5. Probar

- `npx tsc --noEmit`, `npm test`, `npm run coverage` y `npm run build`.
- En la app (`npm run dev`), con el modo prueba del profesional y con un niño de prueba:
  - Caza errores, Memopalabras y Ojo de lince con una primera selección incorrecta y una segunda perfecta. La ronda tiene que contar como error.
  - Detective de primario en los grados 2 y 3.
  - Leé y descubrí con el cronómetro, ocultándolo y mostrándolo.
  - Ojo de lince en el grado 3: en consulta con 30 segundos, dejándolo agotar; y en práctica con 60.
- En 375 px, nada cortado ni desplazamiento horizontal.

## 6. Documentación

- **`docs/revisiones-especialistas.md`:** en la tabla de la reunión del 26/11, pasá las correcciones 1, 2, 3 y 5 a "Aplicada el 02/12/2026", con los archivos principales, como en la 4. Debajo de la tabla, agregá una nota: "La corrección 1 se aplicó a Caza errores, Memopalabras y Ojo de lince; Lluvia, ¡Rápido, tocalo!, Nombrá rápido y Palabras de otro planeta en consulta quedan sin segunda oportunidad (motivo en docs/estado-proyecto.md). El límite de Ojo de lince se modifica en consulta; en tareas queda en 60 segundos. Se revisan con las especialistas el 03/12." Cambiá "Estado al 27/11/2026" por "Estado al 02/12/2026".
- **`docs/estado-proyecto.md`:**
  - en la sección del entrenamiento, actualizá la regla de las rondas, las "Reglas comunes" de los juegos de selección, Detective, Leé y descubrí y Ojo de lince;
  - agregá una entrada nueva del 02/12/2026 **al principio** de "Última actualización". No modifiques las entradas viejas: son un historial.
- **`docs/cobertura.md`:** el resultado nuevo de `npm run coverage` (líneas, ramas, archivos y pruebas). El resultado anterior (01/12, 876 pruebas en 47 archivos, líneas 99,93 % y ramas 98,04 %) pasa a "Resultados anteriores".
- **`docs/auditoria-accesibilidad.md`:** una nota corta, fechada el 02/12, sobre los dos elementos nuevos:
  - el cronómetro de Leé y descubrí (criterio 2.2.2, se puede ocultar);
  - el límite de Ojo de lince (criterio 2.2.1). El límite es parte de la actividad: lo pidió la especialista para trabajar la velocidad, y el profesional lo puede ajustar en consulta.
- **`docs/prompts/correcciones-juegos-26-11.md`:** guardá este prompt tal cual.

## Al terminar, resumí

1. Qué cambió en cada juego y en qué archivos.
2. Cualquier decisión que tomaste y que no estaba en el pedido.
3. Cuántas rondas quedan en Detective de primario, grados 2 y 3.
4. Los resultados de `tsc`, de las pruebas (cuántas y en cuántos archivos), de la cobertura (líneas, ramas, sentencias y funciones) y del build.
5. Si algo del detalle nuevo choca con `guardar_partida` o con alguna prueba SQL.
6. La lista de archivos modificados y creados.
