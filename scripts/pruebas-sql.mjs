// =====================================================================
// Lecxico · Suite de escenarios SQL con un comando
// =====================================================================
//
// Uso: npm run test:sql [-- --detalle] [-- --guardar]
//
// Arma una base nueva en el Postgres local (simulación de Supabase y las
// migraciones, en el orden de scripts/sql-local.mjs), corre los 8 archivos
// de escenarios y muestra cuántos pasan y fallan en cada uno.
//   --detalle  muestra la salida completa de psql.
//   --guardar  escribe la salida completa y el resumen en
//              docs/evidencias/defensa/test-sql-AAAA-MM-DD-HHMM.txt.
// Termina con 1 si algún escenario falla o algún archivo termina con error.
// Antes: npm run pg:levantar. NUNCA contra Supabase.
// =====================================================================

import {
  BASE,
  HOST,
  PUERTO,
  TOTAL_ESPERADO,
  armarBase,
  color,
  correrEscenarios,
  crearPantalla,
  crearRegistro,
  guardarEvidencia,
  segundos,
  terminarConError,
  totales,
} from './sql-local.mjs';

const args = process.argv.slice(2);
const detalle = args.includes('--detalle');
const guardar = args.includes('--guardar');

async function principal() {
  const inicio = performance.now();
  const pantalla = crearPantalla();
  const registro = crearRegistro({ detalle });

  pantalla.linea(color.negrita('Escenarios SQL de acceso indebido'));
  pantalla.linea(color.gris(`Postgres local ${HOST}:${PUERTO}, base ${BASE}. Nunca contra Supabase.`));
  pantalla.linea();

  const base = await armarBase(registro);
  pantalla.linea(`Base nueva: simulación de Supabase y ${base.migraciones} aplicaciones de migraciones (0001 a 0011) ${color.gris(`· ${segundos(base.ms)}`)}`);
  pantalla.linea();

  const resultados = await correrEscenarios(registro);
  const ancho = Math.max(...resultados.map((r) => r.nombre.length));
  for (const r of resultados) {
    const fallan = `${String(r.fallan.length).padStart(3)} fallan`;
    const marca = r.fallido ? color.rojo('✗') : color.verde('✓');
    pantalla.linea(
      `${marca} ${r.nombre.padEnd(ancho)}  ${String(r.pasan.length).padStart(3)} pasan  ${r.fallan.length ? color.rojo(fallan) : fallan}` +
        color.gris(`   ${segundos(r.ms)}`),
    );
    for (const aviso of r.avisos) pantalla.linea(color.amarillo(`    Aviso: ${aviso}`));
  }

  const t = totales(resultados);
  pantalla.linea('  ' + '─'.repeat(ancho + 26));
  const lineaTotal = `  ${'Total'.padEnd(ancho)}  ${String(t.pasan).padStart(3)} pasan  ${String(t.fallan).padStart(3)} fallan`;
  pantalla.linea(color.negrita(lineaTotal) + color.gris(`   (${t.total} escenarios; con la base sana se esperan ${TOTAL_ESPERADO})`));

  const fallados = resultados.flatMap((r) => r.fallan.map((e) => ({ ...e, nombre: r.nombre })));
  if (fallados.length) {
    pantalla.linea();
    pantalla.linea(color.rojo(color.negrita(`Escenarios que fallaron (${fallados.length})`)));
    for (const e of fallados) {
      pantalla.linea(`  ${e.nombre}  ${e.caso}`);
      if (e.detalle) pantalla.linea(color.gris(`      ${e.detalle}`));
    }
  }
  const conError = resultados.filter((r) => r.errorInesperado);
  if (conError.length) {
    pantalla.linea();
    pantalla.linea(color.rojo(color.negrita('Archivos que terminaron con error antes de su resumen')));
    for (const r of conError) pantalla.linea(`  ${r.nombre}: ${r.error}`);
  }

  pantalla.linea();
  const todoBien = !t.algunoFallo;
  pantalla.linea(
    todoBien
      ? color.verde(color.negrita(`${t.pasan} de ${t.total} escenarios pasan.`))
      : color.rojo(color.negrita(
          `Hay escenarios que fallan: ${t.fallan} de ${t.total}` +
            (conError.length ? `; ${conError.length} ${conError.length === 1 ? 'archivo cortó' : 'archivos cortaron'} antes de su resumen` : '') +
            '.',
        )),
  );
  pantalla.linea(`Tiempo total: ${segundos(performance.now() - inicio)}`);

  if (guardar) {
    const ruta = guardarEvidencia('test-sql', {
      comando: 'npm run test:sql',
      resumen: pantalla.texto(),
      completa: registro.texto(),
    });
    console.log(color.gris(`Guardado en ${ruta}`));
  }
  process.exit(todoBien ? 0 : 1);
}

principal().catch(terminarConError);
