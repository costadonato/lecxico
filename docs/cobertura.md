# Cobertura de las pruebas

Lista definida por el equipo. La propuesta nombra cuatro módulos de lógica: cálculo de resultados, franjas, recomendación y desbloqueo.

Qué entra en la medición de cobertura de Vitest (V8) y qué no, con el motivo. La lista de módulos medidos es el `include` de `coverage` en `vitest.config.mts`; si cambia uno, cambia el otro. Umbrales: 80 % de líneas y 90 % de ramas (punto 2 de la Definición de Hecho en `CLAUDE.md`). `npm run coverage` falla si no se alcanzan.

## Los cuatro módulos de la propuesta

| Módulo de la propuesta | Dónde está |
| --- | --- |
| Cálculo de resultados | `lib/test/analisis.ts` y `lib/test/denominacion.ts` |
| Franjas | `lib/test/franjas.ts` |
| Recomendación | `lib/test/franjas.ts` |
| Desbloqueo | En la base: `grados_habilitados` y `guardar_partida` de la migración 0008, probadas con SQL en `supabase/tests/0008_entrenamiento.sql`. La regla del 80 % se aplica solo en la base. El cliente no la calcula: lee el grado habilitado que devuelve la base con `lib/entrenamiento/partidas.ts` (`guardarPartida`, `gradosHabilitados`, `gradoDe`) |

## Módulos medidos

48 módulos.

