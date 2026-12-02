# Auditoría de accesibilidad (WCAG 2.2 AA)

Métrica AC de la propuesta V6.1: cumplimiento de los criterios WCAG 2.2 de nivel AA en las pantallas principales, evaluado con una auditoría automática y una revisión manual de contraste, navegación por teclado, textos alternativos y tamaño de texto. Meta: ningún incumplimiento de nivel A o AA.

## Primera pasada — 30/11/2026

- **Entorno:** https://lecxico-three.vercel.app, versión de `main` del 29/11 (S15 y S17 integrados).
- **Cuentas de prueba:** profesional (con un niño de nivel inicial y uno de primario) y cuenta de niño de nivel inicial. El tutor usa la cuenta del niño.
- **Responsable:** Donato Costa.

### Herramientas y método

1. **Auditoría automática:** axe-core 4.10.2 con las reglas de WCAG 2.0, 2.1 y 2.2 de nivel A y AA, ejecutada en cada pantalla. La corrida se hace después de que terminan las animaciones de entrada, para no medir colores a mitad de transición.
2. **Contraste sobre degradados:** axe no puede medir el contraste del texto que está sobre un degradado (el fondo rosado del profesional, el bloque rojo de la landing). Esos casos se calcularon aparte:
   - se compone la pila real de fondos debajo del texto (colores, opacidades y degradados radiales evaluados en las esquinas y el centro del texto);
   - los casos dudosos se verificaron midiendo los píxeles de una captura.
3. **Anchos:** 375 px (teléfono), 320 px (equivale al zoom de 400 % para 1.4.10) y 1280 px (escritorio).
4. **Teclado:** recorrido con Tab real en el inicio del profesional, el detalle del niño, el armado de tareas y un juego. Se revisó:
   - el orden del foco;
   - el foco visible (`:focus-visible`);
   - que el foco no quede tapado por elementos fijos;
   - que los diálogos atrapen el foco, se cierren con Escape y devuelvan el foco.
5. **Espaciado de texto (1.4.12):** se aplicaron interlineado 1,5, espaciado entre letras 0,12 em, entre palabras 0,16 em y entre párrafos 2 em, buscando texto recortado.
6. **Otros:**
   - movimiento en bucle (2.2.2);
   - títulos de página (2.4.2);
   - idioma del documento;
   - textos alternativos;
   - tamaño de los objetivos táctiles (2.5.8, incluido en axe).

### Pantallas revisadas

| Grupo | Pantallas |
| --- | --- |
| Públicas | `/`, `/login`, `/register`, `/recuperar`, `/dislexia`, `/terminos`, `/privacidad` |
| Profesional | `/dashboard` (con el panel de actividad reciente), `/ninos`, `/ninos/[id]` de los dos niños (franjas, historial, seguimiento con sus dos pestañas, "Ver datos en tabla", modal de ampliar y diálogo "Generar informe"), `/tareas`, `/tareas/nueva` (pasos 1 y 2), `/entrenar`, `/ninos/[id]/entrenamiento`, juegos en consulta (Detective de sonidos, Eco de palabras, Leé y descubrí), `/test`, `/test/inicial` y `/test/primaria` (primer bloque), `/perfil` |
| Niño y tutor | `/dashboard`, `/entrenamiento`, juego en práctica (Rima), misión (`/entrenamiento/misiones/jardin-sonidos`), `/mis-tareas`, `/mis-profesionales`, `/perfil` con el diálogo "Pedir informe", `/informe/[token]` con un enlace no válido |

### Resultado de la auditoría automática

axe no encontró violaciones de nivel A ni AA en ninguna de las pantallas, en ninguno de los tres anchos.

Los avisos de "necesita revisión" fueron de tres tipos, y se revisaron uno por uno:

- **`aria-controls` que apunta a un panel cerrado:** es esperable.
- **`aria-hidden` en el fondo mientras un diálogo de Radix tiene el foco:** es esperable.
- **Contraste sobre degradados:** se resolvió con el método del punto 2.

### Incumplimientos encontrados

