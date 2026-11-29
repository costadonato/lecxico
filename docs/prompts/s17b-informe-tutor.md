# S17b — Informe a pedido del tutor

**Tarjeta de Trello:** https://trello.com/c/pUKA5i0N · **Rama:** `s17-informes` (la misma de S17a: un solo PR para S17) · **Migración:** 0010 (la 0009 es de S15, tareas)

## Contexto

La propuesta V8 fija estas reglas para el tutor:
- accede a la información del niño mediante un **informe a pedido**, sin franjas ni recomendación;
- el pedido queda **registrado**;
- el informe se envía **solo al correo verificado** de la cuenta, como **enlace con acceso autenticado y vencimiento**, nunca como adjunto;
- **cada acceso queda registrado** (Ley 25.326, art. 9).

Decisiones del 16/11 y del 26/11:
- el correo sale de una **cuenta de Gmail del proyecto, con contraseña de aplicación**, desde el servidor de Next.js;
- el tutor **no elige nada** al pedirlo: siempre todo el historial, para no confundirlo;
- el informe se descarga en PDF con el **mismo generador de S17a**, variante `"tutor"`.

Antes de empezar, leé:
- `CLAUDE.md` y `docs/estado-proyecto.md`;
- `lib/tutor/` (`acciones.ts`, `verificar-contrasena.ts` y `errores.ts`) y `components/tutor/dialogo-contrasena-tutor.tsx`;
- `lib/supabase/admin.ts` (cliente `service_role`);
- `lib/auth/rutas.ts` y el middleware;
- `supabase/tests/README.md` y la migración 0005, para seguir su estilo;
- lo que dejó S17a en `lib/informes/` y `components/informes/pdf/`.

## Numeración de migraciones y coordinación con S15 (Camila)

Hubo un cambio de numeración el 28/11:

| Migración | Slice |
|---|---|
| **0009** (`0009_s15_tareas.sql`) | S15, tareas para el hogar, de Camila, en la rama `s15-tareas` |
| **0010** (`0010_s17_informe_tutor.sql`) | S17, este slice |

En Supabase, la 0010 se aplica **después** de la 0009.

**Lo que agrega la 0009 y le importa a S17:**
- **Columnas nuevas en `entrenamiento_tarea`:** `fecha_desde`, `fecha_limite` (`date`), `letra` y `acepta_tardias`.
- **Función `hoy_ar()`:** la fecha de hoy en Argentina.
- **RLS:** el niño ya no lee las tareas que todavía no empezaron.
- **`lib/tareas/`** con `estadoTarea` y `avanceTarea`: los estados que ve el profesional.

**Si la 0009 todavía no está en esta rama:**
- **Migración:** la 0010 no puede depender de la 0009. Las tablas de este slice no tocan tareas, así que no hace falta.
- **Foto del tutor:**
  - lee `entrenamiento_tarea` con `select("*")` y sus ítems, así trae las columnas nuevas cuando existan;
  - el modelo trata `fecha_desde`, `fecha_limite` y `acepta_tardias` como **opcionales**: si están, el PDF muestra "Para hacer hasta dd/mm/aaaa"; si no, solo la fecha de asignación y si está hecha;
  - **no uses `tareas_del_nino()`**, que devuelve solo lo que el niño puede hacer hoy. La foto va por `service_role`, con todas las tareas.
- **Pruebas SQL de la 0010:** no crean tareas. Si alguna lo necesitara, insertá como superusuario las columnas que existan.

**Para no chocar con la rama de Camila en `docs/estado-proyecto.md`:**
- No edites la **fila de S17** ni la **tabla de migraciones**.
- Lo de S17 va en una sección propia: "S17 — notas de implementación".
- La fila se actualiza cuando S15 esté en main.

## Ajuste visual pendiente de S17a