| Área | Módulo | Qué tiene |
| --- | --- | --- |
| Evaluación | `lib/test/analisis.ts` | Cálculo de resultados: aciertos, porcentajes y totales (sin denominación rápida) |
| Evaluación | `lib/test/denominacion.ts` | Cálculo de resultados de denominación rápida: puntaje por ejercicio, suma del bloque, tiempo y validación de las secuencias |
| Evaluación | `lib/test/denominacion-config.ts` | Cuadrículas fijas de denominación rápida por nivel |
| Evaluación | `lib/test/bloques.ts` | Bloques de cada nivel y nivel según la etapa escolar |
| Evaluación | `lib/test/franjas.ts` | Franjas por bloque y recomendación |
| Cuentas | `lib/auth/perfil.ts` | Perfil del usuario actual y perfil incompleto (recibe el cliente de Supabase) |
| Cuentas | `lib/auth/validaciones.ts` | Validaciones de los formularios de cuenta: nombre de usuario, correo, contraseña y fecha de nacimiento |
| Cuentas | `lib/auth/rutas.ts` | Rutas protegidas y solo para invitados; redirección interna segura |
| Tutor | `lib/tutor/errores.ts` | Resultado y mensajes de las acciones del tutor |
| Tutor | `lib/tutor/etapa.ts` | Cambio de etapa escolar |
| Tutor | `lib/tutor/validaciones.ts` | Validación de los datos que llegan a las acciones del tutor |
| Entrenamiento | `lib/entrenamiento/juegos.ts` | Catálogo de juegos y porcentaje de una partida |
| Entrenamiento | `lib/entrenamiento/bancos.ts` | Acceso tipado a los bancos de contenido |
| Entrenamiento | `lib/entrenamiento/rondas.ts` | Rondas y regla del reintento |
| Entrenamiento | `lib/entrenamiento/presentacion.ts` | Textos y orden en pantalla: grupos por bloque y por franja, frases, orígenes |
| Entrenamiento | `lib/entrenamiento/partidas.ts` | Envoltorios de las funciones de la 0008 (reciben el cliente de Supabase); lectura del grado habilitado |
| Entrenamiento | `lib/entrenamiento/partida.ts` | Armado de una partida |
| Entrenamiento | `lib/entrenamiento/audio.ts` | Reproductor único de audio |
| Entrenamiento | `lib/entrenamiento/memotono.ts` | Memotono: secuencias de una partida |
| Entrenamiento | `lib/entrenamiento/denominacion-entrenamiento.ts` | Nombrá rápido: cuadrículas generadas |
| Entrenamiento | `lib/entrenamiento/tocalo.ts` | ¡Rápido, tocalo!: partida y resultado |
| Entrenamiento | `lib/entrenamiento/seleccion.ts` | Puntaje de los juegos de selección; desde el 02/12, la segunda oportunidad (`pasoSeleccion`, `anotarIntento`) con el puntaje del primer intento |
| Entrenamiento | `lib/entrenamiento/lee.ts` | Leé y descubrí: preguntas de una partida |
| Entrenamiento | `lib/entrenamiento/eco.ts` | Eco de palabras: corrección fonológica |
| Entrenamiento | `lib/entrenamiento/caza.ts` | Caza errores: palabras de la oración y objetivos |
| Entrenamiento | `lib/entrenamiento/memopalabras.ts` | Memopalabras: conjuntos de una partida |
| Entrenamiento | `lib/entrenamiento/ojo-lince.ts` | Ojo de lince: cuadrículas de una partida; desde el 02/12, el límite de tiempo del grado 3 (`limiteOjoLince`, `avisoCuentaRegresiva`, `tiempoOjo`) |
| Entrenamiento | `lib/entrenamiento/detective.ts` | Detective de sonidos con dos palabras (primario, grados 2 y 3; 02/12): pares del banco sin repetir palabras, rondas de la partida y corrección |
| Entrenamiento | `lib/entrenamiento/reloj.ts` | Relojes visibles (02/12): texto m:ss del cronómetro de Leé y descubrí y segundos restantes de la cuenta regresiva de Ojo de lince |
| Entrenamiento | `lib/entrenamiento/lluvia.ts` | Lluvia: plan, reloj y puntaje |
| Entrenamiento | `lib/entrenamiento/misiones.ts` | Misiones de Lex y Lumo (S15b): catálogo de misiones genéricas y marcos, validación del catálogo, marco determinista de una misión propia, desafíos, desafío jugable y el recorrido de la misión (`reducirMision`) |
| Seguimiento | `lib/seguimiento/evaluaciones.ts` | Evolución por bloque para los gráficos |
| Seguimiento | `lib/seguimiento/entrenamiento.ts` | Partidas por semana y por origen, resumen por juego |
| Seguimiento | `lib/seguimiento/datos.ts` | Lectura de los datos del seguimiento (recibe el cliente de Supabase) |
| Tareas | `lib/tareas/tareas.ts` | Tareas para el hogar (S15a): reglas de fechas (las mismas que `crear_tarea`), estado para el profesional, avance, filtros y orden del listado, armado de la lista de juegos y lectura de `tareas_del_nino` |
| Informes | `lib/informes/opciones.ts` | Informe del profesional (S17a): opciones por defecto, evaluaciones elegibles, autoría incluida y validación de las opciones |
| Informes | `lib/informes/periodo.ts` | Período del informe (S17a): rango de cada opción en días de Argentina, día válido y `enRango` |
| Informes | `lib/informes/modelo.ts` | Modelo del informe (`construirInforme`): variante del profesional (con franjas y recomendación si se pide) y del tutor (S17b, sin franjas ni recomendación); nombre del archivo |
| Informes | `lib/informes/tutor.ts` | Informe del tutor (S17b): token del enlace y su hash, enmascarado del correo, configuración del envío y mensajes de error |
| Informes | `lib/informes/correo.ts` | Correo del informe del tutor (S17b): asunto, texto y HTML escapado, sin resultados |
| Informes | `lib/informes/foto.ts` | Foto del informe del tutor (S17b): armado de la foto (sin franjas ni ids), autores y validación de la foto guardada |
| Informes | `lib/informes/acciones-tutor.ts` | Acciones del informe del tutor (S17b): pedir el informe, abrir el enlace y fecha del último pedido (las pruebas reemplazan Supabase y el envío) |
| Inicio | `lib/inicio/actividad.ts` | Actividad reciente del inicio del profesional |
| Interfaz | `lib/personajes.ts` | Personajes y poses de Lex y Lumo |
| Interfaz | `lib/niveles.ts` | Nivel de color de un porcentaje de acierto |
| Interfaz | `lib/movimiento.ts` | Animaciones decorativas con fin (correcciones de accesibilidad, 30/11): `bucleFinito` pasa un bucle infinito a uno que termina antes de los 5 segundos (WCAG 2.2.2) |
| Modo prueba | `lib/prueba.ts` | Modo prueba del profesional (01/12): etapa del query param, etiqueta con la edad, etapas por nivel, rutas del catálogo, del juego y de la evaluación de prueba, acceso a la evaluación según el nivel (`accesoPrueba`, la parte pura de `useAccesoTest`), grados de prueba y recomendación de juegos de la pantalla final |
| Interfaz | `lib/fechas.ts` | Formato de fechas, edad y tiempo relativo; desde S15a, el día en hora de Argentina (`hoyAr`, `diaAr`) y `sumarDias` |

