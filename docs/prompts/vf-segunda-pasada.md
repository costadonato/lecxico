# Documentación — Segunda pasada de la verificación funcional y revisión del 03/12
 
**Rama:** `verificacion-segunda-pasada`, creada desde `desarrollo-camila` actualizada · **Migración:** ninguna · **Dueña:** Camila
 
## Contexto
 
Leé primero `CLAUDE.md`.
 
El 03/12/2026 pasaron dos cosas que el informe final cita como evidencia del repositorio:
 
1. Camila corrió la segunda pasada de la verificación funcional: 47 de 47 casos con el resultado esperado. También amplió las observaciones de la primera pasada de VF-35 a VF-43.
2. Hubo reunión con la Lic. Chávez y el promotor. Se revisaron los juegos con las correcciones del 26/11 y las historias de las misiones de Lex y Lumo. Se aprobó todo y no se pidieron cambios nuevos.
 
Este cambio es **solo de documentación**: no toques código, migraciones ni pruebas. No hagas commits, no cambies de rama, no hagas push y no apliques nada en Supabase.
 
Los textos entre comillas de este prompt van **tal cual**, con comillas rectas (`"`). No corrijas la redacción de las observaciones: son las mismas que están en el Anexo C del informe.
 
## 1. `docs/verificacion-funcional.md`
 
### 1.1 Introducción
 
En el primer párrafo:
 
- Reemplazá "y el resultado (PASA o FALLA, con una observación si falla)" por "y el resultado (PASA o FALLA), con una observación".
- Reemplazá "Segunda pasada: el 04/12/2026, al cierre del desarrollo, con los 47 casos." por "Segunda pasada: 47 de 47 casos con el resultado esperado, el 03/12/2026, antes del cierre del desarrollo. VF-44 a VF-47 se corrieron por primera vez en esa pasada."
 
### 1.2 Tabla de casos: observaciones de VF-35 a VF-43
 
Hoy esas nueve filas dicen "Se comportó como dice el resultado esperado." en la columna Observaciones. Reemplazá **solo esa columna**, fila por fila, por estos textos. No toques Fecha (29/11/2026), Quién ni Resultado.
 
| ID | Observaciones |
| --- | --- |
| VF-35 | Si la tarea no acepta entregas fuera de término, al vencerse la fecha de entrega, a P1 le aparece "vencida", desaparece en la pantalla de N2. Cuando sí se aceptan entregas fuera de término, a P1 le aparece "atrasada"; para el niño sigue habilitada. |
| VF-36 | Al cancelar, la tarea desaparece de los dos perfiles, en el historial del niño aparece lo avanzado. |
| VF-37 | P2 no ve el historial relacionado a P1 sin permiso. Con el historial compartido, P2 puede ver todo. |
| VF-38 | Desde "franjas y recomendación", "asignar como tarea" redirige a la pantalla de tareas, con el niño y juego elegidos. "Jugar en consulta" abre el juego con el niño ya elegido. Para "Nombrá rápido" sólo se ofrece jugar en consulta. |
| VF-39 | El responsive es correcto: no se cortan elementos ni se desplazan. |
| VF-40 | Misión completada con cada juego individual en su grado de dificultad correspondiente. En el historial se ve la partida como una práctica de misión. |
| VF-41 | Se pide la confirmación para salir y no se guarda el punto en que se quedó, solo los resultados de lo jugado. |
| VF-42 | A P1 se le exigen los 3 juegos distintos. Si N2 la empieza, sale y vuelve a entrar se guarda su progreso. |
| VF-43 | Se juega una misión con N2, contesta todo correcto, los juegos individuales por fuera de la misión siguen en el mismo nivel. |
 
### 1.3 Tabla de casos: VF-44 a VF-47
 
La tabla de casos registra la primera pasada, y estos cuatro casos no estaban en ella. En las filas de VF-44, VF-45, VF-46 y VF-47:
 
- Fecha, Quién y Resultado: "—".
- Observaciones: "Caso nuevo: se corrió por primera vez en la segunda pasada (03/12/2026)."
 
No toques las notas que están debajo de la tabla (la de VF-47 y el modo prueba, y la de VF-46 y el correo de N2).
 
### 1.4 Segunda pasada
 
- Cambiá el título "## Segunda pasada — 04/12/2026" por "## Segunda pasada — 03/12/2026".
- Completá las 47 filas, de VF-01 a VF-47:
  - **VF-01 a VF-43:** Fecha "03/12/2026", Quién "Camila", Resultado "PASA", Observaciones "Sin cambios con respecto a la primera pasada."
  - **VF-44 a VF-47:** Fecha "03/12/2026", Quién "Camila", Resultado "PASA", y estas observaciones:
 
