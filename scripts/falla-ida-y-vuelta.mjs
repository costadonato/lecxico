// =====================================================================
// Lecxico · Inyección de fallas de ida y vuelta
// =====================================================================
//
// Uso: npm run falla -- f1 | f2 | f3 [--sin-pausa] [--detalle] [--guardar]
//
// En el Postgres local (nunca contra Supabase):
//   0. Arma una base nueva desde las migraciones y guarda la definición
//      vigente de la función que se va a romper (pg_get_functiondef y
//      permisos).
//   1. Regla rota: aplica supabase/tests/fallas/fN_*.sql.
//   2. Corre los escenarios y muestra solo los que fallan, agrupados por
//      fila de la matriz PA, con la fila esperada primero.
//   (pausa: "Enter para restaurar la regla", salvo con --sin-pausa)
//   3. Restaura la regla: f1 y f2 con fallas/restaurar_fN.sql; f3, que no
//      tiene archivo de restaurar, volviendo a armar la base desde las
//      migraciones. Compara la definición con la guardada y vuelve a correr
//      los escenarios: tienen que pasar todos.
// Termina con 0 solo si en el paso 2 falló al menos un escenario de la
// fila esperada y en el paso 3 pasan todos.
//   --detalle  muestra la salida completa de psql.
//   --guardar  escribe la salida completa y el resumen en
//              docs/evidencias/defensa/falla-fN-AAAA-MM-DD-HHMM.txt.
// Antes: npm run pg:levantar.
// =====================================================================

import readline from 'node:readline';
import {
  BASE,
  HOST,
  PUERTO,
  TOTAL_ESPERADO,
  aplicarArchivo,
  armarBase,
  color,
  correrEscenarios,
  crearPantalla,
  crearRegistro,
  definicionFuncion,
  guardarEvidencia,
  segundos,
  terminarConError,
  totales,
} from './sql-local.mjs';

const FALLAS = {
  f1: {
    titulo: 'F1 · vínculo activo',
    archivo: 'supabase/tests/fallas/f1_vinculo_activo.sql',
    restaurar: 'supabase/tests/fallas/restaurar_f1.sql',
    firma: 'public.es_profesional_vinculado(uuid)',
    rota: 'es_profesional_vinculado ahora devuelve siempre verdadero: cualquier profesional pasa como vinculado con cualquier niño.',
    filas: ['PA-05', 'PA-06', 'PA-07', 'PA-11'],
  },
  f2: {
    titulo: 'F2 · historial compartido',
    archivo: 'supabase/tests/fallas/f2_historial_compartido.sql',
    restaurar: 'supabase/tests/fallas/restaurar_f2.sql',
    firma: 'public.profesional_puede_ver_registro(uuid, uuid)',
    rota: 'profesional_puede_ver_registro ahora devuelve siempre verdadero: se ve lo registrado por otros aunque el tutor no compartió el historial.',
    filas: ['PA-08'],
  },
  f3: {
    titulo: 'F3 · grado habilitado',
    archivo: 'supabase/tests/fallas/f3_grado_habilitado.sql',
    restaurar: null, // se vuelve a armar la base desde las migraciones
    firma: 'public.guardar_partida(uuid, text, int, text, int, int, int, int, jsonb, uuid, uuid)',
    rota: 'guardar_partida ya no controla el grado habilitado en la práctica: el niño juega un grado que no desbloqueó.',
    filas: ['PA-10'],
  },
};

const args = process.argv.slice(2);
const clave = args.find((a) => !a.startsWith('--'))?.toLowerCase();
const sinPausa = args.includes('--sin-pausa');
const detalle = args.includes('--detalle');
const guardar = args.includes('--guardar');

// Orden natural de los códigos: PA-03a antes que PA-03b, PA-10 después de PA-09.
const ordenPa = (a, b) => a.localeCompare(b, 'es', { numeric: true });

function esperarEnter(mensaje) {
  return new Promise((resolve) => {
    const rl = readline.createInterface({ input: process.stdin, output: process.stdout });
    rl.question(mensaje, () => { rl.close(); resolve(); });
    rl.on('close', resolve); // si no hay teclado (stdin cerrado), sigue
  });
}

