# S15b — Misiones de Lex y Lumo

**Rama:** `s15-tareas` (dueña Camila) · **Migración:** ninguna · **Ítem:** PB-36 (S15) · Sprint 6

## Contexto

Segundo prompt de S15, en la misma rama (`s15-tareas`, dueña Camila), después de S15a (tareas comunes, migración 0009 ya aplicada en la base de prueba). Ítem PB-36 · Sprint 6 (S15 se integra completo el 29/11, cierre del Sprint 6).

Una **misión** es una historia de Lex y Lumo que une **3 desafíos** (3 juegos distintos del nivel del niño), jugados en orden: historia → desafío 1 → puente → desafío 2 → puente → desafío 3 → final con festejo. Las partidas de una misión **no desbloquean grados** (regla de la 0008: `mision` no nulo). Hay dos tipos:

1. **Misiones genéricas:** 3 por nivel, siempre disponibles en el área de entrenamiento del niño, para jugar en casa con el tutor. No se juegan en consulta.
2. **Misión propia del profesional:** una tarea con `es_mision = true` y 3 juegos distintos, que arma desde el asistente de S15a. La historia se asigna sola.

**Este prompt no lleva migración.** Todo entra en lo que ya existe:
- `guardar_partida` ya recibe `p_mision uuid` y no lo valida; `grados_habilitados` ya ignora las partidas con `mision`.
- `crear_tarea` ya acepta `p_es_mision` y exige 3 juegos distintos.
- `tareas_del_nino` ya devuelve `es_mision` y `jugado` por ítem.

Si encontrás algo que de verdad necesite un cambio en la base, **frená y avisalo en el resumen**; no escribas una migración.

Antes de empezar, leé:
- `CLAUDE.md` y `docs/estado-proyecto.md` (sección de S15a incluida);
- `supabase/migrations/0008_s12_entrenamiento.sql` y `0009_s15_tareas.sql` (`guardar_partida`, `crear_tarea`, `tareas_del_nino`);
- `lib/entrenamiento/partidas.ts` (`guardarPartida`, `gradosHabilitados`), `presentacion.ts` y `juegos.ts`;
- `lib/tareas/tareas.ts` y `lib/tareas/datos.ts`;
- `components/entrenamiento/marco-juego.tsx`, `proveedor-letra.tsx` y `catalogo-juegos.tsx`;
- `components/tareas/` (`asistente-tarea`, `paso-juegos`, `tarjeta-tarea`, `seccion-tareas-nino`);
- `app/entrenamiento/page.tsx`, `app/entrenamiento/jugar/[juego]/page.tsx` y `app/mis-tareas/page.tsx`;
- `lib/personajes.ts` y `components/personajes/` (poses y animaciones de Lex y Lumo);
- `app/ninos/[id]/page.tsx` (historial de entrenamientos) y `components/seguimiento/`.

## 1. Catálogo de misiones (`lib/entrenamiento/misiones.ts`)

Lógica pura, con pruebas de Vitest al lado y sumada a la cobertura (`vitest.config.mts` y `docs/cobertura.md`).

### 1.1 Tipos

```ts
interface EscenaMision {
  texto: string                 // lo que dice el personaje (se escucha con el botón del globo)
  personaje: "lex" | "lumo"
  pose: PoseDe<...>             // una pose que ya existe en lib/personajes.ts
}
interface HistoriaMision {
  codigo: string                // "jardin-sonidos", "marco-puertas"…
  titulo: string
  intro: EscenaMision
  puentes: [EscenaMision, EscenaMision, EscenaMision]   // antes de cada desafío
  cierre: EscenaMision
}
interface MisionGenerica extends HistoriaMision {
  nivel: Nivel
  juegos: [CodigoJuego, CodigoJuego, CodigoJuego]       // en orden
}
```

Las historias son las de la sección 6, con esos textos tal cual. Las poses y el personaje de cada escena los elegís vos entre las que existen; intro con Lex `volando` o Lumo `holograma`; puentes con `explicando` o `alentando`; cierre con los dos `festejando`.

### 1.2 Funciones