| # | Criterio | Nivel | Dónde | Detalle |
| --- | --- | --- | --- | --- |
| 1 | 1.4.11 Contraste no textual | AA | Toda la app | Los anillos de foco son translúcidos. El componente `Button` usa `ring-ring/40` y hay más de 80 usos de `ring-*/40`, `/50` y `/60` (rojo, celeste, menta, lavanda, mandarina). El rojo al 40 % da 1,8:1 contra el fondo rosado y 2,4:1 contra el propio botón rojo; el celeste, 1,2–1,4:1. El indicador de foco necesita 3:1 contra los colores adyacentes. Los campos de texto cumplen porque además cambian el borde a rojo opaco (4,3:1). |
| 2 | 2.4.2 Página titulada | A | Casi todas las pantallas | Solo `/terminos`, `/privacidad` e `/informe/[token]` tienen título propio. El resto muestra el título general "Lecxico — Evaluación de indicadores de dislexia y entrenamiento lector", así que el título no dice en qué pantalla se está. |
| 3 | 2.4.3 Orden del foco | A | Diálogos de confirmación y de contraseña del tutor | Al cerrar el diálogo (Escape o "Volver"), el foco queda en el `body` en vez de volver al botón que lo abrió. Se comprobó con teclado en "Pedir informe" (`/perfil`). Tienen el mismo armado (diálogo controlado sin `Trigger`) `ConfirmarDialog` (dar de baja, cancelar tarea, invitaciones) y `DialogoContrasenaTutor` (acciones del tutor). |
| 4 | 1.4.10 Reflow | AA | `/login` | El botón "Continuar con Google (profesionales)" no hace salto de línea (`whitespace-nowrap`) y lleva la página a 464 px de ancho en un teléfono de 375 px: hay scroll horizontal. |
| 5 | 1.4.10 Reflow | AA | Encabezado de los juegos y de la misión | A 320 px el título se corta con puntos suspensivos ("Misión de Lex y Lu…"); pasa lo mismo con los nombres largos de juego. |
| 6 | 1.4.3 Contraste mínimo | AA | Bloque rojo final de `/` y de `/dislexia` | El párrafo en blanco al 90 % (20 px y 18 px) da unos 4,3:1. El botón "Qué es la dislexia" / "Cómo funciona" (blanco sobre rojo con 10 % de blanco, 18 px seminegrita) da unos 4,4:1. Hace falta 4,5:1. |
| 7 | 2.2.2 Pausar, detener, ocultar | A | Fondos decorados y personajes | Hay animaciones decorativas en bucle infinito (objetos flotantes de `FondoDecorado`, sombra que late debajo de los personajes, gestos de Lumo) que solo se detienen con "reducir movimiento" del sistema y no tienen un control en la página. Se toma como incumplimiento para no dejar dudas. Quedan exceptuadas las animaciones que son parte de la actividad (las gotas de Lluvia) y las que acompañan un audio mientras suena. |

### Lo que cumple

- **Contraste del texto (1.4.3):** todo el texto del profesional y del niño llega a 4,5:1 o más, o a 3:1 en texto grande. El gris apagado sobre el fondo rosado da unos 5,3–5,5:1 donde aparece.
- **Teclado (2.1.1, 2.1.2):** todo se puede hacer con teclado. Las pestañas del seguimiento usan flechas, y los diálogos atrapan el foco y se cierran con Escape. El modal de ampliar gráfico y el diálogo del informe devuelven el foco al cerrar.
- **Foco visible (2.4.7):** cada parada tiene `:focus-visible` con indicador; el problema es su contraste (punto 1).
- **Foco no tapado (2.4.11):** en escritorio nada queda tapado. En `/tareas/nueva`, a 375 px, la barra fija "Tu tarea" tapa hasta el 79 % de algunas tarjetas de juego, pero nunca entera.
- **Reflow (1.4.10):** sin scroll horizontal a 320 px en el profesional, los juegos, la evaluación y el lado del niño (salvo los puntos 4 y 5). Las tablas pasan a tarjetas en el teléfono.
- **Espaciado de texto (1.4.12):** no se pierde texto visible.
- **Nombres y roles (4.1.2):** botones, enlaces, interruptores y campos tienen nombre. Los enlaces de grado dicen "Jugar Detective de sonidos, grado 1" y están en un grupo con nombre. Los dibujos de los juegos tienen el nombre de la palabra.
- **Imágenes (1.1.1):** las imágenes de Lex y Lumo tienen texto alternativo, o `alt` vacío cuando son decorativas.
- **Idioma del documento (3.1.1):** `lang="es"`.
- **Tamaño de los objetivos (2.5.8):** se cumple; los botones de los juegos miden 44 px o más.
- **Mensajes de estado (4.1.3):** el error del enlace no válido usa `role="alert"` y los avisos usan `role="status"`.

