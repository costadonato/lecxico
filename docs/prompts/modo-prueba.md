# Modo prueba para el profesional y tarjeta "Mi perfil"

## Contexto

Leé primero `CLAUDE.md` y `docs/estado-proyecto.md`.

Este es el último cambio del desarrollo. El profesional tiene que poder probar las evaluaciones y los entrenamientos sin tener un niño vinculado. Elige una etapa escolar y juega o toma la evaluación entera, como lo haría con un niño. **Nada de lo que haga en este modo se guarda en ningún lado**: ni partidas, ni evaluaciones, ni la preferencia "A a", ni nada en localStorage que dependa del niño.

No hay migraciones ni cambios en la base. No hagas commits ni cambies de rama; el desarrollador hace todo lo de Git.

## 1. Botón "Probar…" en `/entrenar` y en `/test`

- **Botón gris** (variante `secondary`, o la que dé gris con el estilo actual):
  - en `/entrenar` dice **"Probar entrenamientos"**;
  - en `/test` dice **"Probar evaluaciones"**.
  - Llevan un ícono de lucide, por ejemplo `FlaskConical` o `Play`.
- **Dónde va:**
  - en escritorio, en la fila del buscador, alineado a la derecha, justo arriba de la columna "Acción" de la tabla;
  - en el teléfono, debajo del buscador, a todo el ancho.
- **Siempre visible,** aunque el profesional no tenga niños. Si no tiene niños, el estado vacío de la tabla sigue como está.
- **Al tocarlo se abre un diálogo:**
  - Título: "Probar entrenamientos" o "Probar evaluaciones".
  - Texto: "Elegí la etapa escolar. Es solo para probar: no se guarda nada."
  - Un grupo de radios (`RadioGroup`) con las 5 etapas de `ETAPAS_ESCOLARES` y la edad al lado: "Sala de 4 · 4 años", "Sala de 5 · 5 años", "1er grado · 6 años", "2do grado · 7 años", "3er grado · 8 años". Agrupalas visualmente en "Nivel inicial" (salas) y "Nivel primario" (grados).
  - Botones: "Cancelar" y "Empezar". "Empezar" queda deshabilitado hasta elegir una etapa.
  - Al cerrarlo, el foco vuelve al botón: usá el patrón de `components/use-devolver-foco.ts` de la corrección de accesibilidad.
- **Al empezar:**
  - entrenamientos → `/entrenar/prueba?etapa=<etapa>`;
  - evaluaciones → `rutaDelTest(nivel)` con `?prueba=<etapa>` en lugar de `?nino=` (por ejemplo `/test/primaria?prueba=segundo`).

## 2. Lógica compartida: `lib/prueba.ts` (con pruebas)

- `NINO_PRUEBA = { nombre: "Niño", apellido: "de prueba" }`: el nombre que se muestra en las bandas.
- `leerEtapaPrueba(valor: string | null): EtapaEscolar | null`: valida contra `ETAPAS_ESCOLARES`; cualquier otro valor da `null`.
- `rutaPruebaEntrenamiento(etapa, juego?, grado?)` y `rutaPruebaTest(etapa)`.
- `etiquetaEtapa(etapa)`, con la edad, para el diálogo y las bandas.
- Sumalo a `vitest.config.mts` y a `docs/cobertura.md`, con pruebas que cubran las etapas válidas, los valores inválidos y las rutas.

## 3. Entrenamientos de prueba

**Rutas nuevas:**
- `/entrenar/prueba?etapa=X`: el catálogo.
- `/entrenar/prueba/[juego]?etapa=X&grado=N`: el juego.

Las dos son solo para el rol profesional (`usePerfilPagina("profesional")`). Una etapa inválida vuelve a `/entrenar`. Un juego o grado inválido para el nivel (`jugadaValida`, con `modo: "profesional"`) vuelve al catálogo de prueba.

**Catálogo:**
- Reusá `VistaConsulta`, o la parte de ella que arma la grilla de juegos por bloque, sin el switch de recomendación: sin niño no hay evaluación de la cual recomendar.
- Muestra todos los juegos del nivel de la etapa, incluido Nombrá rápido, con los **3 grados habilitados**.
- No llama a `gradosHabilitados` ni a `cargarRecomendacion`.
- Título de la página: "Probar entrenamientos".
- "Volver" lleva a `/entrenar`.

**Juego:**
- `MarcoJuego` con `modo: "profesional"`, origen `consulta` (solo para los textos), `habilitado: 3`, `nino: { id: "prueba", ...NINO_PRUEBA }` y `volverA` al catálogo de prueba.
- Agregale a `PropsMarcoJuego` una prop `prueba?: boolean`. Con `prueba`:
  - **no se llama a `guardarPartida`.** El final se arma con el resultado calculado en el cliente, igual que se muestra hoy (aciertos, porcentaje, tiempo y errores en Nombrá rápido y ¡Rápido, tocalo!), pero sin desbloqueo ni avisos de grado nuevo;
  - el switch "A a" funciona, pero **no guarda**. `ProveedorLetra` necesita la misma opción (`prueba` o `sinGuardar`) para no llamar a `cambiarLetraEntrenamiento`;
  - la banda de arriba (`TestBandaNino`) dice "Entrenamiento de prueba · <etapa>" y lleva un chip gris **"Modo prueba · no se guarda"**.