- `MISIONES_GENERICAS` y `misionesDelNivel(nivel)`: las 3 del nivel, en orden.
- `MARCOS_MISION`: las 3 historias genéricas para misiones propias (sección 6.3).
- `marcoParaTarea(tareaId)`: elige un marco de forma **determinista** a partir del id de la tarea (por ejemplo, la suma de los códigos de los caracteres módulo 3). La misma tarea siempre da el mismo marco.
- `desafiosDeMisionGenerica(mision, grados)`: los 3 desafíos con el grado habilitado de cada juego (`gradoDe`).
- `siguienteDesafio(items)`: el primer ítem, por `orden`, con `jugado = false`, o null si están todos.
- Validación del catálogo, en las pruebas: cada misión genérica tiene 3 juegos **distintos**, todos del nivel de la misión, que existen en `JUEGOS` y **no son de solo consulta**; los códigos no se repiten; cada historia tiene 3 puentes y textos no vacíos; cada pose existe.

## 2. Jugar una misión

### 2.1 Guardar con misión

- `guardarPartida` (`lib/entrenamiento/partidas.ts`) suma `misionId?: string` y lo manda como `p_mision`. Cubrilo con pruebas.
- **Misión genérica:** origen `practica`, el grado habilitado de cada juego y `p_mision` = un uuid nuevo por cada vez que se empieza la misión (`crypto.randomUUID()`). Pasa la validación actual de la práctica.
- **Misión propia (tarea):** origen `tarea`, `p_tarea` = id de la tarea, el grado que fijó el profesional y **`p_mision` = el mismo id de la tarea**. Así sus partidas quedan agrupadas y no desbloquean.

### 2.2 Pantalla de la misión

Un componente `ReproductorMision` (en `components/entrenamiento/mision/`), con fondo `fondo-nino`, que usan las dos rutas:

- **Ruta de la genérica:** `/entrenamiento/misiones/[codigo]`. Solo el rol niño. Si el código no existe o no es del nivel del niño, vuelve a `/entrenamiento`.
- **Ruta de la misión propia:** `/mis-tareas/[tareaId]/mision`. Solo el rol niño. Valida con `tareas_del_nino` que la tarea esté disponible hoy y que sea `es_mision`; si no, vuelve a `/mis-tareas`. Arranca en `siguienteDesafio` (si ya jugó el 1, empieza en el puente del 2).

Recorrido:

1. **Intro.** El título, Lex y Lumo con su globo (texto de la escena y el botón para escucharlo, como en el resto del área: **nada suena solo**), un camino de 3 pasos con el ícono de cada juego y el botón "¡Vamos!". Si retoma una misión propia, la intro dice el título y "Seguimos con el desafío N" en lugar del texto de inicio.
2. **Puente de cada desafío.** El personaje con el texto del puente, "Desafío N de 3" y el botón "¡A jugar!".
3. **Desafío.** El juego con `MarcoJuego` dentro de la misión (sección 2.3).
4. **Final.** Lex y Lumo `festejando`, con animación (que respete reducir movimiento), el texto del cierre y un botón: "Volver a Entrenamiento" (genérica) o "Volver a mis tareas" (propia). **Sin aciertos ni porcentajes.**

Durante toda la misión, arriba: el título y el camino de 3 pasos, con el actual marcado (`aria-current="step"`) y los hechos con tilde. Una región `aria-live` anuncia cada cambio de escena.

**Salir a mitad de camino** pide confirmación:
- genérica: "Lo que jugaste queda guardado. La próxima vez, la misión empieza de nuevo.";
- propia: "Lo que jugaste queda guardado. La próxima vez seguís desde el desafío que falta.".

### 2.3 `MarcoJuego` dentro de una misión

Sumale lo mínimo para que funcione dentro de la misión, sin cambiar cómo se ve fuera de ella:
- recibe `misionId` y lo pasa al guardar;
- en lugar de navegar a `volverA` al terminar, llama a `alTerminar()`. En la pantalla final del juego, el botón pasa a ser "Seguir la misión" (o "Ver el final" en el tercero). El cierre del personaje con la frase según el porcentaje se mantiene. El aviso "¡Desbloqueaste el grado N!" no aparece, porque una misión no desbloquea;
- la salida del juego usa la confirmación de la misión.
- **Letra:** en la genérica, la preferencia del niño, con el switch "A a" como en la práctica. En la propia, la letra de la tarea, fija y sin switch, como en S15a.

## 3. Niño

### 3.1 `/entrenamiento`

Sección nueva **"Misiones de Lex y Lumo"**, después del aviso de tareas y antes de los juegos: 3 tarjetas (`misionesDelNivel`) con el título, Lex o Lumo, los íconos de los 3 juegos en orden y "Empezar misión". Sin candados: se pueden jugar y repetir siempre. No quedan marcadas como cumplidas (el niño no lee partidas).

