# S15a — Tareas para el hogar (tareas comunes)

**Rama:** `s15-tareas` (dueña Camila) · **Migración:** `0009_s15_tareas.sql` · **Ítem:** PB-36 (S15) · Sprint 6

## Contexto

S15 entrega las tareas que el profesional arma para que el niño haga en casa con su tutor. Se divide en dos prompts sobre la misma rama (`s15-tareas`, dueña Camila):

- S15a (este prompt): armar, asignar, listar y hacer tareas comunes; la recomendación de S11 enlaza a los juegos.
- S15b (después): las misiones de Lex y Lumo. En este prompt no hagas nada de misiones: las tareas se crean siempre con `es_mision = false`, pero no rompas lo que la base ya tiene para ellas (`es_mision`, `entrenamiento_partida.mision`, la regla de 3 juegos distintos en `crear_tarea` y que las partidas de misión no desbloquean).

La base ya tiene casi todo desde la 0008 (aplicada): `entrenamiento_tarea`, `entrenamiento_tarea_item`, `crear_tarea`, `cancelar_tarea` y `guardar_partida`, que registra las partidas con origen `tarea` y el profesional que la asignó como autor, y marca la tarea `hecha` cuando todos sus juegos tienen partida. El área del niño ya muestra "Tareas de tu profesional" y ya juega una tarea con `/entrenamiento/jugar/[juego]?grado=N&tarea=<id>`. Nada de eso se llama todavía desde el lado del profesional (`crear_tarea` no tiene ningún uso en el código).

Lo que falta en la base, y que este slice agrega con una migración nueva: fecha de inicio, fecha límite, letra de la tarea y si acepta entregas fuera de término.

Ítem: PB-36 (S15) · Sprint 6.

Antes de empezar, leé:

- `CLAUDE.md` y `docs/estado-proyecto.md`;
- `supabase/migrations/0008_s12_entrenamiento.sql` y `supabase/tests/0008_entrenamiento.sql`, `supabase/tests/README.md` y `docs/matriz-pa.md`;
- `lib/entrenamiento/partidas.ts` (`tareasPendientes`, `tareaIncluye`), `presentacion.ts` (`juegosPorBloque`, `juegosPorFranja`, `jugadaValida`, `rutaJugar`) y `juegos.ts`;
- `app/entrenamiento/page.tsx` y `app/entrenamiento/jugar/[juego]/page.tsx`;
- `components/entrenamiento/marco-juego.tsx`, `proveedor-letra.tsx`, `switch-letra.tsx`, `catalogo-juegos.tsx`, `tarjeta-juego.tsx`, `switch-recomendacion.tsx`, `juegos-por-franja.tsx`, `tabla-ninos-entrenar.tsx` y `vista-consulta.tsx`;
- `app/dashboard/page.tsx`, `components/inicio/inicio-profesional.tsx` e `inicio-nino.tsx`;
- `app/ninos/[id]/page.tsx`, `components/ninos/franjas-recomendacion.tsx` y `lib/ninos/detalle.ts`;
- `lib/fechas.ts` y `lib/seguimiento/entrenamiento.ts` (cómo se resolvió la hora de Argentina);
- `lib/auth/rutas.ts` (`rutaSegura`).

## 1. Migración `0009_s15_tareas.sql`

Renumeración: S15 toma la 0009 y S17 pasa a la 0010 (S15 va antes que S17 y las migraciones se aplican en orden). Actualizá la tabla de slices y la de migraciones de `docs/estado-proyecto.md`.

Comentada, idempotente, en `begin; … commit;`, con el encabezado como el de la 0008 (qué hace, reglas, orden). Va después de la 0008. No la ejecutes contra Supabase: probala en el Postgres local (o PGlite) con sus escenarios.

### 1.1 Fecha de "hoy"

Función `hoy_ar()` (`stable`, `set search_path = public`): la fecha de hoy en Argentina, `(now() at time zone 'America/Argentina/Buenos_Aires')::date`. Todas las reglas de fechas de este slice usan esa función, nunca `current_date`.