| ID | Observaciones |
| --- | --- |
| VF-44 | Se muestran gráficos correspondientes a la evolución de cada bloque de la evaluación. Se muestra la opción de ver la tabla. |
| VF-45 | Se descarga un PDF con el informe de los datos pedidos por el profesional. |
| VF-46 | Se solicita el informe, la app pide la contraseña y se recibe un mail que lleva a la descarga del informe en la plataforma. |
| VF-47 | Permite probar juegos y la evaluación en distintos niveles sin seleccionar ningún niño. Avisa que no se guardarán las partidas. |
 
- Debajo de la tabla, agregá una línea: "Resultado: 47 de 47 casos con el resultado esperado."
 
## 2. `docs/revisiones-especialistas.md`
 
### 2.1 Tabla de reuniones
 
Reemplazá la fila del 03/12/2026, que hoy está casi vacía, por:
 
| Fecha | Asistentes | Qué se revisó | Resultado y correcciones pedidas | Slice o PR |
| --- | --- | --- | --- | --- |
| 03/12/2026 | Equipo, Lic. Chávez, B. Stampone | Juegos con las correcciones del 26/11 e historias de las misiones de Lex y Lumo | Se aprobaron las correcciones a los juegos y las historias de las misiones. No se pidieron cambios nuevos. | PR #43, S15b |
 
### 2.2 Reunión del 26/11/2026
 
Debajo de la tabla de las cinco correcciones:
 
- En la nota, reemplazá "Se revisan con las especialistas el 03/12." por "Se revisaron con la Lic. Chávez el 03/12/2026 y quedaron aprobadas."
- Reemplazá "Estado al 02/12/2026; lo confirma el equipo al integrar las correcciones." por "Estado al 03/12/2026: correcciones aprobadas por la Lic. Chávez en la reunión del 03/12."
 
### 2.3 Conformidad de los juegos (objetivo 3)
 
Solo cambian tres filas, las de los juegos principales que tuvieron correcciones el 26/11. En cada una, cambiá dos columnas y dejá igual el resto:
 
| Nivel | Bloque | Juego | Última revisión | Conforme |
| --- | --- | --- | --- | --- |
| Primeros lectores | Discriminación auditiva | Detective de sonidos | 03/12/2026 | (texto actual); correcciones del 26/11 aprobadas el 03/12/2026 |
| Primeros lectores | Comprensión lectora | Leé y descubrí | 03/12/2026 | (texto actual); correcciones del 26/11 aprobadas el 03/12/2026 |
| Primeros lectores | Reconocimiento visual | Caza errores | 03/12/2026 | (texto actual); correcciones del 26/11 aprobadas el 03/12/2026 |
 
"(texto actual)" es lo que hoy dice la columna Conforme de esa fila: agregale el texto nuevo al final, después de un punto y coma.
 
La fila de Detective de sonidos en **pre-lectores** no cambia (la corrección 2 es solo de primeros lectores).
 
Debajo de la tabla, agregá este párrafo:
 
"El 03/12/2026 la Lic. Chávez revisó los juegos con las correcciones del 26/11: Detective de sonidos (primeros lectores), Leé y descubrí y Caza errores, y los juegos complementarios Memopalabras y Ojo de lince, que no tienen fila en esta tabla. También revisó las historias de las misiones de Lex y Lumo. Aprobó todo y no pidió cambios nuevos. Esta revisión no es una constancia firmada: la constancia de la Lic. Chávez no alcanza a los juegos."
 
## 3. `docs/estado-proyecto.md`
 
- **Fila de S18 del plan.** Reemplazá "Segunda pasada: 04/12, con los 47." por "Segunda pasada: 47 de 47 (03/12)." No cambies el resto de la fila.
- Buscá otras menciones de la segunda pasada de la verificación funcional como pendiente o con fecha 04/12, y de la revisión del 03/12 como futura ("se revisan con las especialistas el 03/12" o parecido), **fuera de la línea "Última actualización"**, que es un historial y no se corrige. Si encontrás alguna, actualizala con lo de este prompt y decímelo en el resumen.
- Actualizá la línea "Última actualización": agregá al principio "03/12/2026 (segunda pasada de la verificación funcional, 47 de 47, y ampliación de las observaciones de VF-35 a VF-43; reunión del 03/12 con la Lic. Chávez y el promotor: correcciones a los juegos del 26/11 e historias de las misiones aprobadas, sin cambios nuevos; rama `vf-segunda-pasada`, sin migración); antes, " y dejá el resto como está.
 
## 4. Prompt
 
Guardá este prompt tal cual en `docs/prompts/vf-segunda-pasada.md`.
 
## Al terminar, resumí
 
1. Los cambios en cada archivo, con el texto que quedó en cada lugar.
2. Confirmá que la tabla de la segunda pasada tiene 47 filas completas y ninguna celda vacía.
3. Si encontraste otras menciones desactualizadas (punto 3), cuáles y qué pusiste.
4. No hagas commit: el mensaje sugerido es "Docs: segunda pasada de la verificación funcional (47 de 47) y revisión de juegos del 03/12".