- En las acciones del encabezado de `/ninos/[id]` (`AccionesEncabezado`), "Entrenar en consulta" pasa al estilo rojo por defecto del `Button`: sacale `variant="secondary"`, como "Tomar evaluación".
- "Generar informe" queda en amarillo (`secondary`) y "Dar de baja" sigue en `outline`.
- Revisá que en 375 px los botones sigan entrando bien.

## Matriz PA

- Sumá a `docs/matriz-pa.md` los escenarios de este slice: el informe del tutor solo lo pide el tutor con contraseña, la foto no la lee nadie desde el cliente, y el enlace se abre solo con la sesión de ese niño y antes de vencer.
- Usá la numeración que ya prevé la matriz (PA-03d y PA-04, si corresponde).

## Flujo

1. **El pedido.** En la página del niño (donde están hoy las acciones del tutor, en `/perfil`), un bloque "Informe para el tutor" con:
   - el texto "Recibí por correo un informe con las evaluaciones y los entrenamientos de [nombre]. El enlace vence a los 7 días.";
   - el botón **"Pedir informe"**, que abre `DialogoContrasenaTutor`.
2. **La acción del servidor `pedirInformeTutor({ password })`** va con `conContrasenaTutor`, como las demás acciones del tutor. El id del niño sale **siempre de la sesión**.
   1. **Límite:** como máximo **3 pedidos por día** por niño. Lo controla `informe_tutor_registrar` en la base. Si se pasa, muestra "Ya pediste 3 informes hoy. Probá mañana."
   2. **Correo verificado:** el destino es el correo de la cuenta y tiene que estar verificado (`email_confirmed_at`). Si no lo está, la acción no sigue y muestra un error claro.
   3. **Foto de los datos:** con el cliente `service_role` arma la foto de ese momento:
      - datos del niño;
      - **todas** las evaluaciones con sus bloques: aciertos, total, y tiempo y errores de denominación rápida;
      - **todas** las partidas;
      - las tareas con su estado;
      - el nombre de cada profesional que registró algo.
      - **Sin franjas, bandas ni recomendación**: no se calculan ni se guardan.
   4. **Enlace:**
      - genera un token aleatorio de 32 bytes (`crypto.randomBytes`) en base64url;
      - guarda **solo su hash SHA-256**;
      - registra el pedido con `informe_tutor_registrar`, que guarda la foto y fija el vencimiento a los 7 días.
   5. **Correo:** lo manda con `nodemailer` por SMTP de Gmail, con el enlace `${URL_APP}/informe/${token}`.
      - Si el envío falla, guarda el error en el pedido y devuelve "No pudimos enviar el correo. Probá de nuevo en unos minutos."
   6. **Al terminar bien:** "Te enviamos el informe a d•••@gmail.com. El enlace vence el dd/mm/aaaa." El correo va enmascarado. Debajo, la fecha del último pedido.
3. **El correo:**
   - **Asunto:** "Informe de [Nombre] en Lecxico".
   - **Contenido:** saludo, qué es, el botón o enlace "Ver el informe", la fecha de vencimiento, "Para abrirlo vas a tener que iniciar sesión con la cuenta de [Nombre]", "Si no pediste este informe, cambiá la contraseña de la cuenta" y "No respondas este correo".
   - **Formato:** HTML simple con estilos en línea, con su versión de texto plano. Sin datos del niño más allá del nombre: **nada de resultados en el correo**.
   - **Código:** el armado del correo es una función pura con pruebas (`lib/informes/correo.ts`).
4. **La página `/informe/[token]`:**
   - **Ruta protegida:** sumala a `RUTAS_PROTEGIDAS`. Sin sesión, va al login y vuelve con `next`.
   - **Pantalla mínima,** con el estilo del lado del niño y del tutor: Lex, el nombre del niño y el botón **"Descargar informe (PDF)"**.
   - **Al tocar el botón,** la acción del servidor `abrirInformeTutor(token)`:
     1. calcula el hash del token;
     2. llama a `informe_tutor_abrir` con ese hash y el id del usuario de la sesión, que verifica que el pedido exista, sea de ese niño y no esté vencido;
     3. **registra el acceso** en `informe_tutor_acceso` (lo hace la misma función);
     4. devuelve la foto.

     El cliente arma el modelo con `construirInforme(…, "tutor")` y descarga el PDF con los componentes de S17a.
   - **Errores, sin revelar si el pedido existe:**
     - enlace vencido o inexistente: "Este enlace ya no es válido. Pedí un informe nuevo desde el perfil.";
     - otra cuenta: "Este enlace no corresponde a esta cuenta."