async function principal() {
  const falla = FALLAS[clave];
  if (!falla) {
    console.error('Uso: npm run falla -- f1 | f2 | f3 [--sin-pausa] [--detalle] [--guardar]');
    process.exit(1);
  }
  const inicio = performance.now();
  const pantalla = crearPantalla();
  const registro = crearRegistro({ detalle });
  const titulo = (texto) => {
    pantalla.linea();
    pantalla.linea(color.cian(color.negrita(texto)));
    pantalla.linea(color.cian('─'.repeat(texto.length)));
  };
  const nombreFuncion = falla.firma.replace(/^public\.|\(.*$/g, '');

  pantalla.linea(color.negrita(`Inyección de fallas de ida y vuelta · ${falla.titulo}`));
  pantalla.linea(color.gris(`Postgres local ${HOST}:${PUERTO}, base ${BASE}. Nunca contra Supabase.`));
  pantalla.linea();

  // 0. Base nueva y definición vigente.
  const base = await armarBase(registro);
  const original = await definicionFuncion(falla.firma, registro);
  pantalla.linea(`Base nueva desde las migraciones 0001 a 0011 ${color.gris(`· ${segundos(base.ms)}`)}`);
  pantalla.linea(`Se guardó la definición vigente de ${nombreFuncion}.`);

  // 1. Regla rota.
  titulo('PASO 1 · Regla rota');
  await aplicarArchivo(falla.archivo, registro);
  pantalla.linea(color.rojo(falla.rota));
  pantalla.linea(color.gris(`(${falla.archivo.replace('supabase/tests/', '')})`));

  // 2. Escenarios con la regla rota.
  titulo(`PASO 2 · Corren los ${TOTAL_ESPERADO} escenarios con la regla rota`);
  const conFalla = await correrEscenarios(registro);
  const t2 = totales(conFalla);
  const fallados = conFalla.flatMap((r) => r.fallan.map((e) => ({ ...e, nombre: r.nombre })));
  const grupos = new Map();
  for (const e of fallados) {
    const fila = e.pa ?? 'válidos';
    if (!grupos.has(fila)) grupos.set(fila, []);
    grupos.get(fila).push(e);
  }
  const filasEsperadas = falla.filas.filter((f) => grupos.has(f));
  const otrasFilas = [...grupos.keys()].filter((f) => f !== 'válidos' && !falla.filas.includes(f)).sort(ordenPa);
  if (grupos.has('válidos')) otrasFilas.push('válidos');
  const enFilaEsperada = filasEsperadas.reduce((s, f) => s + grupos.get(f).length, 0);
  const ancho = Math.max(0, ...fallados.map((e) => e.nombre.length));

  pantalla.linea(
    color.negrita(`${t2.fallan} escenarios fallan`) + ` (${t2.pasan} pasan, de ${t2.total}).`,
  );
  const mostrarGrupo = (fila, esperada) => {
    const lista = grupos.get(fila);
    const nombre = fila === 'válidos' ? 'Válidos (sin código PA)' : fila;
    pantalla.linea();
    pantalla.linea(
      (esperada ? color.rojo(color.negrita(`► ${nombre}`)) : color.negrita(`  ${nombre}`)) +
        ` · ${lista.length} ${lista.length === 1 ? 'escenario' : 'escenarios'}` +
        (esperada ? color.rojo('   ← fila esperada') : ''),
    );
    for (const e of lista) {
      const texto = e.caso.replace(/^(?:PA-\S+\s+)?(?:VÁLIDO\s+)?(?:\d+\.\d+\s+)?/u, '');
      pantalla.linea(`    ${e.nombre.padEnd(ancho)}  ${(e.numero ?? '').padEnd(5)}  ${color.gris(texto)}`);
    }
  };
  pantalla.linea();
  pantalla.linea(color.negrita(`Fila esperada: ${falla.filas.join(', ')}`));
  if (filasEsperadas.length === 0) pantalla.linea(color.amarillo('  Ningún escenario de la fila esperada falló.'));
  for (const f of filasEsperadas) mostrarGrupo(f, true);
  if (otrasFilas.length) {
    pantalla.linea();
    pantalla.linea(color.negrita('Fuera de la fila esperada') + color.gris(' (efecto directo en otras políticas o en cascada)'));
    for (const f of otrasFilas) mostrarGrupo(f, false);
  }
  const cortados = conFalla.filter((r) => r.errorInesperado);
  for (const r of cortados) {
    pantalla.linea(color.amarillo(`Aviso: ${r.nombre} terminó con un error antes de su resumen: ${r.error}`));
  }
  for (const r of conFalla) {
    for (const aviso of r.avisos.filter((a) => !a.startsWith('psql cortó'))) {
      pantalla.linea(color.amarillo(`Aviso (${r.nombre}): ${aviso}`));
    }
  }
  pantalla.linea();
  const detectada = enFilaEsperada > 0;
  pantalla.linea(
    detectada
      ? color.verde(color.negrita(`Falla detectada: ${enFilaEsperada} ${enFilaEsperada === 1 ? 'escenario' : 'escenarios'} de la fila esperada (${filasEsperadas.map((f) => `${f} ${grupos.get(f).length}`).join(', ')}).`))
      : color.rojo(color.negrita('La falla NO se detectó: ningún escenario de la fila esperada falló.')),
  );

  // Pausa.
  if (!sinPausa) {
    pantalla.linea();
    await esperarEnter(color.negrita('Enter para restaurar la regla… '));
  }

  // 3. Restaurar y volver a correr.
  titulo('PASO 3 · Regla restaurada');
  if (falla.restaurar) {
    await aplicarArchivo(falla.restaurar, registro);
    pantalla.linea(`Se aplicó ${falla.restaurar.replace('supabase/tests/', '')}.`);
  } else {
    const otra = await armarBase(registro);
    pantalla.linea(`F3 no tiene archivo de restaurar: se volvió a armar la base desde las migraciones ${color.gris(`· ${segundos(otra.ms)}`)}`);
  }
  const restaurada = await definicionFuncion(falla.firma, registro);
  const identica = restaurada === original;
  pantalla.linea(
    identica
      ? color.verde('Función restaurada: idéntica a la de las migraciones.')
      : color.rojo('La función restaurada NO es idéntica a la de las migraciones (pg_get_functiondef o permisos distintos).'),
  );
  if (!identica) {
    registro.agregar('definición guardada antes de romperla', { codigo: 0, salida: original });
    registro.agregar('definición después de restaurarla', { codigo: 0, salida: restaurada });
  }

  const sanos = await correrEscenarios(registro);
  const t3 = totales(sanos);
  const todosPasan = !t3.algunoFallo && t3.pasan === TOTAL_ESPERADO;
  pantalla.linea(
    todosPasan
      ? color.verde(color.negrita(`${t3.pasan} de ${TOTAL_ESPERADO} escenarios pasan.`))
      : color.rojo(color.negrita(`${t3.pasan} de ${TOTAL_ESPERADO} escenarios pasan; ${t3.fallan} fallan.`)),
  );
  for (const r of sanos) {
    for (const e of r.fallan) pantalla.linea(color.rojo(`    ${r.nombre}  ${e.caso}`));
    for (const aviso of r.avisos) pantalla.linea(color.amarillo(`    Aviso (${r.nombre}): ${aviso}`));
  }

  // Resultado.
  const exito = detectada && todosPasan;
  pantalla.linea();
  pantalla.linea(
    exito
      ? color.verde(color.negrita('RESULTADO: los escenarios detectaron la regla rota y, con la regla restaurada, pasan todos.'))
      : color.rojo(color.negrita('RESULTADO: la ida y vuelta no salió como se esperaba (ver arriba).')),
  );
  pantalla.linea(`Tiempo total: ${segundos(performance.now() - inicio)}${sinPausa ? '' : ' (incluye la pausa)'}`);

  if (guardar) {
    const ruta = guardarEvidencia(`falla-${clave}`, {
      comando: `npm run falla -- ${args.join(' ')}`,
      resumen: pantalla.texto(),
      completa: registro.texto(),
    });
    console.log(color.gris(`Guardado en ${ruta}`));
  }
  process.exit(exito ? 0 : 1);
}

principal().catch(terminarConError);