### 3.2 `/mis-tareas`

Una tarea con `es_mision` se ve distinta de una común:
- **Título:** "Misión de Lex y Lumo: [nombre de la tarea, o el título del marco de `marcoParaTarea`]".
- **Datos de la tarea:** de quién es y la fecha límite, como en S15a.
- **Los 3 desafíos numerados,** con el ícono, el nombre, el grado en estrellas y "¡Hecho!" en los jugados.
- **Botones:** no hay botones por juego. Hay uno solo, "Empezar la misión" (si no jugó ninguno) o "Seguir la misión", que lleva a `/mis-tareas/[tareaId]/mision`.

La insignia del inicio la cuenta como una tarea más.

## 4. Profesional

### 4.1 Armar una misión propia (`/tareas/nueva`)

- **Paso 2:** arriba, un selector **"Tipo de tarea"**: "Juegos sueltos" (por defecto, como hoy) o "Misión de Lex y Lumo". Con misión:
  - se eligen **exactamente 3 juegos**; el panel dice "N de 3" y el aviso al llegar al tope es "Una misión lleva 3 juegos distintos.";
  - el orden importa: el panel muestra "Desafío 1, 2, 3" y permite reordenar con botones "Subir" y "Bajar" (con teclado y `aria-label`);
  - "Seguir" se habilita solo con 3.
  - Si cambia de tipo con más de 3 elegidos, se conservan los 3 primeros y un aviso lo dice.
  - `?juego=` sigue funcionando.
- **Paso 3:** igual que en S15a. Placeholder del nombre: "Misión de Lex y Lumo".
- **Paso 4:** el resumen dice "Misión de Lex y Lumo" y "La historia se elige sola al asignarla", con los desafíos en orden.
- **Al guardar:** `crear_tarea` con `p_es_mision = true` y los ítems en el orden de los desafíos.

### 4.2 Ver las misiones

- **Tarjeta de la tarea** (`/tareas` y el detalle del niño): chip "Misión" (con texto, no solo color), "Historia: [título del marco]" y los desafíos numerados con su avance.
- **Historial de entrenamientos** de `/ninos/[id]`: las partidas con `mision` muestran "Misión" junto al origen ("Práctica · Misión", "Tarea · Misión"). En "Seguimiento", las barras no cambian. Si la tabla "Por juego" muestra el origen, que diga lo mismo.
- **Las misiones genéricas** no aparecen en el lado del profesional; solo se ven sus partidas.

## 5. Interfaz, accesibilidad y alcance

- Reglas de `CLAUDE.md`: voseo, frases cortas, tokens de color, Lexend, `components/motion` respetando reducir movimiento, WCAG 2.2 AA (foco visible, todo por teclado, textos alternativos de los personajes), revisión en 375 px y en escritorio.
- **Imágenes: solo las poses de Lex y Lumo que ya existen.** No agregues archivos de imagen. Si una escena queda vacía, usá los fondos y formas decorativas que ya tiene el área del niño, sin distraer durante el juego.
- **Fuera de este prompt:** marcar misiones genéricas como cumplidas; misiones en consulta; que el profesional elija o escriba la historia; imágenes nuevas.

## 6. Historias (borrador del 29/11/2026, a revisar con las especialistas)

Usá estos textos tal cual. Si una frase no encaja con la consigna real del juego (por ejemplo, si el juego no hace lo que dice el puente), avisalo en el resumen con una propuesta, pero no lo cambies.

### 6.1 Inicial

**El jardín de los sonidos** (`jardin-sonidos`) — Detective de sonidos, Rima, Palmas
- Intro: "¡Hola! Soy Lumo. En el jardín de Lex se escondieron los sonidos. Las flores ya no cantan. ¿Nos ayudás a encontrarlos?"
- Puente 1: "Escuchá con atención. Detrás de cada flor hay un sonido escondido."
- Puente 2: "¡Muy bien! Ahora las mariposas quieren jugar a las rimas."
- Puente 3: "¡Ya casi! Para despertar al árbol grande, hay que aplaudir cada palabra."
- Cierre: "¡Lo lograste! Las flores cantan otra vez. ¡Gracias por ayudarnos!"