5. **El PDF del tutor:**
   - **Título:** "Informe de evaluaciones y entrenamiento".
   - **Lenguaje simple:**
     - "Evaluaciones": fecha, nivel y, por bloque, "respondió bien X de Y"; en denominación rápida, tiempo y errores;
     - "Entrenamiento": por juego, el grado alcanzado y cuántas veces jugó, separado en consulta, tareas y en casa;
     - "Tareas": cuáles y cuándo se hicieron.
   - **Sin franjas, bandas, recomendación ni observaciones.**
   - **Siempre va** la aclaración "Este informe no es un diagnóstico. Si tenés dudas sobre los resultados, consultá con el profesional que acompaña a [Nombre]." y el pie "Lecxico · Confidencial · Página N de M".

## Migración 0010: ya viene hecha (no la reescribas)

Vienen en el zip de este slice, escritas y probadas en un Postgres local, con 40 escenarios en verde. Junto con ellas siguen pasando las pruebas de la 0005 a la 0008. Revisalas, pero no cambies su contenido salvo para corregir un error real, y avisá si lo hacés.

- **`supabase/migrations/0010_s17_informe_tutor.sql`:**
  - **`informe_tutor`:** el pedido, con `token_hash` (SHA-256 en hex, 64 caracteres), `correo`, `datos` (la foto), `pedido_at`, `vence_at` (por defecto, a los 7 días), `enviado_at` y `error_envio`.
  - **`informe_tutor_acceso`:** cada apertura.
  - **RLS activada sin políticas, sin permisos para `anon` ni `authenticated`:** solo `service_role`.
  - **`informe_tutor_registrar(p_nino, p_token_hash, p_correo, p_datos)`:** registra el pedido con el **límite de 3 por día** (hora de Argentina) y un bloqueo por niño para pedidos simultáneos. Devuelve `{ informe, vence_at }`. Errores:
    - `"Límite de pedidos del día alcanzado."`;
    - `"El niño no existe."`;
    - violaciones de `check` o `unique`, si el token o los datos son inválidos.
  - **`informe_tutor_abrir(p_token_hash, p_usuario)`:** si el pedido existe, es de ese usuario y no venció, **registra el acceso** y devuelve `{ informe, pedido_at, vence_at, datos }`. Si no, lanza siempre `"Enlace no válido."`, sin decir por qué.
  - **Las dos funciones** las ejecuta **solo `service_role`**.
- **`supabase/tests/0010_informe_tutor.sql`:** 40 escenarios, PA-03d y PA-04. Sumalo a la tabla de `supabase/tests/README.md`.

**Cómo se usa desde el código:**
- **El límite y la validación del enlace viven en la base:** no los dupliques en TypeScript.
- **`pedirInformeTutor`** llama a `createAdminClient().rpc("informe_tutor_registrar", …)` y traduce sus errores a mensajes para el usuario, en `lib/tutor/errores.ts` o en `lib/informes/`.
- **`abrirInformeTutor`** llama a `rpc("informe_tutor_abrir", { p_token_hash, p_usuario: <id de la sesión> })`. Cualquier error se muestra como "Este enlace ya no es válido. Pedí un informe nuevo desde el perfil."
  - **El mensaje "Este enlace no corresponde a esta cuenta"** del flujo de abajo queda **reemplazado** por ese mismo mensaje genérico: la base no distingue el motivo, a propósito.
