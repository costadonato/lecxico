# Accesibilidad: dos correcciones en los juegos (verificación del 02/12)

**Rama:** `a11y-juegos-02-12`, creada desde `main` actualizada (fd7d3f9 o posterior) · **Migración:** ninguna · **Dueño:** Donato

## Contexto

Leé `CLAUDE.md` y `docs/auditoria-accesibilidad.md`.

El 02/12 se verificaron los juegos modificados por PB-34 y PB-35 en el entorno de prueba y aparecieron dos incumplimientos. Este prompt los corrige.

**Reglas:**
- No hagas commits, no cambies de rama y no apliques nada en Supabase.
- No cambies la lógica de los juegos, el puntaje ni el detalle de las partidas.

## 1. `ResumenSeleccion`: lista con rol de estado (1.3.1, nivel A)

En `components/entrenamiento/seleccion.tsx`, `ResumenSeleccion` es `<ul role="status">`. El rol `status` pisa la semántica de la lista y los `<li>` quedan sin una lista padre (axe: `listitem`, serious). Aparece al corregir en Caza errores, Memopalabras, Ojo de lince y Lluvia.

- Corregilo así: un `<div role="status">` que contenga el `<ul>`. El `<ul>` queda sin `role`; los `<li>` (con su animación) no cambian.
- Revisá con `grep -rn 'role="status"\|role="alert"' components app` que no haya otro `<ul>` u `<ol>` con un rol que pise la lista. Si encontrás alguno, corregilo igual y avisame cuál era.

## 2. Detective: estado "elegida" sin contraste (1.4.11, nivel AA)

En `components/entrenamiento/opcion-dibujo.tsx`, el estado `elegido` (Detective de primario, grados 2 y 3) se marca con `border-celeste bg-celeste-suave ring-4 ring-celeste/30`. El borde celeste da 1,6–1,8:1 contra la tarjeta y el fondo, y no hay otro indicador. El nombre accesible ya dice ", elegida".

- Usá el mismo criterio que la letra marcada de Ojo de lince y la palabra marcada de Memopalabras: borde `border-celeste-fuerte` (#0a7189, 5,5:1 sobre la tarjeta) y un ícono de check (lucide `Check`, `aria-hidden`) en una esquina, con el mismo estilo de insignia que usan `correcto` e `incorrecto`.
- Mantené el fondo `bg-celeste-suave`. El ring translúcido puede quedar como adorno, pero ya no es el indicador.
- La insignia de `elegido` tiene que distinguirse de la de `correcto` (menta con check) y de la de `incorrecto` (rojo con X): usá el color celeste fuerte.

## 3. Nota del 02/12 en `docs/auditoria-accesibilidad.md`

En el punto del límite de tiempo de Ojo de lince, dejá explícito que se aplica la **excepción de "esencial" del criterio 2.2.1**. Agregá esta oración al principio del punto: "Se aplica la excepción de 2.2.1 para límites esenciales: el límite es parte de la actividad (trabajar la velocidad, pedido por la especialista) y quitarlo la invalidaría."

No escribas el resultado de la verificación; esa sección la agrega el desarrollador.

## 4. Probar

- `npx tsc --noEmit`, `npm test`, `npm run coverage` y `npm run build`. Si cambia el resultado de cobertura, actualizá `docs/cobertura.md` (el resultado anterior, 02/12 con 917 pruebas, pasa a "Resultados anteriores").
- En la app, con el modo prueba del profesional:
  - Caza errores y Ojo de lince: llegá a la pantalla de corrección y confirmá que el resumen ("N encontradas…") se ve igual que antes.
  - Detective de primario, grado 2: elegí un dibujo y confirmá que se ve el borde fuerte y el check, en 375 y 320 px.

## Al terminar, resumí

Qué cambiaste (archivo y qué), si encontraste otra lista con rol, y los resultados de tsc, pruebas, cobertura y build.