### 1.2 Columnas nuevas en `entrenamiento_tarea`

- `fecha_desde date`: desde qué día el niño la ve y la puede hacer.
- `fecha_limite date`: último día para hacerla (inclusive).
- `letra text` (`'mayuscula' | 'minuscula'`): letra de todos los juegos de la tarea.
- `acepta_tardias boolean`: si el niño la puede seguir haciendo después de `fecha_limite`.

Agregalas nullable, completá las filas que existan (`fecha_desde` = día de `created_at` en hora de Argentina, `fecha_limite` = `fecha_desde + 7`, `letra = 'mayuscula'`, `acepta_tardias = false`) y después pasalas a `not null`. Constraint: `fecha_limite >= fecha_desde`. Índice para el listado del profesional: `(profesional_id, fecha_limite)`.

### 1.3 `crear_tarea`

Borrá la firma de la 0008 (`drop function if exists public.crear_tarea(uuid, jsonb, text, boolean)`: no tiene usos) y creá:

`crear_tarea(p_nino uuid, p_items jsonb, p_desde date, p_limite date, p_letra text, p_acepta_tardias boolean, p_nombre text default null, p_es_mision boolean default false) returns uuid`

Conserva todas las validaciones de la 0008 (vínculo activo, 1 a 10 juegos, juego del nivel del niño y no de solo consulta, grado 1 a 3, misión de 3 juegos distintos) y suma:

- `p_desde` no nulo y `>= hoy_ar()`.
- `p_limite` no nulo, `>= hoy_ar() + 1` (por lo menos mañana) y `>= p_desde`.
- `p_limite <= p_desde + 90` (evita errores de tipeo; mensaje claro).
- `p_letra` en `('mayuscula', 'minuscula')`.
- `p_acepta_tardias` no nulo.
- El mismo juego no se repite en una tarea (en la interfaz se elige un grado por juego): rechazá códigos repetidos en `p_items`.

Mensajes en español, sin revelar si el niño existe. `revoke` de `public` y `anon`, `grant` a `authenticated`.

### 1.4 `guardar_partida`

`create or replace` con la misma firma, partiendo exactamente del cuerpo de la 0008. Solo cambia la rama `p_origen = 'tarea'`, después de encontrar la tarea:

- si `hoy_ar() < fecha_desde`: "Esta tarea todavía no empezó.";
- si `hoy_ar() > fecha_limite` y no `acepta_tardias`: "Esta tarea ya venció.".

Todo lo demás (autor, desbloqueo, marca de `hecha`, `ultimo_entrenamiento`) queda igual.

### 1.5 `cancelar_tarea`

`create or replace`, misma firma. Además de lo que ya pide (autor, `pendiente`, vínculo activo), rechaza una tarea vencida y cerrada (`hoy_ar() > fecha_limite` y no `acepta_tardias`): queda en el historial como "Vencida". Sigue borrando la tarea; las partidas jugadas quedan (su `tarea_id` pasa a null, como hoy).

### 1.6 Lo que ve el niño

- RLS: cambiá `entrenamiento_tarea_select` para que el niño vea sus tareas solo desde `fecha_desde` (`nino_id = auth.uid() and fecha_desde <= hoy_ar()`). La parte del profesional (`profesional_puede_ver_registro`) no cambia. `entrenamiento_tarea_item_select` ya depende de la tarea visible.
- Función `tareas_del_nino()` (`security definer`, `stable`, sin parámetros: el niño es `auth.uid()`, y solo responde a una cuenta con rol `nino`). Devuelve las tareas que el niño puede hacer hoy: `estado = 'pendiente'`, `fecha_desde <= hoy_ar()` y (`hoy_ar() <= fecha_limite` o `acepta_tardias`). Por tarea: `id`, `nombre`, `es_mision`, `letra`, `fecha_desde`, `fecha_limite`, `acepta_tardias`, `atrasada` (`hoy_ar() > fecha_limite`), nombre y apellido del profesional que la asignó (null si borró su cuenta) y sus ítems en orden, cada uno con `juego`, `grado` y `jugado` (boolean): si ya tiene al menos una partida de esa tarea con ese juego y grado. Nada de aciertos ni porcentajes (el niño no lee partidas: PA-12). Puede devolver `jsonb` o una tabla; elegí lo que quede más simple de tipar.