- **Si el correo falla después de registrar el pedido,** guardá `error_envio` con un `update` por `service_role`. Si sale bien, guardá `enviado_at`.
- **Base:** no corras la migración contra Supabase. La aplica Donato en el SQL Editor, **después de la 0009**.

## Configuración

- **Variables nuevas** (sumalas a `.env.example` sin valores):
  - `GMAIL_USER` y `GMAIL_APP_PASSWORD`: solo del servidor, **nunca** con `NEXT_PUBLIC_` ni en git;
  - `URL_APP`: base para el enlace, por ejemplo `https://lecxico-three.vercel.app`. En desarrollo, `http://localhost:3000`.
- **Si falta alguna variable,** la acción devuelve un error claro y lo registra en el servidor sin mostrar valores.
- **En `docs/estado-proyecto.md`,** anotá los pasos para crear la contraseña de aplicación de Gmail (verificación en dos pasos → Contraseñas de aplicación) y para cargar las variables en Vercel.
- **Dependencia:** instalá `nodemailer` y sus tipos con `--legacy-peer-deps`. Las acciones que lo usan corren en el runtime de Node, no en Edge.

## Textos legales

- **Consentimiento informado** del tutor, al crear la cuenta del niño:
  - revisá que diga que el tutor accede a la información mediante un informe a pedido que recibe por correo como enlace con acceso, que vence a los 7 días;
  - si no lo dice, agregalo sin cambiar lo demás.
- **Compromiso de uso responsable del profesional** (`lib/compromiso.ts`): sumá un punto sobre los informes en PDF: tratarlos como confidenciales y compartirlos solo con el tutor o con quien él autorice.

## Pruebas de Vitest

Van en `coverage.include` (90 % de ramas):
- token y hash: el hash es estable y el token no se guarda;
- vencimiento;
- traducción de los errores de `informe_tutor_registrar` e `informe_tutor_abrir` a mensajes para el usuario;
- enmascarado del correo;
- armado del correo;
- foto → modelo tutor, sin campos de franja ni de recomendación;
- validación de la acción con contraseña incorrecta, sin sesión, con otra cuenta y con correo no verificado. Simulá el cliente y `nodemailer`.

## Restricciones

- **Nada de resultados en el correo** ni en la URL. El enlace solo lleva el token.
- **El token no se guarda en texto** en ningún lado: tampoco en los logs.
- Español rioplatense, con voseo. Ningún texto dice "test": se dice "evaluación".
- Comandos de npm, desde cmd y con `--legacy-peer-deps`.
- No hagas commits ni cambies de rama, y no corras migraciones contra Supabase.
- Si necesitás sesión para probar, pedile a Donato que la inicie él. No escribas contraseñas.

## Verificación

- `npm test` y `npm run coverage` pasan con los umbrales.
- `npx tsc --noEmit` sigue en 0 errores.
- `npm run build` pasa.
- Las pruebas SQL pasan sobre todas las migraciones que haya en la rama, hasta la 0010 (`supabase/tests/README.md`).
- **Recorrido manual,** con la 0010 aplicada en un Supabase de prueba y las variables de Gmail en `.env.local`. Si no los tenés, describí qué no pudiste probar.
  1. Pedir el informe con la contraseña mala: error. Con la buena: aviso con el correo enmascarado.
  2. Llega el correo, sin resultados.
  3. El enlace sin sesión lleva al login y vuelve. Con la cuenta del niño, descarga el PDF.
  4. En el PDF del tutor no aparece ninguna franja ni la recomendación.
  5. Con otra cuenta o con el pedido vencido (forzá `vence_at` en la base de prueba), aparece el error genérico.
  6. Cada apertura queda en `informe_tutor_acceso`.
- Actualizá `docs/estado-proyecto.md` con el estado de S17 completo.

## Al terminar

Resumí:
- los archivos creados y modificados;
- la migración y sus escenarios;
- las dependencias nuevas;
- las variables de entorno nuevas;
- las pruebas;
- los errores de `tsc`;
- lo que no pudiste probar;
- cualquier diferencia con este prompt.

No hagas commit.
