# S18 — Primera pasada de la verificación funcional y casos de la segunda
 
**Rama:** `s18-vf-primera-pasada`, creada desde `main` actualizada · **Migración:** ninguna · **Dueña:** Camila
 
## Contexto
 
Leé primero `CLAUDE.md` y `docs/verificacion-funcional.md`.
 
La primera pasada de la verificación funcional ya está hecha a mano en el entorno de prueba: los 43 casos dieron el resultado esperado. Hay que registrarla en `docs/verificacion-funcional.md` y dejar preparados los casos y la tabla de la segunda pasada, que se hace el 04/12.
 
Este cambio es solo de documentación. No toques código, migraciones ni pruebas. No hagas commits, no cambies de rama, no hagas push y no apliques nada en Supabase.
 
## 1. Registrar la primera pasada
 
En la tabla de `docs/verificacion-funcional.md`, completá solo las columnas **Fecha**, **Quién**, **Resultado** y **Observaciones** de VF-01 a VF-43, con los datos de la tabla de abajo. **No cambies** las columnas ID, RF, Cuenta, Pasos ni Resultado esperado. Si una fila no coincide con la de abajo (por ejemplo, otro ID), frená y avisá.
 
- **Quién:** `Camila` en todas.
- **Resultado:** `PASA` en todas.
- **Fecha:** VF-01 a VF-30, `01/12/2026`; VF-31 a VF-43, `29/11/2026` (se probaron al integrar S15).
- **Observaciones:** el texto de la tabla, tal cual. Si una observación tiene un `|`, escapalo para no romper la tabla Markdown.
| ID | Observaciones |
| --- | --- |
| VF-01 | Sin aceptar el compromiso no registra el usuario y muestra un aviso. No pide confirmar el correo: en el entorno de prueba la confirmación está desactivada, porque Supabase solo envía correos a los miembros del proyecto. |
| VF-02 | Permite registrarse con Google y lleva a una pantalla para completar el nombre, el nombre de usuario y aceptar el compromiso. El acceso con Google está en modo de prueba: solo admite los correos cargados como usuarios de prueba en Google Auth Platform. |
| VF-03 | Sin el consentimiento bloquea el registro y muestra un aviso; al marcar la casilla, se crea la cuenta. |
| VF-04 | Con la contraseña incorrecta no inicia sesión y muestra un aviso; con la correcta, inicia sesión. |
| VF-05 | El correo llega y el enlace permite restablecer la contraseña; la nueva funciona. En el entorno de prueba, Supabase solo envía estos correos a los miembros del proyecto. |
| VF-06 | Bloquea la creación y avisa que el nombre de usuario ya está en uso. |
| VF-07 | Con el nombre incompleto avisa que el usuario no existe; con el exacto envía la invitación, que aparece pendiente en la campana. |
| VF-08 | La invitación muestra los datos del profesional; al aceptarla pide la contraseña. El vínculo queda activo y el detalle del niño le avisa al profesional que no se compartió el historial. |
| VF-09 | Al rechazar la invitación pide la contraseña y no confirma el rechazo hasta que es la correcta. |
| VF-10 | La invitación aparece en la campana del niño y desaparece cuando el profesional la cancela. |
| VF-11 | Con la contraseña incorrecta bloquea el cambio de etapa; con la correcta lo aplica y muestra un mensaje de éxito. |
| VF-12 | "Tomar evaluación" lleva a N1 a /test/inicial y a N2 a /test/primaria. Ningún niño sin vínculo aparece en la lista. |
| VF-13 | Los 5 bloques, con denominación rápida al final. |
| VF-14 | Los 9 bloques, con denominación rápida al final. |
| VF-15 | Cada bloque muestra su resultado y la franja en la que cae. |
| VF-16 | Mide el tiempo y guarda los errores. |
| VF-17 | Cada bloque tiene su juego, con 3 grados de dificultad. |
| VF-18 | Con Detective de sonidos: con menos del 80 % el grado 2 sigue bloqueado; con más del 80 %, se desbloquea. |
| VF-19 | La partida queda registrada como práctica; el perfil del niño no muestra resultados. |
| VF-20 | Partida de Nombrá rápido registrada como consulta. |
| VF-21 | La partida de VF-19 figura como práctica en casa y la de VF-20, como consulta. |
| VF-22 | Responden a cada intento: con la respuesta correcta, "¡Excelente!"; con la incorrecta, indican cuál era la correcta. |
| VF-23 | Los bloques, en el orden de la evaluación, cada uno con su franja o "Sin franja de referencia". |
| VF-24 | Cada bloque con su franja y un juego recomendado. |
| VF-25 | Se ven el historial de evaluaciones y el de entrenamientos. |
| VF-26 | Solo se ven los datos del perfil, sin resultados. |
| VF-27 | Sin compartir, P2 no ve las evaluaciones de P1; en el segundo intento, compartiendo, sí. |
| VF-28 | P1 desaparece de los profesionales de N1 y pierde el acceso a N1. |
| VF-29 | Con un niño de prueba vinculado: al eliminar la cuenta se cierra la sesión y no se puede volver a ingresar con ese correo. |
| VF-30 | En 375 px, sin elementos cortados ni desplazamiento horizontal. |
| VF-31 | La tarea queda en curso. N2 la ve en "Mis tareas", con la fecha límite y el profesional. |
| VF-32 | Solo juegos del nivel inicial; la fecha límite no admite el día de hoy. |
| VF-33 | Al terminar la tarea, desaparece para el niño y P1 la ve "Hecha". |
| VF-34 | N2 todavía no la ve; P1 la ve "Programada". |
| VF-35 | Se comportó como dice el resultado esperado. |
| VF-36 | Se comportó como dice el resultado esperado. |
| VF-37 | Se comportó como dice el resultado esperado. |
| VF-38 | Se comportó como dice el resultado esperado. |
| VF-39 | Se comportó como dice el resultado esperado. |
| VF-40 | Se comportó como dice el resultado esperado. |
| VF-41 | Se comportó como dice el resultado esperado. |
| VF-42 | Se comportó como dice el resultado esperado. |
| VF-43 | Se comportó como dice el resultado esperado. |
 