Con esto se resuelve el pendiente de `docs/estado-proyecto.md` ("el niño no ve cuáles ya jugó").

### 1.7 Escenarios en `supabase/tests/0009_tareas.sql`

Como los anteriores (transacción con `rollback`, corta con "FALLARON …"). Cada escenario de acceso indebido empieza con su código PA de `docs/matriz-pa.md`; si alguno no encaja en ninguna fila, avisalo en el resumen y no agregues filas. Como mínimo:

- Sin sesión: `crear_tarea`, `cancelar_tarea` y `tareas_del_nino` rechazadas (PA-01).
- Profesional sin vínculo, con invitación pendiente o dado de baja que intenta crear una tarea (PA-11).
- Profesional que intenta ver las tareas de otro profesional sin que el tutor haya compartido (PA-08) y que intenta cancelar una tarea ajena (clasificalo).
- Niño que intenta leer una tarea que todavía no empezó, por la tabla.
- Niño que intenta jugar una tarea antes de `fecha_desde` o vencida sin `acepta_tardias` (clasificalo; puede no encajar).
- `tareas_del_nino` solo devuelve las del niño de la sesión y no expone resultados; un profesional que la llama no recibe nada (o un error).
- Casos válidos (marcados "VÁLIDO"): crear con fechas válidas; fechas inválidas rechazadas (desde ayer, límite hoy, límite antes que desde, más de 90 días); letra inválida; juego repetido; partida tardía aceptada con `acepta_tardias`; `jugado` pasa a true después de jugar; la tarea pasa a `hecha` con el último juego; cancelar una vencida cerrada, rechazado.

Para probar fechas sin depender del día, insertá tareas con fechas pasadas directamente como superusuario dentro de la transacción.

Los archivos de `supabase/tests/` corren después de todas las migraciones: ajustá en `0008_entrenamiento.sql` los escenarios que llaman a `crear_tarea` con la firma vieja (son 6 llamadas), sin cambiar lo que prueban. Corré todos los archivos (0001_0004 a 0009) y reportá el total de escenarios y de escenarios PA.

### 1.8 Tipos

Actualizá `lib/types/database.ts` con las columnas nuevas.

## 2. Lógica pura (`lib/tareas/`)

Con pruebas de Vitest al lado y sumada a la cobertura (`vitest.config.mts` y `docs/cobertura.md`). Cubrí cada condición por sus dos caminos.

- Fechas (reusá o extendé `lib/fechas.ts`; la hora de Argentina con el mismo criterio de UTC−3 fijo de `lib/seguimiento/entrenamiento.ts`): `hoyAr()`, y `validarFechasTarea({ desde, limite, hoy })` con las mismas reglas que la base (desde ≥ hoy; límite ≥ mañana y ≥ desde; límite ≤ desde + 90), devolviendo un error por campo con texto corto.
- Estado de una tarea `estadoTarea(tarea, hoy)`, para el profesional:
  - `programada`: pendiente y `hoy < fecha_desde`;
  - `en_curso`: pendiente, empezó y `hoy <= fecha_limite`;
  - `atrasada`: pendiente, `hoy > fecha_limite` y `acepta_tardias`;
  - `vencida`: pendiente, `hoy > fecha_limite` y no `acepta_tardias` (cerrada);
  - `hecha`: hecha hasta `fecha_limite` inclusive (día de `completada_at` en hora de Argentina);
  - `hecha_tarde`: hecha después de `fecha_limite`.