## Archivos de `lib/` que no se miden

| Categoría | Archivos | Motivo |
| --- | --- | --- |
| Acceso a Supabase o al servidor | `lib/supabase/admin.ts`, `client.ts`, `server.ts`; `lib/tutor/acciones.ts`, `verificar-contrasena.ts`; `lib/test/guardar-test.ts`, `ninos-para-test.ts`; `lib/ninos/detalle.ts`; `lib/vinculos.ts`; `lib/tareas/datos.ts` (S15a: envoltorios de `crear_tarea`, `cancelar_tarea`, `tareas_del_nino` y `autores_de_tareas` y lecturas de tareas; las reglas están en la 0009 y se prueban en `supabase/tests/0009_tareas.sql`); `lib/informes/datos.ts` (S17a: lecturas del informe del profesional con el cliente de Supabase), `envio.ts` (S17b: envío del correo por SMTP) y `foto-servidor.ts` (S17b: lectura con `service_role` de la foto del informe del tutor) | Dependen de la base, de la sesión o del servidor de Next.js. Se verifican con las pruebas SQL (`supabase/tests/`) y en la aplicación |
| Hooks de React | `lib/auth/use-nombre-usuario.ts`, `use-perfil-pagina.ts`; `lib/entrenamiento/use-audio.ts`; `lib/hooks/use-voz.ts`; `lib/test/use-acceso-test.ts`, `use-salida-test.tsx` | Necesitan el DOM y un componente montado; las pruebas de Vitest corren en Node |
| Tipos, textos y constantes | `lib/types/database.ts`; `lib/sitio.ts`; `lib/compromiso.ts`; `lib/utils.ts` (envoltorio de librerías) | No tienen lógica propia para probar |
| Datos ficticios | `lib/informes/ejemplo.ts` (S17a: datos de una niña ficticia para las pruebas y para los informes de ejemplo de `docs/evidencias/`) | Son datos de prueba, no lógica |

## Resultado de hoy

`npm run coverage` del 02/12/2026, rama `correcciones-juegos-26-11` (correcciones a los juegos pedidas el 26/11): suma `lib/entrenamiento/detective.ts` y `reloj.ts` y los cambios en `seleccion.ts`, `ojo-lince.ts`, `juegos.ts`, `presentacion.ts` y `partida.ts`:

| Medida | Resultado |
| --- | --- |
| Líneas | 99,94 % (1672/1673) |
| Ramas | 98,14 % (1428/1455) |
| Sentencias | 99,71 % (2111/2117) |
| Funciones | 100 % (676/676) |
| Archivos de prueba | 49 |
| Pruebas | 917 |

Resultados anteriores: 01/12/2026 (`modo-prueba` integrada sobre `main`, con PB-58), líneas 99,93 % (1597/1598), ramas 98,04 % (1354/1381), sentencias 99,7 % (2014/2020), funciones 100 % (653/653), 47 archivos y 876 pruebas; 01/12/2026 (`modo-prueba`, antes de integrar PB-58), líneas 99,93 % (1594/1595), ramas 98,03 % (1348/1375), 47 archivos y 863 pruebas; 01/12/2026 (`pb58-etapa-en-test`), líneas 99,93 % (1571/1572), ramas 98,02 % (1338/1365), 46 archivos y 856 pruebas; 30/11/2026 (`a11y-correcciones`), líneas 99,93 % (1568/1569), ramas 98,01 % (1332/1359), 46 archivos y 843 pruebas; 29/11/2026 (S15, S16 y S17 en `main`), líneas 99,93 % (1557/1558), ramas 97,99 % (1317/1344), 45 archivos y 834 pruebas; 29/11/2026 (S15b), líneas 99,91 % (1156/1157), ramas 98,74 % (947/959), 36 archivos y 693 pruebas; 28/11/2026 (S15a), líneas 99,9 % (1107/1108), ramas 98,67 % (893/905), 35 archivos y 664 pruebas; 27/11/2026, líneas 99,9 % (1002/1003), ramas 98,44 % (758/770), 34 archivos y 618 pruebas.