### Mejoras que no son incumplimientos

- Asociar el mensaje de error de cada campo con `aria-describedby` (`components/auth/campos.tsx`), para que el lector de pantalla lo lea al volver al campo.
- En la evaluación, los dos botones "Escuchar" del par de palabras tienen el mismo nombre; conviene "Escuchar PALA" y "Escuchar BALA".
- En el inicio del profesional, cada tarjeta tiene dos paradas de Tab con el mismo nombre; sobra una.
- En `/tareas/nueva`, un `scroll-padding-bottom` evitaría que la barra fija tape las tarjetas al recibir el foco.

### Fuera de esta pasada

- El informe del tutor con un enlace válido; se revisó la pantalla con un enlace no válido, que tiene la misma estructura.
- El bloque de denominación rápida de la evaluación.
- `/mis-tareas` con tareas cargadas (el niño de prueba no tenía).
- Los mensajes de error del login.
- Una pasada con lector de pantalla (NVDA).

## Segunda pasada — 01/12/2026

- **Entorno:** https://lecxico-three.vercel.app, versión de `main` del 01/12 (commit 4c87f60). Incluye las correcciones de la primera pasada (PB-57, PR #35), el modo prueba y la tarjeta "Mi perfil" (PR #38) y la etapa guardada con la evaluación (PB-58, PR #37).
- **Cuentas de prueba:** profesional (con un niño de nivel inicial y uno de primario) y la cuenta de niño de primario, que tiene una tarea (misión) asignada.
- **Responsable:** Donato Costa.
- **Método:** el mismo de la primera pasada: axe-core 4.10.2, contraste calculado sobre los degradados, Tab real, 375, 320 y 1280 px, espaciado de texto y movimiento.

### Verificación de los 7 incumplimientos

| # | Criterio | Resultado | Cómo se verificó |
| --- | --- | --- | --- |
| 1 | 1.4.11 Contraste no textual | Resuelto | Todas las paradas de Tab (login, inicio del profesional y del niño, diálogos) muestran el mismo indicador: contorno sólido `#a81d22` de 3 px con 2 px de separación. Da 6,8:1 sobre el fondo crema y 6,2:1 sobre el rosado. |
| 2 | 2.4.2 Página titulada | Resuelto | Cada pantalla tiene título propio con la forma "… - Lecxico": "Iniciar sesión", "Inicio", "Mis niños", "Detalle del niño", "Asignar una tarea", "Evaluación — nivel inicial", "Probar: Palabras de otro planeta", "Mis tareas", "Misión", etc. |
| 3 | 2.4.3 Orden del foco | Resuelto | "Dar de baja" (profesional), "Pedir informe" (tutor) y "Probar entrenamientos": al cerrar el diálogo con Escape, el foco vuelve al botón que lo abrió. |
| 4 | 1.4.10 Reflow (login) | Resuelto | `/login` a 375 px: sin scroll horizontal; el botón de Google parte el texto en dos líneas. |
| 5 | 1.4.10 Reflow (títulos de juego) | Resuelto | A 320 px, "Palabras de otro planeta", "¡Rápido, tocalo!" y "Misión de Lex y Lumo" se leen enteros. |
| 6 | 1.4.3 Contraste mínimo | Resuelto | Bloque rojo de `/` y `/dislexia`: el párrafo y el botón con borde dan 5,0:1 (piden 4,5:1); el título, 4,2:1 (texto grande, pide 3:1). |
| 7 | 2.2.2 Pausar, detener, ocultar | Resuelto | En la landing y en el inicio del niño, las animaciones decorativas se mueven al cargar y a los 7 s no queda ninguna en movimiento ni ninguna animación infinita activa. |