- Avance `avanceTarea(items, partidas)`: por ítem, si se jugó y el mejor y el último resultado (correctas / total y porcentaje); y el total "k de n juegos".
- Listado: `filtrarTareas(tareas, { ninoId, estados })` y `ordenarTareas(tareas, "limite" | "recientes")`. "Activas" = programada + en_curso + atrasada. Con orden "limite", la fecha límite más próxima primero; empates por `created_at`.
- Armado: `armarItems(seleccion)` → el `p_items` de la función (orden de selección, un grado por juego) y `puedeAgregar(seleccion)` (máximo 10).
- Textos de estado y colores en un solo lugar (como `ESTILO_FRANJA`), con texto siempre, nunca solo color: Programada (celeste), En curso (sol), Atrasada (mandarina), Vencida (rojo), Hecha (menta), Hecha fuera de término (menta con el texto).

En `lib/tareas/datos.ts` (sin medir, como `lib/seguimiento/datos.ts`): `crearTarea`, `cancelarTarea`, `tareasDelNino` (llama a `tareas_del_nino`), `cargarTareasDelProfesional(supabase, { profesionalId })` (las que asignó él, con sus ítems y el nombre del niño) y `cargarTareasDeNino(supabase, ninoId)` (todas las que el profesional puede ver de ese niño, con el autor), más las partidas de origen `tarea` de esas tareas para el avance (qué se ve lo decide la RLS). `tareasPendientes` de `lib/entrenamiento/partidas.ts` se reemplaza por `tareasDelNino`; borrá lo que quede sin uso.

## 3. Profesional

### 3.1 Inicio

La tarjeta "Tareas" del inicio deja de estar en "Próximamente": título "Mis tareas", "Asigná juegos para practicar en casa", enlace a `/tareas`.

### 3.2 `/tareas` — Mis tareas

Con `PaginaApp`, título "Mis tareas", y en `acciones` el botón principal "Asignar tarea para el hogar" → `/tareas/nueva`.

- Muestra solo las tareas que asignó este profesional, de niños con vínculo activo (las de otros profesionales se ven en el detalle de cada niño).
- Filtros arriba, en una fila que en 375 px se acomoda en dos: niño (selector con "Todos" y los niños con vínculo activo), estado (chips de selección única: Activas (por defecto), Programadas, En curso, Atrasadas, Vencidas, Hechas, Todas) y orden ("Fecha límite más próxima" por defecto, "Más recientes"). Los filtros viven en la URL (`?nino=&estado=&orden=`), así el botón de volver los conserva. Un contador dice cuántas se muestran.
- Cada tarea es una tarjeta `vidrio-fuerte` con: nombre (o "Tarea para el hogar"), niño (enlace a `/ninos/[id]`), chip de estado, "Del dd/mm/aaaa al dd/mm/aaaa", "Acepta entregas fuera de término" si corresponde, letra ("MAYÚSCULA" o "minúscula", en `normal-case`), avance "2 de 3 juegos" con una barrita y la lista de juegos (ícono, nombre, grado y, si se jugó, mejor resultado "7/8 · 88 %"; si no, "Sin jugar"). En celular, la lista de juegos se pliega ("Ver juegos").
- Cancelar (programadas, en curso y atrasadas): `confirmar-dialog` con "Se cancela la tarea. Las partidas que ya jugó quedan registradas." y mensaje al terminar.
- Vacíos: sin tareas, "Todavía no asignaste tareas." con el botón; con filtros sin resultados, "No hay tareas con estos filtros." y "Ver todas".
- Carga con esqueleto; si falla, `MensajeAlerta` y "Reintentar".

### 3.3 `/tareas/nueva` — Asignar una tarea para el hogar

Una sola página con pasos (indicador "Paso N de 4" con los nombres, accesible: `aria-current="step"`), botones "Volver" y "Seguir" en cada paso. El estado se conserva al ir y volver entre pasos. Parámetros:

- `?nino=<id>`: saltea el paso 1 (si no hay vínculo activo con ese niño, mensaje y vuelta a `/tareas`).
- `?juego=<codigo>`: llega con ese juego ya elegido (si es asignable para el nivel del niño).
- `?volver=<ruta>`: a dónde volver al cancelar o al terminar, filtrado con `rutaSegura`; por defecto `/tareas`.

**Paso 1 · Niño.** La misma estructura que `/entrenar` (`tabla-ninos-entrenar`; extraé una pieza compartida si hace falta): niños con vínculo activo, nombre, nivel y el botón "Elegir". En celular, tarjetas. Sin niños: estado vacío con "Vincular un niño" (`DialogoVincularNino`).

**Paso 2 · Juegos.** Banda "Tarea para Nombre Apellido · Nivel inicial/primario" (`TestBandaNino` con `prefijo`).

- Solo los juegos del nivel del niño que no son de solo consulta (hoy queda afuera Nombrá rápido). Mostralos por bloque como en consulta, con el switch "Recomendación" de S11b (`SwitchRecomendacion` + `JuegosPorFranja` + `juegosPorFranja` con `incluirSoloConsulta: false`), mismas reglas de disponibilidad y la misma preferencia de `localStorage`.
- Cada juego es una tarjeta seleccionable (botón con `aria-pressed`, tilde visible al elegirlo). Al elegirlo aparece el grado (1, 2 o 3, grupo de botones), que arranca en el grado habilitado en casa del niño (`gradosHabilitados`) y muestra "Habilitado en casa: grado N" como referencia. El grado es libre: no depende del desbloqueo.
- Un panel "Tu tarea" (a la derecha y fijo en escritorio; barra abajo en 375 px que se despliega) lista lo elegido en orden, con su grado y "Quitar", y dice "N de 10". Con 10 elegidos, el resto queda deshabilitado con el aviso "Una tarea lleva hasta 10 juegos.". "Seguir" se habilita con al menos 1.

**Paso 3 · Configuración.**

- Nombre (opcional, hasta 80 caracteres; placeholder "Tarea para el hogar"; contador).
- Letra de los juegos: MAYÚSCULA o minúscula (grupo de radio, con la muestra "A a"), por defecto la preferencia actual del niño (`ninos.letra_entrenamiento`). Ayuda: "El niño juega toda la tarea con esta letra."
- Desde: fecha (por defecto hoy, no se puede elegir antes de hoy). Ayuda: "El niño la ve a partir de este día."
- Fecha límite: (por defecto 7 días después de "Desde"; mínimo mañana y no antes de "Desde"; máximo 90 días después de "Desde").
- Casilla "Aceptar entregas fuera de término", desmarcada por defecto. Ayuda: "Si la marcás, el niño puede terminarla después de la fecha límite. Si no, la tarea se cierra ese día."
- Las fechas con el `Calendar` de shadcn en un `Popover`, en español, semana desde el lunes, mostrando dd/mm/aaaa, con los días no permitidos deshabilitados y navegable con teclado. Errores con `validarFechasTarea`, debajo de cada campo (`aria-describedby`, `aria-invalid`).

**Paso 4 · Revisar y asignar.** Resumen de todo (niño, juegos con grado, letra, fechas, entregas fuera de término) con "Cambiar" en cada parte, que lleva a su paso. Botón "Asignar tarea" (con estado de carga, sin doble envío). Al terminar: vuelve a `volver` con un mensaje "Le asignaste la tarea a Nombre." (toast de `sonner`, el que ya use la app). Si falla, `MensajeAlerta` con el mensaje del servidor y la selección intacta.

Salir con cambios sin asignar pide confirmación (reusá `useSalidaDelTest` o `confirmar-dialog`), con "La tarea no se guarda.".

### 3.4 `/ninos/[id]`

