# Correcciones de la auditoría de accesibilidad (S18)

## Contexto

Leé primero:
- `CLAUDE.md` y `docs/estado-proyecto.md`.
- `docs/auditoria-accesibilidad.md`: tiene la primera pasada de la auditoría WCAG 2.2 AA del 30/11 con 7 incumplimientos. Este prompt los corrige.

No hay migraciones ni cambios en la base. No hagas commits ni cambies de rama; el desarrollador hace todo lo de Git.

## Qué corregir

### 1. Anillo de foco con contraste (1.4.11, toda la app)

Hoy los anillos de foco son translúcidos (`focus-visible:ring-ring/40`, `/50`, `ring-celeste/40`, `ring-menta/50`, `ring-lavanda/50`, etc.). Contra los fondos quedan entre 1,2:1 y 2,7:1, y hace falta 3:1 contra los colores adyacentes.

- **Un solo estilo de foco para todo**, definido una vez en `app/globals.css` como utilidad (por ejemplo `foco-visible`): anillo opaco de 3 px en `--rojo-fuerte` (#a81d22), separado 2 px del componente con un `ring-offset` del color del fondo donde está.
  - Contraste con esos valores: rojo-fuerte contra el crema da ~6,8:1 y contra el rosado ~6,2:1. El separador hace que el anillo no dependa del color del botón.
  - Sobre fondos rojos u oscuros (el bloque rojo de la landing, los botones `destructive`), usá un anillo blanco con separador rojo-fuerte, o el equivalente que dé 3:1 contra lo que lo rodea.
- **Reemplazá todos los `focus-visible:ring-*/NN` translúcidos** por esa utilidad: `components/ui/button.tsx` (base y variantes), las tarjetas del inicio, los links de grado, las tarjetas de juego, las opciones de los juegos, los selectores, las pestañas, etc. `grep -rn "focus-visible:ring-" app components` da la lista (son más de 80).
- Si un componente de shadcn ya cambia el borde a un color opaco al enfocarse (los `Input`), dejalo así y sumale la misma utilidad para que todo se vea igual.
- Los botones de los juegos del niño también la usan; si en alguno el anillo choca con el diseño, el separador es lo que no se negocia.
- Verificá el contraste del anillo contra el fondo y contra el componente en: el inicio del profesional, el detalle del niño, `/tareas/nueva`, un juego del niño y la landing.

### 2. Título propio en cada pantalla (2.4.2)

Casi todas las páginas son `"use client"` y no pueden exportar `metadata`. Hacé esto:

- En `app/layout.tsx`, pasá `title` a la forma `{ default: TITULO, template: "%s - Lecxico" }`, con el `TITULO` de hoy como valor por defecto (lo usa la landing).
- Agregá un `layout.tsx` de servidor (solo con `export const metadata = { title: "…" }` y que devuelva `children`) en cada segmento que no tiene título. Usá estos títulos:

| Ruta | Título |
| --- | --- |
| `/login` | Iniciar sesión |
| `/register` | Crear cuenta |
| `/recuperar` | Recuperar contraseña |
| `/restablecer` | Nueva contraseña |
| `/completar-perfil` | Completar perfil |
| `/dashboard` | Inicio |
| `/dislexia` | Qué es la dislexia |
| `/ninos` | Mis niños |
| `/ninos/[id]` | Detalle del niño |
| `/ninos/[id]/entrenamiento` | Entrenar en consulta |
| `/ninos/[id]/tests/[testId]` | Detalle de la evaluación |
| `/entrenar` | Entrenamiento |
| `/test` | Evaluación |
| `/test/inicial` y `/test/primaria` | Evaluación — nivel inicial / nivel primario |
| `/tareas` | Mis tareas |
| `/tareas/nueva` | Asignar una tarea |
| `/entrenamiento` | Entrenamiento |
| `/mis-tareas` | Mis tareas |
| `/mis-tareas/[tareaId]/mision` | Misión |
| `/entrenamiento/misiones/[codigo]` | Misión |
| `/mis-profesionales` | Mis profesionales |
| `/perfil` | Mi perfil |

- **Juegos** (`/entrenamiento/jugar/[juego]` y `/ninos/[id]/entrenamiento/[juego]`): `generateMetadata` en el layout del segmento, con el nombre del juego desde el catálogo (`lib/entrenamiento/juegos.ts`). Si el código no existe, usá "Juego".
- **El nombre del niño no va en el título.** El título lo ven el historial del navegador y las pestañas; con el genérico alcanza.
- `/terminos` y `/privacidad` hoy tienen "… - Lecxico" escrito a mano: pasalos a la plantilla, para que no quede "Términos y Condiciones - Lecxico - Lecxico".

### 3. El foco vuelve al botón al cerrar un diálogo (2.4.3)

`components/confirmar-dialog.tsx` y `components/tutor/dialogo-contrasena-tutor.tsx` son diálogos controlados (`open=…`) sin `Trigger`. Al cerrarlos, el foco queda en el `body`.

- Guardá el elemento que tenía el foco al abrir (`document.activeElement`) y devolvéselo en `onCloseAutoFocus` del `AlertDialogContent` (con `event.preventDefault()` y `.focus()`).
- **Excepción:** si el elemento ya no está en el documento (por ejemplo, "Dar de baja" saca la fila), mandá el foco al título de la página (`h1` con `tabIndex={-1}`).
- Revisá que funcione en estos casos:
  - Pedir informe y Cambiar la etapa en `/perfil` (niño);
  - Dar de baja en `/ninos/[id]`;
  - Cancelar tarea en la tarjeta de tarea;
  - aceptar o rechazar una invitación desde la campanita.

### 4. Botón de Google en `/login` (1.4.10)

"Continuar con Google (profesionales)" tiene `whitespace-nowrap` (viene del `Button`) y en un teléfono de 375 px lleva la página a 464 px de ancho. Permití el salto de línea en ese botón (`whitespace-normal`, alto mínimo en lugar de alto fijo y `text-center`). Revisá `/register` y cualquier otro uso de `BotonGoogle`.

### 5. Título del juego y de la misión a 320 px (1.4.10)

En `components/entrenamiento/marco-juego.tsx` (el `h1` con `truncate`) y en `components/entrenamiento/mision/reproductor-mision.tsx` ("Misión de Lex y Lumo" con `truncate`), a 320 px el texto se corta con puntos suspensivos.

- Cambiá `truncate` por hasta dos líneas que se lean enteras: `line-clamp-2` alcanza si no corta nombres reales. Revisalo con "Palabras de otro planeta" y "¡Rápido, tocalo!" a 320 px.
- Si el encabezado no tiene alto para dos líneas, achicá el texto en pantallas angostas antes que cortarlo.

### 6. Contraste del bloque rojo final de la landing y de `/dislexia` (1.4.3)

En `app/page.tsx` y `app/dislexia/page.tsx`:
- **El párrafo** (`text-white/90`) da ~4,3:1: pasalo a `text-white`.
- **El botón con borde** ("Qué es la dislexia" / "Cómo funciona"; blanco sobre rojo con 10 % de blanco) da ~4,4:1: sacale el fondo blanco translúcido o hacé el texto negrita de 19 px o más (texto grande, 3:1). Preferí sacar el fondo.
- **El degradado radial claro de la esquina** (`fondo-rojo`, blanco al 22 %) baja el contraste donde cae. Si después de los dos cambios anteriores algún texto del bloque queda debajo de 4,5:1 sobre esa zona, bajá la opacidad del degradado.
- **Comprobación:** el blanco puro sobre el rojo #d42a2a da 5,0:1.

### 7. Animaciones decorativas en bucle (2.2.2)

Hay animaciones infinitas que no son parte de ninguna actividad: los objetos que flotan en `components/fondo-decorado.tsx`, la sombra que late debajo de Lex y Lumo, y los gestos en bucle de `components/personajes/lumo-cara.tsx`. Hoy solo paran con "reducir movimiento" del sistema.

- **Cambio:** que se detengan solas a los 5 segundos o antes. Por ejemplo, con `repeat` finito según la duración del ciclo, quedando en su posición de reposo. Mantené el respeto a reducir movimiento que ya tienen.
- **No toques:**
  - las animaciones que son la actividad: las gotas de Lluvia, el movimiento que el juego pide seguir;
  - las que acompañan un audio solo mientras suena: el pulso de "Escuchar" y las notas de Memotono;
  - las de entrada que duran menos de 5 segundos.
- Si alguna animación infinita que no está en esta lista es decorativa, aplicale lo mismo y avisame cuál era.

## Mejoras chicas (en el mismo PR)

- **`components/auth/campos.tsx`:** el `<p>` del error con `id` y el input con `aria-describedby` apuntándole. La ayuda también, si existe; con las dos, unidas por un espacio.
- **Evaluación, discriminación auditiva** (los dos botones "Escuchar" del par): `aria-label` "Escuchar {PALABRA}". Mirá si otros bloques tienen botones "Escuchar" repetidos y hacé lo mismo.
- **Inicio del profesional:** cada tarjeta tiene dos paradas de Tab con el mismo nombre (un `DIV` enfocable y el `BUTTON`). Dejá solo el botón.
- **`/tareas/nueva`:** que la barra fija inferior "Tu tarea" no tape las tarjetas al recibir el foco, con `scroll-padding-bottom` en el contenedor que se desplaza (o en `html` mientras se ve la barra), del alto de la barra más un margen.

## Qué no cambiar

- Colores de marca, fondos y diseño general: solo el anillo de foco y los textos del punto 6.
- La lógica de los juegos, el audio o los datos.
- `docs/auditoria-accesibilidad.md`: la segunda pasada la escribe el desarrollador después de probar en Vercel.

## Pruebas y verificación

- `npm run build`, `npx tsc --noEmit` y `npm run coverage`. No hay lógica nueva en `lib/`; si agregás algo ahí (por ejemplo, el título del juego), con su prueba.
- Comprobá a mano, con `npm run dev`, a 375 px y 320 px y con teclado, en:
  - el login;
  - el inicio y el detalle del niño del profesional;
  - `/tareas/nueva`;
  - un juego;
  - la misión;
  - `/perfil` del niño.
- En `docs/estado-proyecto.md`:
  - fila de S18: "Auditoría WCAG: primera pasada el 30/11 (7 incumplimientos en `docs/auditoria-accesibilidad.md`), correcciones en la rama `a11y-correcciones`; segunda pasada pendiente".
  - "Cuidados conocidos": una línea sobre la utilidad de foco, para que lo nuevo la use.
- **Reporte final:** qué cambiaste en cada punto (archivo y qué); la lista de `focus-visible:ring-` que quedaron, si queda alguno, y por qué; las animaciones que tocaste; el resultado de build, tsc y cobertura.