### Pantallas revisadas

| Grupo | Pantallas |
| --- | --- |
| Públicas | `/`, `/login`, `/register`, `/recuperar`, `/dislexia`, `/terminos`, `/privacidad` |
| Profesional | `/dashboard` (con la tarjeta "Mi perfil"), `/ninos`, `/ninos/[id]` (las dos pestañas del seguimiento y el diálogo "Dar de baja"), `/tareas`, `/tareas/nueva`, `/entrenar`, `/test`, `/perfil` |
| Modo prueba (nuevo) | Diálogo "Probar entrenamientos", `/entrenar/prueba` (nivel inicial y primario), un juego de prueba (inicio y ronda), y la evaluación de prueba de nivel inicial completa: los 5 bloques, incluida denominación rápida (práctica, cuadrícula con cronómetro y carga de errores), y la pantalla final |
| Niño y tutor | `/dashboard`, `/entrenamiento`, juego en práctica (Eco de palabras), `/mis-tareas` con una tarea, la misión de la tarea, una misión genérica, `/mis-profesionales`, `/perfil` con el diálogo "Pedir informe" |

### Resultado

- **Auditoría automática:** 0 violaciones de nivel A y AA en todas las pantallas, en los tres anchos.
- **Contraste del texto:** ningún texto por debajo de 4,5:1 (3:1 en texto grande), incluido el que está sobre degradados.
- **Reflow (1.4.10):** sin scroll horizontal a 320 px en ninguna pantalla.
- **Teclado:** todo se alcanza con Tab, con el indicador visible. En el inicio del profesional, cada tarjeta tiene ahora una sola parada.
- **Diálogo nuevo "Probar":** el grupo de radios tiene nombre ("Etapa escolar"), cada opción tiene nombre con la edad y la fila clicable mide 44 px.
- **Mejoras de la primera pasada:** quedan hechas. Los botones de la evaluación tienen nombre propio ("Escuchar PALA" / "Escuchar BALA"), los errores de los campos están asociados con `aria-describedby`, hay una parada de Tab por tarjeta y la barra de "Tu tarea" tiene `scroll-padding`.

**Ningún incumplimiento de nivel A o AA en las pantallas revisadas: la meta de la métrica AC se cumple.**

### Fuera de esta pasada

- El informe del tutor con un enlace vigente. Se revisó con un enlace no válido en la primera pasada; la pantalla es la misma, con el botón de descarga.
- Una pasada con lector de pantalla (NVDA). Las dos auditorías revisan nombres, roles y estados con axe y con el árbol de accesibilidad, pero no con un lector de pantalla real.
- La pantalla de corrección de los juegos de selección (Caza errores, Memopalabras, Ojo de lince y Lluvia). No se llegó a ella el 01/12; se revisó el 02/12 (ver abajo).

## Nota del 02/12/2026: elementos nuevos de los juegos

Las correcciones a los juegos pedidas por la especialista el 26/11 (rama `correcciones-juegos-26-11`) suman dos elementos con tiempo. No hubo una pasada de auditoría nueva; esto es lo que se tuvo en cuenta al construirlos.

- **Cronómetro de Leé y descubrí (criterio 2.2.2, Pausar, detener, ocultar).** Muestra el tiempo de respuesta de cada pregunta (m:ss) y se actualiza solo. Tiene un botón "Ocultar cronómetro" / "Mostrar cronómetro", así que se puede ocultar. No se anuncia en el lector de pantalla (`role="timer"`, que no es una región viva), no tiene animación y usa el contraste y el tamaño del resto de la pantalla. No se guarda ni cambia el puntaje.
- **Límite de tiempo de Ojo de lince, grado 3 (criterio 2.2.1, Tiempo ajustable).** Se aplica la excepción de 2.2.1 para límites esenciales: el límite es parte de la actividad (trabajar la velocidad, pedido por la especialista) y quitarlo la invalidaría. Además, el profesional lo puede ajustar en consulta (30, 45, 60, 90 o 120 segundos, con un grupo de radios con nombre). En práctica en casa y en tareas es de 60 segundos. La cuenta regresiva no se anuncia segundo a segundo: el lector de pantalla oye una sola vez "Quedan 10 segundos." y "Se terminó el tiempo.". Al terminarse, la cuadrícula se corrige con lo marcado; no se pierde lo hecho.