**La fiesta de Lumo** (`fiesta-lumo`) — Memotono, ¡Rápido, tocalo!, Detective de sonidos
- Intro: "¡Hoy es la fiesta de Lumo! Pero falta preparar todo. Lex y vos son los ayudantes."
- Puente 1: "Primero, hay que recordar qué cosas lleva la fiesta. ¡Escuchá bien el orden!"
- Puente 2: "¡Llegaron los globos! Tocá rápido lo que te pide Lumo."
- Puente 3: "Por último, adiviná qué sonidos tiene la canción de la fiesta."
- Cierre: "¡Todo listo! Empieza la fiesta. ¡Gracias por tu ayuda!"

**El viaje en globo** (`viaje-globo`) — Palmas, Memotono, Rima
- Intro: "Lex encontró un globo gigante. ¡Vamos a volar con él! Para subir, hay que pasar tres pruebas."
- Puente 1: "Para inflar el globo, aplaudí cada pedacito de las palabras."
- Puente 2: "¡Arriba! Las nubes dicen palabras. Recordalas en orden."
- Puente 3: "Para bajar, buscá las palabras que suenan igual al final."
- Cierre: "¡Qué gran viaje! Volvimos a casa. ¡Gracias por volar con nosotros!"

### 6.2 Primario

**El mapa del tesoro** (`mapa-tesoro`) — Detective de sonidos, Rompe y une, Leé y descubrí
- Intro: "Lex y Lumo encontraron un mapa viejo. Dice que hay un tesoro en la isla. Para llegar, hay que resolver tres pistas."
- Puente 1: "La primera pista está en los sonidos de las palabras. ¡Escuchá bien!"
- Puente 2: "El puente está roto. Uní las sílabas para armar las palabras y cruzar."
- Puente 3: "¡Encontramos el cofre! Tiene una nota. Leela y respondé para abrirlo."
- Cierre: "¡El cofre se abrió! El tesoro eran libros llenos de aventuras. ¡Gracias por ayudarnos!"

**La nave de Lumo** (`nave-lumo`) — Palabras de otro planeta, Eco de palabras, Memotono
- Intro: "La nave de Lumo aterrizó en un planeta raro. Ahí usan palabras que no conocemos. ¡Ayudanos a volver a casa!"
- Puente 1: "Los habitantes escriben palabras de otro planeta. Leé cada una y elegí cómo suena."
- Puente 2: "La radio de la nave repite palabras. Escribilas para encenderla."
- Puente 3: "Para despegar, hay que recordar el código secreto en orden."
- Cierre: "¡Despegamos! La nave vuelve a casa. ¡Gracias por tu ayuda!"

**La biblioteca mágica** (`biblioteca-magica`) — Caza errores, Rima, ¡Rápido, tocalo!
- Intro: "En la biblioteca mágica, un viento travieso desordenó todo. Las palabras se escaparon de los libros."
- Puente 1: "Algunas palabras volvieron mal escritas. ¡Encontrá los errores!"
- Puente 2: "Los poemas perdieron sus rimas. Buscá las palabras que suenan igual."
- Puente 3: "¡Rápido! Todo se escapa. Tocá lo que nombra Lumo."
- Cierre: "¡La biblioteca está ordenada otra vez! Los libros te dan las gracias."

### 6.3 Marcos para las misiones propias (sirven con cualquier juego)

**Las tres puertas del castillo** (`marco-puertas`)
- Intro: "Lex y Lumo llegaron a un castillo con tres puertas cerradas. Cada puerta se abre con un desafío."
- Puente 1: "Primera puerta. ¡Vamos con el primer desafío!"
- Puente 2: "¡Se abrió! Ahora, la segunda puerta."
- Puente 3: "¡Falta una! La última puerta es la más grande."
- Cierre: "¡Abriste las tres puertas! Adentro había una fiesta para vos."

**El tren de las estrellas** (`marco-tren`)
- Intro: "El tren de las estrellas está por salir. Para arrancar, necesita tres estrellas."
- Puente 1: "Ganá la primera estrella."
- Puente 2: "¡Una estrella! El tren empieza a moverse. Vamos por la segunda."
- Puente 3: "¡Ya casi llegamos! Falta la última estrella."
- Cierre: "¡Tres estrellas! El tren llegó a la estación. ¡Qué gran viaje!"

**Las islas de Lumo** (`marco-islas`)
- Intro: "Lumo quiere visitar tres islas en su barco. En cada isla lo espera un desafío."
- Puente 1: "Llegamos a la primera isla."
- Puente 2: "¡Muy bien! Navegamos a la segunda isla."
- Puente 3: "¡Tierra a la vista! Es la última isla."
- Cierre: "¡Visitaste las tres islas! Lumo te regala su mapa."