## 2. Texto de arriba de la tabla
 
- Reemplazá "Pasadas previstas: la primera antes del 30/11/2026 y la segunda al cierre del desarrollo (04/12), sumando S15 a S17." por: "Primera pasada: 43 de 43 casos con el resultado esperado (VF-01 a VF-30 el 01/12/2026; VF-31 a VF-43 el 29/11/2026, al integrar S15). Segunda pasada: el 04/12/2026, al cierre del desarrollo, con los 47 casos."
- Debajo de la línea de cuentas, agregá una sección corta, **"Limitaciones del entorno de prueba"**, con tres puntos:
  - La confirmación del correo está desactivada en Supabase, porque en el plan que se usa Supabase solo envía correos a los miembros del proyecto. Por eso las cuentas quedan confirmadas al crearse. En producción hay que activarla: el informe del tutor (RF-27) solo se envía a un correo verificado.
  - Los correos de recuperación de contraseña y del informe del tutor solo llegan a los correos de los miembros del proyecto.
  - El acceso con Google está en modo de prueba: solo admite los correos cargados como usuarios de prueba.
## 3. Casos nuevos para la segunda pasada
 
Hoy los gráficos, los dos informes y el modo prueba no tienen caso propio. Agregá estas cuatro filas al final de la tabla, con Fecha, Quién, Resultado y Observaciones vacíos:
 
| ID | RF | Cuenta | Pasos | Resultado esperado |
| --- | --- | --- | --- | --- |
| VF-44 | RF-25 | P1 | Abrir "Seguimiento" en el detalle de N2, con al menos dos evaluaciones y partidas jugadas | Se ven la evolución por bloque, con la franja de cada evaluación, y las partidas por semana y por juego; "Ver datos en tabla" muestra los mismos valores |
| VF-45 | RF-26 | P1 | En el detalle de N2, "Generar informe", elegir el período y descargar el PDF | El PDF tiene los datos del niño, las evaluaciones del período con sus franjas, la recomendación y el entrenamiento |
| VF-46 | RF-27 | N2 | En el perfil, "Pedir informe" con la contraseña del tutor; abrir el enlace del correo con la sesión del niño y después sin sesión | Llega el correo con un enlace; con la sesión del niño se descarga el PDF; sin sesión, no |
| VF-47 | PB-59 | Profesional sin niños | En "Entrenar" y en "Evaluación", usar "Probar…", elegir una etapa escolar, jugar un juego y completar la evaluación de prueba | Se juega y se completa como con un niño, y no se guarda nada: no aparece ninguna partida ni evaluación nueva |
 
Para VF-46, el correo de N2 tiene que ser de un miembro del proyecto de Supabase (ver las limitaciones del entorno).
 
## 4. Tabla de la segunda pasada
 
Al final del archivo, agregá una sección **"Segunda pasada — 04/12/2026"** con una tabla de las columnas ID, Fecha, Quién, Resultado y Observaciones, una fila por caso, de VF-01 a VF-47, con todo vacío salvo el ID. Así la primera pasada queda registrada tal cual y la segunda se completa aparte.
 
## 5. Otros documentos
 
- **`docs/estado-proyecto.md`:** en la fila de S18, sumá "Primera pasada de la verificación funcional: 43 de 43 (01/12; VF-31 a VF-43 el 29/11)". Sin tocar otras filas.
- **`docs/prompts/vf-primera-pasada.md`:** guardá este prompt tal cual.
## Al terminar, resumí
 
1. Cuántas filas completaste, y si alguna no coincidía.
2. Los cuatro casos nuevos y la tabla de la segunda pasada.
3. Los archivos modificados y creados.