- Revisá con `grep` todo el camino del juego (`marco-juego.tsx`, `proveedor-letra.tsx`, `components/entrenamiento/juegos/*`, hooks y `lib/entrenamiento/*`), buscando cualquier escritura: `rpc(`, `insert(`, `update(`, `upsert(`, `localStorage.setItem` ligado al niño. Si encontrás alguna además de las de arriba, cortala también en modo prueba y avisame cuál era.

## 4. Evaluaciones de prueba

`app/test/inicial/page.tsx` y `app/test/primaria/page.tsx`, con `?prueba=<etapa>`:

- **`useAccesoTest`** suma un estado: con `prueba` válido, rol profesional y la etapa del nivel de esa página, devuelve `{ estado: "permitido", prueba: true, ninoId: null, nino: NINO_PRUEBA, etapaEscolar }`.
  - Si la etapa no corresponde al nivel de la página, se deniega con el mismo mensaje que hoy ("Por su etapa escolar, … le corresponde la evaluación de nivel …").
  - Sin `nino` ni `prueba`, sigue todo como está.
- **En modo prueba no se llama a `guardarTest`.** La pantalla final muestra los resultados igual (desglose, franjas según la etapa elegida, recomendación de juegos), con un aviso informativo arriba: "Esta evaluación fue de prueba: no se guardó."
  - Sin botones que lleven al detalle de un niño.
  - "Volver" o "Terminar" lleva a `/test`.
- **Durante toda la evaluación,** la banda de arriba muestra "Evaluación de prueba · <etapa>" con el chip **"Modo prueba · no se guarda"**.
- Al salir a mitad de la evaluación, si hoy se pide confirmación, se mantiene; el texto no debe hablar de perder datos guardados.
- Revisá el mismo `grep` de escrituras en `app/test/*`, `components/test/*` y `lib/test/*`.

## 5. Tarjeta "Mi perfil" en el inicio del profesional

- En `app/dashboard/page.tsx`, sumá `TARJETAS.perfil` al final de `TARJETAS_POR_ROL.profesional`. Ya existe: "Mi Perfil", "Tus datos y tu cuenta", tono menta, `/perfil`. Usá "Mi perfil" con p minúscula en los dos roles, para que coincida con el resto de los títulos.
- **Diseño:** en `InicioProfesional`, la quinta tarjeta ocupa las dos columnas en escritorio (`md:col-span-2`), con el mismo alto y estilo de vidrio que las otras.
- `/perfil` ya muestra los datos del profesional: nombre, apellido, correo y nombre de usuario. No hace falta cambiarlo.

## Qué no cambiar

- Los flujos con niño real, la base, las políticas y las migraciones.
- El estilo general, el anillo de foco (`foco-visible`) y el resto de las correcciones de accesibilidad del 30/11.

## Accesibilidad

Lo nuevo tiene que cumplir lo mismo que la auditoría del 30/11:
- título propio en cada ruta nueva, con un `layout.tsx` y `metadata`: "Probar entrenamientos", "Probar: <juego>" (con `generateMetadata`, como en los otros juegos) y las evaluaciones de prueba con el título de la evaluación;
- el anillo de foco;
- el diálogo devuelve el foco;
- el grupo de radios tiene un nombre accesible;
- sin scroll horizontal a 320 px;
- botones de 44 px o más.

## Pruebas y verificación

- `npm run build`, `npx tsc --noEmit` y `npm run coverage`.
- Comprobá a mano con `npm run dev`:
  - una cuenta de profesional **sin niños**: los dos botones aparecen y llevan a probar;
  - un juego de cada nivel en modo prueba, completo hasta la pantalla final;
  - una evaluación de cada nivel en modo prueba, completa;
  - que en Supabase **no aparezca ninguna fila nueva** en `entrenamiento_partida`, `test` ni `test_bloque_resultado` después de jugar y evaluar en modo prueba. Pedile al desarrollador que lo mire en el Table Editor; vos no te conectes a la base;
  - que los flujos con niño real sigan guardando como antes;
  - la tarjeta "Mi perfil" en 375 px y en escritorio.
- **`docs/estado-proyecto.md`:**
  - una fila nueva en el plan de slices, "Modo prueba y Mi perfil", dueño Donato, 01/12, sin migración;
  - una línea en "Cuidados conocidos": el modo prueba no escribe nada, y cualquier escritura nueva en los juegos o en la evaluación tiene que respetar `prueba`.
- **`docs/cobertura.md`:** sumá `lib/prueba.ts` y actualizá "Resultado de hoy" con la fecha y el resultado nuevos.
- **Reporte final:**
  - qué archivos cambiaste;
  - dónde cortaste cada escritura en modo prueba;
  - el resultado de build, tsc y cobertura.