## 7. Pruebas SQL

No hay migración. Si te sirve para verificar la regla, sumá a `supabase/tests/0009_tareas.sql` escenarios **"VÁLIDO"** (no son de acceso indebido):
- una tarea con `es_mision` cuyas partidas llevan `p_mision` = id de la tarea: se marca `hecha` con el tercer desafío y no cambia `grados_habilitados`, aunque tenga 80 % o más;
- una partida de práctica con `p_mision` y un grado habilitado: se guarda y no desbloquea.

Corré todos los archivos de `supabase/tests/` y reportá el total.

## 8. Documentación

- Guardá este prompt en `docs/prompts/s15b-misiones.md`.
- `docs/estado-proyecto.md`:
  - la fila de S15 (S15a y S15b en revisión);
  - las rutas `/entrenamiento/misiones/[codigo]` y `/mis-tareas/[tareaId]/mision`, y los cambios en `/entrenamiento`, `/mis-tareas`, `/tareas/nueva` y el historial;
  - una sección "Misiones de Lex y Lumo (S15b)" con las reglas: sin migración, `p_mision` según el tipo, no desbloquean, marco determinista, no quedan marcadas como cumplidas;
  - que las historias son un **borrador del 29/11 a revisar con las especialistas**;
  - en pendientes: imágenes propias de las misiones (Bautista) y marcar misiones cumplidas (necesitaría una función nueva).
- `docs/cobertura.md` con `misiones.ts` y el resultado.
- `docs/verificacion-funcional.md`: sumá a continuación del último caso (los RF son a confirmar por Camila):

```markdown
| VF-xx | RF-17 | N1 | En Entrenamiento, empezar una de las misiones de Lex y Lumo y completarla | Se ven 3 misiones del nivel inicial; la misión muestra la historia, los 3 desafíos en orden en el grado habilitado de cada juego y el festejo final, sin aciertos; las partidas figuran en el historial de P1 como "Práctica · Misión" | | | | |
| VF-xx | RF-17 | N2 | Salir de una misión genérica después del primer desafío y volver a entrar | Pide confirmación; la partida jugada queda en el historial; la misión empieza de nuevo | | | | |
| VF-xx | RF-19 | P1, N2 | P1 arma una misión de Lex y Lumo para N2 con 3 juegos; N2 juega el primer desafío, sale y vuelve | El armado exige 3 juegos distintos; N2 la ve en "Mis tareas" como misión con los desafíos en orden y la retoma desde el segundo; al terminar el tercero ve el festejo y P1 la ve "Hecha" | | | | |
| VF-xx | RF-16 | N2 | Jugar un desafío de una misión con 80 % o más en un grado todavía no superado en la práctica | El grado siguiente del juego sigue bloqueado | | | | |
```

Numerá los casos a continuación de los que ya estén.

## 9. Hecho cuando

Ejecutá y reportá los puntos 1, 2, 3 y 5 de la Definición de Hecho:
1. `npm run build` pasa y `npx tsc --noEmit` da 0 errores.
2. `npm test` y `npm run coverage` pasan, con `misiones.ts` en la medición (80 % de líneas y 90 % de ramas).
3. Sin migración nueva; los archivos de `supabase/tests/` pasan en el Postgres local con la 0001 a la 0009.
5. `docs/estado-proyecto.md` actualizado.

No hagas commits, ni cambies de rama, ni push. No ejecutes nada contra Supabase.

## Al terminar, resumí

Lo que pide `CLAUDE.md` (PB-36 · Sprint 6), más:
- las frases de las historias que no encajan con la consigna de su juego, con tu propuesta;
- los contrastes medidos en las superficies nuevas;
- **una lista de prueba a mano autocontenida** (pasos y resultado esperado, con el SQL que haga falta usando `public.hoy_ar()`), para seguirla sin abrir este resumen: misión genérica completa en inicial y en primario; salir a mitad de camino; la letra (con switch en la genérica, fija en la propia); armar una misión propia (tope de 3, reordenar, cambio de tipo con más de 3 elegidos, desde "Asignar como tarea"); retomar desde el desafío 2; ver el marco asignado en la tarjeta; "Misión" en el historial; comprobar que no desbloquea; 375 px y teclado.
