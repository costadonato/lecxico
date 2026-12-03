# Verificación funcional

Casos definidos por el equipo a partir de los requerimientos funcionales del capítulo de proceso. Se corren a mano en el entorno de prueba (https://lecxico-three.vercel.app) con cuentas de prueba y datos ficticios. Cada pasada registra la fecha, quién la corrió y el resultado (PASA o FALLA), con una observación. Primera pasada: 43 de 43 casos con el resultado esperado (VF-01 a VF-30 el 01/12/2026; VF-31 a VF-43 el 29/11/2026, al integrar S15). Segunda pasada: 47 de 47 casos con el resultado esperado, el 03/12/2026, antes del cierre del desarrollo. VF-44 a VF-47 se corrieron por primera vez en esa pasada.

Cuentas: P1 y P2, profesionales; N1, niño de sala de 5 (pre-lector); N2, niño de 2.º grado (primeros lectores). El tutor usa la cuenta del niño. Antes de VF-12, N2 tiene que estar vinculado con P1 (invitación aceptada como en VF-08).

## Limitaciones del entorno de prueba

- La confirmación del correo está desactivada en Supabase, porque en el plan que se usa Supabase solo envía correos a los miembros del proyecto. Por eso las cuentas quedan confirmadas al crearse. En producción hay que activarla: el informe del tutor (RF-27) solo se envía a un correo verificado.
- Los correos de recuperación de contraseña y del informe del tutor solo llegan a los correos de los miembros del proyecto.
- El acceso con Google está en modo de prueba: solo admite los correos cargados como usuarios de prueba.

| ID | RF | Cuenta | Pasos | Resultado esperado | Fecha | Quién | Resultado | Observaciones |
| --- | --- | --- | --- | --- | --- | --- | --- | --- |
| VF-01 | RF-01 | P1 | Registrarse con correo y contraseña sin marcar el compromiso; después, marcándolo | Sin el compromiso no deja continuar; con él se crea la cuenta y pide confirmar el correo | 01/12/2026 | Camila | PASA | Sin aceptar el compromiso no registra el usuario y muestra un aviso. No pide confirmar el correo: en el entorno de prueba la confirmación está desactivada, porque Supabase solo envía correos a los miembros del proyecto. |
| VF-02 | RF-01 | P2 | Registrarse con Google | Antes de entrar pide completar el perfil y aceptar el compromiso | 01/12/2026 | Camila | PASA | Permite registrarse con Google y lleva a una pantalla para completar el nombre, el nombre de usuario y aceptar el compromiso. El acceso con Google está en modo de prueba: solo admite los correos cargados como usuarios de prueba en Google Auth Platform. |
| VF-03 | RF-02 | N1 | Crear la cuenta del niño con el correo del tutor, contraseña y etapa escolar, primero sin aceptar los Términos y Condiciones y la Política de Privacidad (el consentimiento) y después aceptándolos | Sin aceptarlos no se crea; aceptándolos, se crea | 01/12/2026 | Camila | PASA | Sin el consentimiento bloquea el registro y muestra un aviso; al marcar la casilla, se crea la cuenta. |
| VF-04 | RF-03 | P1 | Iniciar sesión con la contraseña correcta y con una incorrecta | Con la correcta entra al inicio de su rol; con la incorrecta muestra un error | 01/12/2026 | Camila | PASA | Con la contraseña incorrecta no inicia sesión y muestra un aviso; con la correcta, inicia sesión. |
| VF-05 | RF-03 | P1 | Pedir la recuperación de contraseña, seguir el enlace del correo y fijar una nueva | Llega el correo, el enlace abre la página para restablecer y la nueva contraseña funciona | 01/12/2026 | Camila | PASA | El correo llega y el enlace permite restablecer la contraseña; la nueva funciona. En el entorno de prueba, Supabase solo envía estos correos a los miembros del proyecto. |
| VF-06 | RF-04 | Nueva | Registrar una cuenta con un nombre de usuario ya usado | El formulario avisa que ese nombre de usuario ya está en uso | 01/12/2026 | Camila | PASA | Bloquea la creación y avisa que el nombre de usuario ya está en uso. |
| VF-07 | RF-07 | P1, N1 | P1 invita a N1 por su nombre de usuario exacto; después intenta con una parte del nombre | Con el nombre exacto queda una invitación pendiente; con una parte no encuentra a nadie | 01/12/2026 | Camila | PASA | Con el nombre incompleto avisa que el usuario no existe; con el exacto envía la invitación, que aparece pendiente en la campana. |
| VF-08 | RF-08 | N1 | Ver la invitación de P1 y aceptarla con la contraseña del tutor, eligiendo no compartir lo registrado por otros profesionales | La invitación muestra quién invita y qué verá; el vínculo queda activo y P1 ve a N1 en su lista | 01/12/2026 | Camila | PASA | La invitación muestra los datos del profesional; al aceptarla pide la contraseña. El vínculo queda activo y el detalle del niño le avisa al profesional que no se compartió el historial. |
| VF-09 | RF-08 | P2, N2 | P2 invita a N2; N2 la rechaza con la contraseña del tutor | P2 no ve a N2 | 01/12/2026 | Camila | PASA | Al rechazar la invitación pide la contraseña y no confirma el rechazo hasta que es la correcta. |
| VF-10 | RF-09 | P2, N1 | P2 invita a N1 y cancela la invitación antes de que la acepte | N1 deja de ver la invitación | 01/12/2026 | Camila | PASA | La invitación aparece en la campana del niño y desaparece cuando el profesional la cancela. |
| VF-11 | RF-05 | N1 | En el perfil, cambiar la etapa escolar con una contraseña incorrecta y después con la correcta | Con la incorrecta no cambia nada; con la correcta se aplica | 01/12/2026 | Camila | PASA | Con la contraseña incorrecta bloquea el cambio de etapa; con la correcta lo aplica y muestra un mensaje de éxito. |
| VF-12 | RF-10 | P1 | Tomar la evaluación a N1 (sala de 5) y a un niño de 2.º grado vinculado | A N1 le corresponde el nivel inicial y al de 2.º grado el primario; un niño sin vínculo activo no aparece para evaluar | 01/12/2026 | Camila | PASA | "Tomar evaluación" lleva a N1 a /test/inicial y a N2 a /test/primaria. Ningún niño sin vínculo aparece en la lista. |
| VF-13 | RF-11 | P1, N1 | Completar la evaluación de N1 | Cinco bloques en orden, con denominación rápida al final | 01/12/2026 | Camila | PASA | Los 5 bloques, con denominación rápida al final. |
| VF-14 | RF-12 | P1 | Completar la evaluación de un niño de primeros lectores | Nueve bloques en orden, con denominación rápida al final | 01/12/2026 | Camila | PASA | Los 9 bloques, con denominación rápida al final. |
| VF-15 | RF-13 | P1 | Abrir el detalle de la evaluación de VF-13 | Cada bloque muestra aciertos sobre total, que coinciden con lo respondido | 01/12/2026 | Camila | PASA | Cada bloque muestra su resultado y la franja en la que cae. |
| VF-16 | RF-14 | P1 | En denominación rápida, completar la serie y cargar errores | Se mide el tiempo y se guardan los errores; el bloque no entra en el porcentaje general | 01/12/2026 | Camila | PASA | Mide el tiempo y guarda los errores. |
| VF-17 | RF-15 | P1 | Abrir el entrenamiento en consulta de N1 y después el de N2 | Cada bloque del nivel de cada niño tiene al menos un juego, y cada juego tiene tres grados | 01/12/2026 | Camila | PASA | Cada bloque tiene su juego, con 3 grados de dificultad. |
| VF-18 | RF-16 | N1 | Jugar el grado 1 de un juego con menos de 80 % de aciertos y después con 80 % o más | Con menos de 80 % el grado 2 sigue bloqueado; con 80 % o más se habilita | 01/12/2026 | Camila | PASA | Con Detective de sonidos: con menos del 80 % el grado 2 sigue bloqueado; con más del 80 %, se desbloquea. |
| VF-19 | RF-17 | N1 | Desde la cuenta del niño, jugar un juego en la práctica en casa | La partida se registra como práctica; el niño no ve resultados de evaluaciones | 01/12/2026 | Camila | PASA | La partida queda registrada como práctica; el perfil del niño no muestra resultados. |
| VF-20 | RF-18 | P1 | Abrir el entrenamiento de N1 en modo en consulta y jugar una partida | La partida se registra como consulta | 01/12/2026 | Camila | PASA | Partida de Nombrá rápido registrada como consulta. |
| VF-21 | RF-20 | P1 | Ver el historial de partidas de N1 | Aparecen las partidas de VF-19 y VF-20, cada una con su origen | 01/12/2026 | Camila | PASA | La partida de VF-19 figura como práctica en casa y la de VF-20, como consulta. |
| VF-22 | RF-21 | N1 | En un juego, responder una vez bien y una vez mal | Lex y Lumo responden a cada intento | 01/12/2026 | Camila | PASA | Responden a cada intento: con la respuesta correcta, "¡Excelente!"; con la incorrecta, indican cuál era la correcta. |
| VF-23 | RF-22 | P1 | Abrir la última evaluación de un niño de primeros lectores | Cada bloque muestra su franja o "Sin franja de referencia" | 01/12/2026 | Camila | PASA | Los bloques, en el orden de la evaluación, cada uno con su franja o "Sin franja de referencia". |
| VF-24 | RF-23 | P1 | Abrir el detalle de N2, sección "Franjas y recomendación" | Aparecen los bloques en "intermedio" y "a observar", en el orden del test, con sus juegos | 01/12/2026 | Camila | PASA | Cada bloque con su franja y un juego recomendado. |
| VF-25 | RF-24 | P1 | Abrir el detalle de N1 | Muestra el historial de evaluaciones y de entrenamientos | 01/12/2026 | Camila | PASA | Se ven el historial de evaluaciones y el de entrenamientos. |
| VF-26 | RF-28 | N1 | Abrir el perfil desde la cuenta del niño | No muestra resultados de evaluaciones ni progreso del entrenamiento | 01/12/2026 | Camila | PASA | Solo se ven los datos del perfil, sin resultados. |
| VF-27 | RF-30 | P2, N1 | P2 invita a N1 y el tutor acepta sin compartir lo registrado por otros profesionales; después el tutor da de baja ese vínculo, P2 invita de nuevo y el tutor acepta compartiendo | Sin compartir, P2 no ve las evaluaciones que tomó P1; compartiendo, sí | 01/12/2026 | Camila | PASA | Sin compartir, P2 no ve las evaluaciones de P1; en el segundo intento, compartiendo, sí. |
| VF-28 | RF-09, RF-29 | N1, P1 | El tutor da de baja el vínculo con P1, con su contraseña | P1 deja de ver a N1 y no accede a su detalle ni a las evaluaciones que tomó | 01/12/2026 | Camila | PASA | P1 desaparece de los profesionales de N1 y pierde el acceso a N1. |
| VF-29 | RF-06 | Niño de prueba | El tutor elimina la cuenta con su contraseña | La cuenta no puede iniciar sesión y el niño desaparece de la lista de sus profesionales | 01/12/2026 | Camila | PASA | Con un niño de prueba vinculado: al eliminar la cuenta se cierra la sesión y no se puede volver a ingresar con ese correo. |
| VF-30 | RNF-07 | P1 | Repetir VF-13 y VF-20 en una pantalla de 375 px de ancho | Se completan sin elementos cortados ni desplazamiento horizontal | 01/12/2026 | Camila | PASA | En 375 px, sin elementos cortados ni desplazamiento horizontal. |
| VF-31 | RF-19 | P1, N2 | Desde "Mis tareas", asignar a N2 una tarea con 3 juegos de distinto grado, letra minúscula, desde hoy y fecha límite en 7 días | La tarea aparece "En curso" en "Mis tareas" y en el detalle de N2; N2 la ve en "Mis tareas" con la fecha límite y el nombre de P1 | 29/11/2026 | Camila | PASA | La tarea queda en curso. N2 la ve en "Mis tareas", con la fecha límite y el profesional. |
| VF-32 | RF-19 | P1 | Armar una tarea para N1 (pre-lector) | Solo se ofrecen juegos de nivel inicial, sin Nombrá rápido; la fecha límite no admite el día de hoy | 29/11/2026 | Camila | PASA | Solo juegos del nivel inicial; la fecha límite no admite el día de hoy. |
| VF-33 | RF-19 | N2, P1 | N2 juega los juegos de la tarea de VF-31 | Se juega sin el switch "A a" y en minúscula; cada juego jugado queda con "¡Hecho!"; al completar, la tarea desaparece para N2, P1 la ve "Hecha" y las partidas figuran en el historial con origen tarea | 29/11/2026 | Camila | PASA | Al terminar la tarea, desaparece para el niño y P1 la ve "Hecha". |
| VF-34 | RF-19 | P1, N2 | Asignar una tarea que empieza mañana | N2 no la ve; P1 la ve "Programada" | 29/11/2026 | Camila | PASA | N2 todavía no la ve; P1 la ve "Programada". |
| VF-35 | RF-19 | P1, N2 | Con una tarea sin terminar cuya fecha límite ya pasó (fecha cambiada en el SQL Editor): primero sin aceptar entregas fuera de término y después aceptándolas | Sin aceptarlas: P1 la ve "Vencida" y no puede cancelarla; N2 no la ve. Aceptándolas: P1 la ve "Atrasada"; N2 puede terminarla y queda "Hecha fuera de término" | 29/11/2026 | Camila | PASA | Si la tarea no acepta entregas fuera de término, al vencerse la fecha de entrega, a P1 le aparece "vencida", desaparece en la pantalla de N2. Cuando sí se aceptan entregas fuera de término, a P1 le aparece "atrasada"; para el niño sigue habilitada. |
| VF-36 | RF-19 | P1, N2 | Cancelar una tarea en curso en la que N2 ya jugó un juego | La tarea desaparece para los dos; la partida jugada sigue en el historial | 29/11/2026 | Camila | PASA | Al cancelar, la tarea desaparece de los dos perfiles, en el historial del niño aparece lo avanzado. |
| VF-37 | RF-30 | P2, N2 | Con P2 vinculado a N2, ver el detalle de N2 sin y con el historial compartido | Sin compartir, P2 no ve las tareas de P1; compartiendo, las ve con "Asignada por" y sin poder cancelarlas | 29/11/2026 | Camila | PASA | P2 no ve el historial relacionado a P1 sin permiso. Con el historial compartido, P2 puede ver todo. |
| VF-38 | RF-23 | P1 | En "Franjas y recomendación" de N2, usar "Asignar como tarea" y "Jugar en consulta" en un juego principal | "Asignar como tarea" abre el armado con ese juego elegido; "Jugar en consulta" abre el juego; Nombrá rápido solo ofrece "Jugar en consulta" | 29/11/2026 | Camila | PASA | Desde "franjas y recomendación", "asignar como tarea" redirige a la pantalla de tareas, con el niño y juego elegidos. "Jugar en consulta" abre el juego con el niño ya elegido. Para "Nombrá rápido" sólo se ofrece jugar en consulta. |
| VF-39 | RNF-07 | P1, N2 | Repetir VF-31 y abrir "Mis tareas" de N2 en una pantalla de 375 px | Se completan sin elementos cortados ni desplazamiento horizontal | 29/11/2026 | Camila | PASA | El responsive es correcto: no se cortan elementos ni se desplazan. |
| VF-40 | RF-17 | N1 | En Entrenamiento, empezar una de las misiones de Lex y Lumo y completarla | Se ven 3 misiones del nivel inicial; la misión muestra la historia, los 3 desafíos en orden en el grado habilitado de cada juego y el festejo final, sin aciertos; las partidas figuran en el historial de P1 como "Práctica · Misión" | 29/11/2026 | Camila | PASA | Misión completada con cada juego individual en su grado de dificultad correspondiente. En el historial se ve la partida como una práctica de misión. |
| VF-41 | RF-17 | N2 | Salir de una misión genérica después del primer desafío y volver a entrar | Pide confirmación; la partida jugada queda en el historial; la misión empieza de nuevo | 29/11/2026 | Camila | PASA | Se pide la confirmación para salir y no se guarda el punto en que se quedó, solo los resultados de lo jugado. |
| VF-42 | RF-19 | P1, N2 | P1 arma una misión de Lex y Lumo para N2 con 3 juegos; N2 juega el primer desafío, sale y vuelve | El armado exige 3 juegos distintos; N2 la ve en "Mis tareas" como misión con los desafíos en orden y la retoma desde el segundo; al terminar el tercero ve el festejo y P1 la ve "Hecha" | 29/11/2026 | Camila | PASA | A P1 se le exigen los 3 juegos distintos. Si N2 la empieza, sale y vuelve a entrar se guarda su progreso. |
| VF-43 | RF-16 | N2 | Jugar un desafío de una misión con 80 % o más en un grado todavía no superado en la práctica | El grado siguiente del juego sigue bloqueado | 29/11/2026 | Camila | PASA | Se juega una misión con N2, contesta todo correcto, los juegos individuales por fuera de la misión siguen en el mismo nivel. |
| VF-44 | RF-25 | P1 | Abrir "Seguimiento" en el detalle de N2, con al menos dos evaluaciones y partidas jugadas | Se ven la evolución por bloque, con la franja de cada evaluación, y las partidas por semana y por juego; "Ver datos en tabla" muestra los mismos valores | — | — | — | Caso nuevo: se corrió por primera vez en la segunda pasada (03/12/2026). |
| VF-45 | RF-26 | P1 | En el detalle de N2, "Generar informe", elegir el período y descargar el PDF | El PDF tiene los datos del niño, las evaluaciones del período con sus franjas, la recomendación y el entrenamiento | — | — | — | Caso nuevo: se corrió por primera vez en la segunda pasada (03/12/2026). |
| VF-46 | RF-27 | N2 | En el perfil, "Pedir informe" con la contraseña del tutor; abrir el enlace del correo con la sesión del niño y después sin sesión | Llega el correo con un enlace; con la sesión del niño se descarga el PDF; sin sesión, no | — | — | — | Caso nuevo: se corrió por primera vez en la segunda pasada (03/12/2026). |
| VF-47 | PB-59 | Profesional sin niños | En "Entrenar" y en "Evaluación", usar "Probar…", elegir una etapa escolar, jugar un juego y completar la evaluación de prueba | Se juega y se completa como con un niño, y no se guarda nada: no aparece ninguna partida ni evaluación nueva | — | — | — | Caso nuevo: se corrió por primera vez en la segunda pasada (03/12/2026). |

VF-47 verifica el modo prueba (PB-59), que no corresponde a un requerimiento funcional de la propuesta: por eso su columna RF lleva el ítem del backlog.

Para VF-46, el correo de N2 tiene que ser de un miembro del proyecto de Supabase (ver las limitaciones del entorno).

## Segunda pasada — 03/12/2026

| ID | Fecha | Quién | Resultado | Observaciones |
| --- | --- | --- | --- | --- |
| VF-01 | 03/12/2026 | Camila | PASA | Sin cambios con respecto a la primera pasada. |
| VF-02 | 03/12/2026 | Camila | PASA | Sin cambios con respecto a la primera pasada. |
| VF-03 | 03/12/2026 | Camila | PASA | Sin cambios con respecto a la primera pasada. |
| VF-04 | 03/12/2026 | Camila | PASA | Sin cambios con respecto a la primera pasada. |
| VF-05 | 03/12/2026 | Camila | PASA | Sin cambios con respecto a la primera pasada. |
| VF-06 | 03/12/2026 | Camila | PASA | Sin cambios con respecto a la primera pasada. |
| VF-07 | 03/12/2026 | Camila | PASA | Sin cambios con respecto a la primera pasada. |
| VF-08 | 03/12/2026 | Camila | PASA | Sin cambios con respecto a la primera pasada. |
| VF-09 | 03/12/2026 | Camila | PASA | Sin cambios con respecto a la primera pasada. |
| VF-10 | 03/12/2026 | Camila | PASA | Sin cambios con respecto a la primera pasada. |
| VF-11 | 03/12/2026 | Camila | PASA | Sin cambios con respecto a la primera pasada. |
| VF-12 | 03/12/2026 | Camila | PASA | Sin cambios con respecto a la primera pasada. |
| VF-13 | 03/12/2026 | Camila | PASA | Sin cambios con respecto a la primera pasada. |
| VF-14 | 03/12/2026 | Camila | PASA | Sin cambios con respecto a la primera pasada. |
| VF-15 | 03/12/2026 | Camila | PASA | Sin cambios con respecto a la primera pasada. |
| VF-16 | 03/12/2026 | Camila | PASA | Sin cambios con respecto a la primera pasada. |
| VF-17 | 03/12/2026 | Camila | PASA | Sin cambios con respecto a la primera pasada. |
| VF-18 | 03/12/2026 | Camila | PASA | Sin cambios con respecto a la primera pasada. |
| VF-19 | 03/12/2026 | Camila | PASA | Sin cambios con respecto a la primera pasada. |
| VF-20 | 03/12/2026 | Camila | PASA | Sin cambios con respecto a la primera pasada. |
| VF-21 | 03/12/2026 | Camila | PASA | Sin cambios con respecto a la primera pasada. |
| VF-22 | 03/12/2026 | Camila | PASA | Sin cambios con respecto a la primera pasada. |
| VF-23 | 03/12/2026 | Camila | PASA | Sin cambios con respecto a la primera pasada. |
| VF-24 | 03/12/2026 | Camila | PASA | Sin cambios con respecto a la primera pasada. |
| VF-25 | 03/12/2026 | Camila | PASA | Sin cambios con respecto a la primera pasada. |
| VF-26 | 03/12/2026 | Camila | PASA | Sin cambios con respecto a la primera pasada. |
| VF-27 | 03/12/2026 | Camila | PASA | Sin cambios con respecto a la primera pasada. |
| VF-28 | 03/12/2026 | Camila | PASA | Sin cambios con respecto a la primera pasada. |
| VF-29 | 03/12/2026 | Camila | PASA | Sin cambios con respecto a la primera pasada. |
| VF-30 | 03/12/2026 | Camila | PASA | Sin cambios con respecto a la primera pasada. |
| VF-31 | 03/12/2026 | Camila | PASA | Sin cambios con respecto a la primera pasada. |
| VF-32 | 03/12/2026 | Camila | PASA | Sin cambios con respecto a la primera pasada. |
| VF-33 | 03/12/2026 | Camila | PASA | Sin cambios con respecto a la primera pasada. |
| VF-34 | 03/12/2026 | Camila | PASA | Sin cambios con respecto a la primera pasada. |
| VF-35 | 03/12/2026 | Camila | PASA | Sin cambios con respecto a la primera pasada. |
| VF-36 | 03/12/2026 | Camila | PASA | Sin cambios con respecto a la primera pasada. |
| VF-37 | 03/12/2026 | Camila | PASA | Sin cambios con respecto a la primera pasada. |
| VF-38 | 03/12/2026 | Camila | PASA | Sin cambios con respecto a la primera pasada. |
| VF-39 | 03/12/2026 | Camila | PASA | Sin cambios con respecto a la primera pasada. |
| VF-40 | 03/12/2026 | Camila | PASA | Sin cambios con respecto a la primera pasada. |
| VF-41 | 03/12/2026 | Camila | PASA | Sin cambios con respecto a la primera pasada. |
| VF-42 | 03/12/2026 | Camila | PASA | Sin cambios con respecto a la primera pasada. |
| VF-43 | 03/12/2026 | Camila | PASA | Sin cambios con respecto a la primera pasada. |
| VF-44 | 03/12/2026 | Camila | PASA | Se muestran gráficos correspondientes a la evolución de cada bloque de la evaluación. Se muestra la opción de ver la tabla. |
| VF-45 | 03/12/2026 | Camila | PASA | Se descarga un PDF con el informe de los datos pedidos por el profesional. |
| VF-46 | 03/12/2026 | Camila | PASA | Se solicita el informe, la app pide la contraseña y se recibe un mail que lleva a la descarga del informe en la plataforma. |
| VF-47 | 03/12/2026 | Camila | PASA | Permite probar juegos y la evaluación en distintos niveles sin seleccionar ningún niño. Avisa que no se guardarán las partidas. |

Resultado: 47 de 47 casos con el resultado esperado.