- Botón "Asignar tarea" junto a "Entrenar en consulta" (arriba y donde se repite ese botón) → `/tareas/nueva?nino=<id>&volver=/ninos/<id>`.
- Sección nueva "Tareas para el hogar" (después de los historiales y antes de "Seguimiento"): todas las tareas que el profesional puede ver de ese niño (las suyas y, si el tutor compartió, las de los demás), con la misma tarjeta de `/tareas` más "Asignada por Nombre Apellido" cuando no es suya; solo puede cancelar las propias. Filtro simple de estado (Activas / Todas). Vacío: "Este niño no tiene tareas." con "Asignar tarea".

### 3.5 Recomendación enlazada (S11 → S15)

En "Franjas y recomendación" (`components/ninos/franjas-recomendacion.tsx`), en cada bloque en "intermedio" o "a observar", los juegos principales del bloque para el nivel de la evaluación (`rol: "principal"`; algunos bloques tienen dos) dejan de ser texto y pasan a tener dos accesos:

- "Jugar en consulta" → `/ninos/[id]/entrenamiento/[juego]?grado=<grado habilitado en casa>`.
- "Asignar como tarea" → `/tareas/nueva?nino=<id>&juego=<codigo>&volver=/ninos/<id>`. No aparece en los de solo consulta (Nombrá rápido): ahí se ve solo "Jugar en consulta".
- Los complementarios siguen como texto ("También: …").
- Solo si la evaluación es del nivel actual del niño (como `recomendacionParaNino`); si no, los juegos quedan como texto con la aclaración que ya existe.
- Botones de al menos 44 px, con `aria-label` que nombra el juego ("Asignar Rima como tarea").

## 4. Niño (con el tutor)

### 4.1 Inicio

Cuarta tarjeta "Mis tareas" (lavanda, `ListChecks`) → `/mis-tareas`, con una insignia numérica en la esquina con las tareas para hacer hoy (`tareas_del_nino`; "9+" si pasa de 9; sin insignia si no hay). Nombre accesible: "Mis tareas, 2 pendientes". Las cuatro tarjetas quedan en 2 × 2. `TarjetaInicio` suma una prop opcional para la insignia; reusá el estilo de la insignia del botón de actividad del profesional (contraste medido).

### 4.2 `/mis-tareas`

Solo para el rol niño (un profesional va a `/dashboard`). Fondo y estilo del área del niño (`fondo-nino`), con Lex o Lumo dando la bienvenida ("¡Estas son tus tareas!").

- Cada tarea: nombre (o "Tarea"), "Tarea de Nombre Apellido" (o "Tarea de tu profesional" si es null), "Para hacer hasta el dd/mm/aaaa" (si está atrasada: "La fecha era el dd/mm/aaaa. ¡Todavía podés hacerla!") y sus juegos en orden, cada uno con su dibujo, nombre y grado (estrellas, como en `/entrenamiento`), y un tilde "¡Hecho!" en los ya jugados. Botón "Jugar" en los que faltan y "Jugar otra vez" en los hechos.
- Sin porcentajes ni aciertos.
- Vacío: el personaje con "No tenés tareas por ahora. ¡Podés jugar en Entrenamiento!" y el enlace.

### 4.3 `/entrenamiento`

La sección "Tareas de tu profesional" se reemplaza por un aviso compacto, solo si hay tareas para hoy: "Tenés N tareas de tu profesional" con el botón "Ver mis tareas" → `/mis-tareas`. El resto del área no cambia.

### 4.4 Jugar una tarea

En `/entrenamiento/jugar/[juego]?grado=N&tarea=<id>`:

- Valida la tarea con `tareas_del_nino` (si no está disponible hoy o no incluye ese juego y grado, vuelve a `/mis-tareas`).
- La letra la fija la tarea: `MarcoJuego` recibe la letra de la tarea y no muestra el switch "A a", y esa partida no cambia la preferencia guardada del niño (`ProveedorLetra` con un modo fijo, sin guardar). En la práctica libre y en consulta el switch sigue como hoy.
- Al terminar o salir, vuelve a `/mis-tareas`.
- Si el servidor rechaza la partida porque la tarea venció en el medio, el mensaje del marco lo dice con palabras simples ("Esta tarea ya venció.").