Revisado a mano el 02/12 en escritorio y en 375 px (sin desplazamiento horizontal), con el árbol de accesibilidad. Falta una pasada con lector de pantalla real.

## Verificación del 02/12/2026: juegos modificados

- **Entorno:** https://lecxico-three.vercel.app, versión de `main` del 02/12 (commit fd7d3f9), con las correcciones a los juegos del 26/11 (PB-34 y PB-35).
- **Cuenta:** profesional, en modo prueba (no se guarda nada).
- **Responsable:** Donato Costa.
- **Método:** el de las pasadas anteriores (axe-core 4.10.2, contraste calculado, Tab real, 375 y 320 px), más el registro de las regiones vivas para ver qué anuncia el lector de pantalla.

### Qué se revisó

| Juego | Resultado |
| --- | --- |
| Ojo de lince, grado 3 (consulta) | El selector de tiempo es un grupo con nombre ("Tiempo para cada cuadrícula") de 5 opciones de 44 px; se maneja con flechas y muestra el indicador de foco. La opción elegida se marca con relleno (5,6:1). La consigna cambia con el límite elegido. La cuenta regresiva no se anuncia (`role="timer"`); en los últimos 10 segundos pasa a rojo y da 6,15:1. El lector de pantalla oye una sola vez "Quedan 10 segundos." y "Se terminó el tiempo.". |
| Caza errores | El aviso de la segunda oportunidad ("Revisá: te falta encontrar alguno o marcaste alguno de más.") se anuncia (`role="status"`) y da 5,6:1. La palabra marcada se distingue por el subrayado ondulado rojo, no solo por el color. |
| Memopalabras | La palabra marcada lleva borde fuerte y un check. |
| Detective de sonidos, primario, grados 2 y 3 | Consigna "Escuchá las dos palabras y tocá los dos dibujos.", "Ronda 1 de 4", cuatro dibujos con nombre, y el dibujo elegido se anuncia ("…, elegida"). |
| Leé y descubrí | El cronómetro no se anuncia y no tiene animación. El botón "Ocultar cronómetro" / "Mostrar cronómetro" (44 px) lo oculta. |
| Los cuatro, a 320 px | Sin scroll horizontal. |

### Incumplimientos encontrados y corregidos

| # | Criterio | Nivel | Dónde | Detalle | Corrección |
| --- | --- | --- | --- | --- | --- |
| 1 | 1.3.1 Información y relaciones | A | Pantalla de corrección de Caza errores, Memopalabras, Ojo de lince y Lluvia | El resumen ("N encontradas…") era `<ul role="status">`: el rol pisaba la lista y sus elementos quedaban sin lista padre. Existía desde S14a; no se vio el 01/12 porque esa pasada no llegó a esta pantalla. | Lista dentro de un contenedor con `role="status"` (`components/entrenamiento/seleccion.tsx`). |
| 2 | 1.4.11 Contraste no textual | AA | Detective de primario, grados 2 y 3 | El dibujo elegido se marcaba solo con borde y fondo celeste claro: 1,6–1,8:1 contra la tarjeta y el fondo. | Borde celeste fuerte (5,5:1) e insignia con check (`components/entrenamiento/opcion-dibujo.tsx`). |

Las dos correcciones están en la rama `a11y-juegos-02-12`. Se comprobaron en el entorno local en modo prueba: el resumen se ve igual que antes, el dibujo elegido muestra el borde fuerte y el check, y no hay scroll horizontal a 375 ni a 320 px. No hay otra lista con un rol que la pise en `components` ni en `app`.

### Resultado

Con las dos correcciones integradas, no quedan incumplimientos de nivel A o AA en las pantallas revisadas en las tres pasadas: la meta de la métrica AC se cumple sobre la versión con las correcciones de los juegos.
