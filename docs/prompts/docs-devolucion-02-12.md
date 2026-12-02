# Documentación — Estado de las migraciones y correcciones de la devolución del 02/12
 
**Rama:** `docs-devolucion-02-12`, creada desde `main` actualizada · **Migración:** ninguna · **Dueña:** Camila
 
## Contexto
 
Leé primero `CLAUDE.md`.
 
La devolución del director del 02/12 encontró datos desactualizados en la documentación del repositorio. Este cambio es **solo de documentación**: no toques código, migraciones ni pruebas. No hagas commits, no cambies de rama, no hagas push y no apliques nada en Supabase.
 
## 1. `docs/estado-proyecto.md`
 
**Migración 0011.** Se aplicó en Supabase el 01/12/2026, después de la revisión de Donato del PR #37, y la prueba a mano dio bien.
- En la tabla de migraciones y en el plan de slices (fila de PB-58), cambiá "En revisión, sin aplicar" (o lo que diga) por "Aplicada el 01/12/2026 (PR #37)".
- Revisá que no quede ninguna otra mención de la 0011 como pendiente o sin aplicar.
**Migración 0008.** Donde figure como aplicada, agregá la fecha y su evidencia: "aplicada el 20/11/2026: la primera partida registrada en Supabase es del 20/11 a las 11:24, y las partidas solo se pueden guardar con la 0008". Si en algún lugar todavía figura como pendiente o sin aplicar, corregilo.
 
**Fila de S18 del plan.** Hoy dice "30 casos … primera pasada antes del 30/11" y después la frase nueva. Dejá la parte de verificación funcional así: "Verificación funcional: 47 casos (`docs/verificacion-funcional.md`). Primera pasada: 43 de 43 (01/12; VF-31 a VF-43 el 29/11). Segunda pasada: 04/12, con los 47." No cambies el resto de la fila.
 
Actualizá la línea "Última actualización" con la fecha de hoy y un resumen corto de estos cambios.
 
## 2. `docs/revisiones-especialistas.md`
 
- Buscá la línea que dice que el promotor asiste a las reuniones pero no pidió correcciones y reemplazala por: "El promotor participó de las reuniones con las especialistas; las correcciones las pidió la Lic. Chávez."
- En la sección "Conformidad de la evaluación (objetivo 1)", debajo de la línea de la constancia de la Lic. Chávez, agregá: "La conformidad se le pidió también a la Lic. Melisa Julieta Spillmann el 02/12/2026, que participó de la revisión del 14/10. Pendiente de respuesta."
## 3. `docs/verificacion-funcional.md`
 
Debajo de la tabla de casos, agregá una nota de una línea: "VF-47 verifica el modo prueba (PB-59), que no corresponde a un requerimiento funcional de la propuesta: por eso su columna RF lleva el ítem del backlog."
 
## 4. Prompt
 
Guardá este prompt tal cual en `docs/prompts/docs-devolucion-02-12.md`.
 
## Al terminar, resumí
 
Los cambios en cada archivo, con el texto que quedó en cada lugar, y si encontraste otras menciones desactualizadas de la 0008 o de la 0011.