## 5. Interfaz y accesibilidad

- Reglas de `CLAUDE.md`: voseo, frases cortas, fechas dd/mm/aaaa, tokens de color, Lexend, `components/motion` con reducir movimiento. Pantallas del profesional en su estilo (`fondo-profesional`, `vidrio`, `vidrio-fuerte`); las del niño en el suyo.
- Reusá antes de crear: `PaginaApp`, `seccion`, `estados` (Cargando, EstadoVacio), `mensaje-alerta`, `confirmar-dialog`, `TestBandaNino`, `TarjetaJuego`, `CatalogoJuegos`, `JuegosPorFranja`, `Emoji`.
- WCAG 2.2 AA: foco visible, todo por teclado (chips de filtro, selección de juegos, grados, calendario, pasos), estados con texto además de color, contraste medido en las superficies nuevas (anotalo en el resumen), mensajes de carga y de resultado en regiones `aria-live`. Revisá en 375 px y en escritorio.

## 6. Fuera de este prompt

- Misiones de Lex y Lumo (S15b).
- Editar una tarea ya asignada: para cambiarla, se cancela y se arma otra.
- Avisos por correo o en la campanita del niño.
- Cambios en el desbloqueo, en los juegos o en la evaluación.
- Si algo del pedido choca con otro slice, avisalo en el resumen en vez de hacerlo.

## 7. Documentación

- Guardá este prompt en `docs/prompts/s15a-tareas.md`.
- `docs/estado-proyecto.md`: fila de S15 (S15a en revisión, S15b pendiente, migración 0009), S17 con la 0010, tabla de migraciones, modelo de datos (`entrenamiento_tarea`), tabla de RLS, funciones (`hoy_ar`, `crear_tarea` nueva, `tareas_del_nino`), rutas (`/tareas`, `/tareas/nueva`, `/mis-tareas`, cambios en `/dashboard`, `/entrenamiento`, `/ninos/[id]`), una sección "Tareas para el hogar (S15a)" con las decisiones, y el pendiente del niño marcado como resuelto.
- `docs/cobertura.md` con los módulos nuevos y el resultado.
- No toques `docs/matriz-pa.md`.

## 8. Hecho cuando

Ejecutá y reportá los puntos 1, 2, 3 y 5 de la Definición de Hecho:

1. `npm run build` pasa y `npx tsc --noEmit` da 0 errores.
2. `npm test` y `npm run coverage` pasan, con los módulos nuevos de `lib/tareas/` en la medición (80 % de líneas y 90 % de ramas).
3. La 0009 corre en el Postgres local después de la 0001–0008, y pasan todos los archivos de `supabase/tests/` (incluido el 0008 ajustado y el 0009 nuevo), con el total de escenarios y de escenarios PA.
4. `docs/estado-proyecto.md` actualizado.

Recordá: no hagas commits, ni cambies de rama, ni push. No ejecutes la migración contra Supabase: la aplica Camila después de que la revise Donato (punto 6 de la Definición de Hecho, porque trae migración y cambia políticas de acceso).

## Al terminar, resumí

Lo que pide `CLAUDE.md` (archivos, decisiones que no estaban en el pedido, pasos para aplicar la 0009 y para probar a mano, resultados de build, `tsc` y tests, PB y Sprint con las casillas pendientes), más:

- los escenarios que no encajaron en la matriz PA;
- los contrastes medidos en las superficies nuevas;
- una lista de prueba a mano: asignar desde el inicio y desde el detalle del niño; desde "Asignar como tarea" de la recomendación; una tarea que empieza mañana (el niño no la ve); una con fecha límite pasada con y sin entregas fuera de término (cambiando la fecha en el SQL Editor); la letra fija en la partida; la insignia del inicio del niño; el tilde de juego hecho; los filtros de `/tareas`; cancelar.
