// =====================================================================
// Lecxico · Postgres local para las pruebas SQL (módulo compartido)
// =====================================================================
//
// Lo usan scripts/pg-local.mjs, scripts/pruebas-sql.mjs y
// scripts/falla-ida-y-vuelta.mjs. No se corre solo.
//
// NUNCA contra Supabase. La conexión está fija en este archivo
// (localhost:55432, usuario postgres, base lecxico_pruebas): no se lee
// .env ni ninguna variable de Supabase, y las variables PG* del entorno
// (PGHOST, PGPORT, PGUSER, PGDATABASE, PGPASSWORD, …) se quitan antes de
// llamar a psql para que no puedan cambiarla. La única que se respeta es
// PGBIN, para ubicar los programas.
//
// Tiene:
//   - dónde están psql, initdb y pg_ctl;
//   - la lista ordenada de archivos (simulación, migraciones y escenarios),
//     la misma de "Aplicar y probar" en supabase/tests/README.md;
//   - armarBase(): base nueva con la simulación y las migraciones;
//   - correrEscenarios(): corre los 8 archivos y cuenta PASA y FALLA;
//   - ayudas para mostrar y guardar la salida.
// =====================================================================

import { spawn, execSync } from 'node:child_process';
import fs from 'node:fs';
import os from 'node:os';
import path from 'node:path';
import { fileURLToPath } from 'node:url';

export const RAIZ = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..');

// ---------------------------------------------------------------------
// Conexión fija y servidor local
// ---------------------------------------------------------------------

export const HOST = 'localhost';
export const PUERTO = 55432;
export const USUARIO = 'postgres';
export const BASE = 'lecxico_pruebas';

// Servidor descartable (scripts/pg-local.mjs).
export const CARPETA_DATOS = path.join(os.tmpdir(), 'lecxico-pg');
export const ARCHIVO_LOG = path.join(os.tmpdir(), 'lecxico-pg.log');

export const MENSAJE_SIN_SERVIDOR =
  'El Postgres local no está levantado. Corré: npm run pg:levantar';

// ---------------------------------------------------------------------
// Programas de PostgreSQL
// ---------------------------------------------------------------------

const ES_WINDOWS = process.platform === 'win32';
const CARPETA_WINDOWS = 'C:\\Program Files\\PostgreSQL\\16\\bin';

// PGBIN si está definida; si no, la carpeta del instalador oficial en
// Windows y el PATH en los demás sistemas.
export const CARPETA_BIN = process.env.PGBIN || (ES_WINDOWS ? CARPETA_WINDOWS : null);

export function programa(nombre) {
  const ejecutable = ES_WINDOWS ? `${nombre}.exe` : nombre;
  if (!CARPETA_BIN) return ejecutable; // se busca en el PATH
  const ruta = path.join(CARPETA_BIN, ejecutable);
  if (!fs.existsSync(ruta)) {
    throw new ErrorLocal(
      `No encuentro ${ejecutable} en ${CARPETA_BIN}.\n` +
        'Definí PGBIN con la carpeta bin de PostgreSQL (por ejemplo: set PGBIN=C:\\Program Files\\PostgreSQL\\16\\bin).',
    );
  }
  return ruta;
}

// Entorno para los programas de PostgreSQL: sin ninguna variable PG* que
// pueda cambiar la conexión, y con la codificación del cliente en UTF8.
export function entornoPg() {
  const entorno = {};
  for (const [clave, valor] of Object.entries(process.env)) {
    if (!/^PG/i.test(clave)) entorno[clave] = valor;
  }
  entorno.PGCLIENTENCODING = 'UTF8';
  return entorno;
}

// Error que se muestra tal cual, sin traza.
export class ErrorLocal extends Error {}

// ---------------------------------------------------------------------
// Lista ordenada (la misma de "Aplicar y probar" del README)
// ---------------------------------------------------------------------

export const SIMULACION = 'supabase/tests/00_simular_supabase.sql';

// La 0009, la 0010 y la 0011 se aplican dos veces: la segunda comprueba que
// son idempotentes.
export const MIGRACIONES = [
  'supabase/migrations/0001_slice1_esquema_rls.sql',
  'supabase/migrations/0002_slice2_auth.sql',
  'supabase/migrations/0003_slice3_vinculacion.sql',
  'supabase/migrations/0004_slice4_seleccion_nombres.sql',
  'supabase/migrations/0005_s8_contrasena_tutor.sql',
  'supabase/migrations/0006_s9_denominacion_rapida.sql',
  'supabase/migrations/0007_s10_perfil_sin_resultados.sql',
  'supabase/migrations/0008_s12_entrenamiento.sql',
  'supabase/migrations/0009_s15_tareas.sql',
  'supabase/migrations/0009_s15_tareas.sql',
  'supabase/migrations/0010_s17_informe_tutor.sql',
  'supabase/migrations/0010_s17_informe_tutor.sql',
  'supabase/migrations/0011_etapa_en_test.sql',
  'supabase/migrations/0011_etapa_en_test.sql',
];

// Archivos de escenarios, con los que se esperan con la base sana.
// formato 'pasa-falla': cada caso imprime "PASA <caso>" (NOTICE) o
//   "FALLA <caso>  (detalle)" (WARNING).
// formato 'tabla' (solo la 0006): una tabla con la columna ok y, al final,
//   un NOTICE "Todos los escenarios dieron lo esperado (N en total)" o un
//   ERROR "FALLARON: caso; caso; …".
export const ESCENARIOS = [
  { archivo: 'supabase/tests/0001_0004_base_y_vinculacion.sql', esperados: 62, formato: 'pasa-falla' },
  { archivo: 'supabase/tests/0005_s8_contrasena_tutor.sql', esperados: 82, formato: 'pasa-falla' },
  { archivo: 'supabase/tests/0006_denominacion_rapida.sql', esperados: 23, formato: 'tabla' },
  { archivo: 'supabase/tests/0007_perfil_sin_resultados.sql', esperados: 24, formato: 'pasa-falla' },
  { archivo: 'supabase/tests/0008_entrenamiento.sql', esperados: 55, formato: 'pasa-falla' },
  { archivo: 'supabase/tests/0009_tareas.sql', esperados: 83, formato: 'pasa-falla' },
  { archivo: 'supabase/tests/0010_informe_tutor.sql', esperados: 40, formato: 'pasa-falla' },
  { archivo: 'supabase/tests/0011_etapa_en_test.sql', esperados: 36, formato: 'pasa-falla' },
];

export const TOTAL_ESPERADO = ESCENARIOS.reduce((s, e) => s + e.esperados, 0);

export const nombreArchivo = (ruta) => path.basename(ruta, '.sql');

// ---------------------------------------------------------------------
// psql
// ---------------------------------------------------------------------

// Corre psql y devuelve { codigo, salida, stdout, stderr, ms }. La salida
// junta stdout y stderr en el orden en que llegan. Nunca lanza por un
// código distinto de 0: eso lo decide quien llama.
export function psql(argumentos, { base = BASE } = {}) {
  const exe = programa('psql');
  const args = [
    '-X', // sin .psqlrc
    '-h', HOST,
    '-p', String(PUERTO),
    '-U', USUARIO,
    '-d', base,
    '-q',
    '-v', 'ON_ERROR_STOP=1',
    ...argumentos,
  ];
  const inicio = performance.now();
  return new Promise((resolve, reject) => {
    const hijo = spawn(exe, args, { cwd: RAIZ, env: entornoPg(), windowsHide: true });
    const partes = [];
    const out = [];
    const err = [];
    hijo.stdout.on('data', (d) => { partes.push(d); out.push(d); });
    hijo.stderr.on('data', (d) => { partes.push(d); err.push(d); });
    hijo.on('error', (e) => {
      reject(new ErrorLocal(`No se pudo ejecutar psql (${exe}): ${e.message}`));
    });
    hijo.on('close', (codigo) => {
      const texto = (b) => Buffer.concat(b).toString('utf8').replace(/\r\n/g, '\n');
      resolve({
        codigo,
        salida: texto(partes),
        stdout: texto(out),
        stderr: texto(err),
        ms: performance.now() - inicio,
      });
    });
  });
}

// ¿Acepta conexiones el servidor de localhost:55432?
export async function servidorDisponible() {
  const r = await psql(['-At', '-c', 'select 1'], { base: 'postgres' });
  return r.codigo === 0;
}

async function exigirServidor() {
  if (!(await servidorDisponible())) throw new ErrorLocal(MENSAJE_SIN_SERVIDOR);
}

// Aplica un archivo SQL en lecxico_pruebas. Si psql termina con error,
// lanza ErrorLocal con las últimas líneas de la salida.
export async function aplicarArchivo(archivo, registro) {
  const r = await psql(['-f', archivo]);
  registro?.agregar(`psql -f ${archivo}`, r);
  if (r.codigo !== 0) {
    const ultimas = r.salida.trim().split('\n').slice(-8).join('\n');
    throw new ErrorLocal(`Falló ${archivo} (psql terminó con código ${r.codigo}):\n${ultimas}`);
  }
  return r;
}

// Una consulta de un solo valor, como texto.
export async function consultar(sql, registro) {
  const r = await psql(['-At', '-c', sql]);
  registro?.agregar(`psql -c ${sql}`, r);
  if (r.codigo !== 0) throw new ErrorLocal(`Falló la consulta: ${sql}\n${r.salida.trim()}`);
  return r.stdout.replace(/\n$/, '');
}

// Definición y permisos vigentes de una función, para comparar antes y
// después de romperla. Se normalizan los finales de línea (CRLF o LF según
// cómo se haya hecho el checkout de git); el resto se compara tal cual.
export async function definicionFuncion(firma, registro) {
  const def = await consultar(`select pg_get_functiondef('${firma}'::regprocedure)`, registro);
  const acl = await consultar(`select coalesce(proacl::text, '') from pg_proc where oid = '${firma}'::regprocedure`, registro);
  return `${def.replace(/\r\n/g, '\n')}\n-- permisos: ${acl}`;
}

// ---------------------------------------------------------------------
// armarBase
// ---------------------------------------------------------------------

// Borra y recrea lecxico_pruebas y aplica la simulación de Supabase y las
// migraciones, en el orden de la lista.
export async function armarBase(registro) {
  await exigirServidor();
  const inicio = performance.now();
  for (const sql of [
    `drop database if exists ${BASE} with (force)`,
    `create database ${BASE}`,
  ]) {
    const r = await psql(['-c', sql], { base: 'postgres' });
    registro?.agregar(`psql -d postgres -c ${sql}`, r);
    if (r.codigo !== 0) throw new ErrorLocal(`No se pudo ejecutar: ${sql}\n${r.salida.trim()}`);
  }
  for (const archivo of [SIMULACION, ...MIGRACIONES]) {
    await aplicarArchivo(archivo, registro);
  }
  return { ms: performance.now() - inicio, migraciones: MIGRACIONES.length };
}

// ---------------------------------------------------------------------
// correrEscenarios
// ---------------------------------------------------------------------

// Etiqueta de un escenario: [PA-xx] [VÁLIDO] [n.n] texto (como en
// scripts/contar-pa.mjs).
const ETIQUETA = /^(?:(PA-\d{2}[a-e]?)\s+)?(?:(VÁLIDO)\s+)?(?:(\d+\.\d+)\s+)?(.*)$/su;

function escenario(caso, detalle = null) {
  const m = caso.match(ETIQUETA);
  return { caso, pa: m?.[1] ?? null, numero: m?.[3] ?? null, detalle };
}

// Niveles de los mensajes del servidor (en inglés con lc_messages = C; se
// aceptan también los de un servidor en castellano).
const NIVEL_AVISO = '(?:NOTICE|NOTA|WARNING|ADVERTENCIA)';
const LINEA_PASA = new RegExp(`\\b${NIVEL_AVISO}:\\s+PASA\\s+(.+)$`);
const LINEA_FALLA = new RegExp(`\\b${NIVEL_AVISO}:\\s+FALLA (.+)$`);
const LINEA_ERROR = /\bERROR:\s+(.+)$/;

// Errores con los que termina un archivo cuando algún escenario falló. No
// son escenarios: solo dicen que hubo fallas.
const ERROR_DE_RESUMEN = /^(?:FALLARON|Hay escenarios)/;

function leerPasaFalla(salida) {
  const pasan = [];
  const fallan = [];
  for (const linea of salida.split('\n')) {
    let m = linea.match(LINEA_PASA);
    if (m) { pasan.push(escenario(m[1].trim())); continue; }
    m = linea.match(LINEA_FALLA);
    if (m) {
      // "FALLA <caso>  (<detalle>)": el caso termina en el primer "  (".
      const resto = m[1];
      const corte = resto.indexOf('  (');
      if (corte >= 0) {
        fallan.push(escenario(resto.slice(0, corte).trim(), resto.slice(corte + 3).replace(/\)\s*$/, '')));
      } else {
        fallan.push(escenario(resto.trim()));
      }
    }
  }
  // Resumen propio del archivo: tabla "pasan | fallan" o "Resumen 0010: N pasan, M fallan".
  let resumen = null;
  const lineas = salida.split('\n');
  const i = lineas.findIndex((l) => /^\s*pasan\s*\|\s*fallan\s*$/.test(l));
  if (i >= 0) {
    for (const l of lineas.slice(i + 1, i + 4)) {
      const m = l.match(/^\s*(\d+)\s*\|\s*(\d+)\s*$/);
      if (m) { resumen = { pasan: Number(m[1]), fallan: Number(m[2]) }; break; }
    }
  }
  if (!resumen) {
    const m = salida.match(/Resumen \S+: (\d+) pasan, (\d+) fallan/);
    if (m) resumen = { pasan: Number(m[1]), fallan: Number(m[2]) };
  }
  return { pasan, fallan, resumen };
}

function leerTabla(salida) {
  const pasan = [];
  const fallan = [];
  // Filas de "select n, ok, escenario, esperado, obtenido": " 19 | t  | 1.19 … | … | …".
  // Las líneas de continuación de una celda larga no empiezan con un número.
  for (const linea of salida.split('\n')) {
    const m = linea.match(/^\s*(\d+)\s*\|\s*([tf])\s*\|\s*(.*?)\s*\|\s*(.*?)\s*\|\s*(.*?)\s*$/);
    if (!m) continue;
    if (m[2] === 't') pasan.push(escenario(m[3]));
    else fallan.push(escenario(m[3], `esperado: ${m[4]}; obtenido: ${m[5]}`));
  }
  let resumen = null;
  let m = salida.match(/Todos los escenarios dieron lo esperado \((\d+) en total\)/);
  if (m) resumen = { pasan: Number(m[1]), fallan: 0 };
  m = salida.match(/\bERROR:\s+FALLARON: (.+)$/m);
  if (m) resumen = { pasan: null, fallan: m[1].split('; ').length };
  return { pasan, fallan, resumen };
}

// Corre los 8 archivos de escenarios, uno detrás de otro (cada uno es una
// transacción que termina en rollback), y devuelve por archivo:
//   { archivo, nombre, esperados, pasan, fallan, resumen, codigo, error,
//     errorInesperado, fallido, avisos, ms }
// pasan y fallan son listas de { caso, pa, numero, detalle }.
// Un archivo que termina con error cuenta como fallido aunque no se haya
// podido contar (errorInesperado: el error no es el del resumen final).
export async function correrEscenarios(registro) {
  await exigirServidor();
  const resultados = [];
  for (const { archivo, esperados, formato } of ESCENARIOS) {
    const r = await psql(['-f', archivo]);
    registro?.agregar(`psql -f ${archivo}`, r);
    const leido = formato === 'tabla' ? leerTabla(r.salida) : leerPasaFalla(r.salida);
    const mensajeError = r.codigo !== 0 ? (r.salida.match(new RegExp(LINEA_ERROR.source, 'm'))?.[1] ?? `psql terminó con código ${r.codigo}`) : null;
    const errorInesperado = mensajeError !== null && !ERROR_DE_RESUMEN.test(mensajeError);
    const contados = leido.pasan.length + leido.fallan.length;
    const avisos = [];
    if (errorInesperado) avisos.push(`psql cortó con un error que no es del resumen: ${mensajeError}`);
    if (!leido.resumen) {
      avisos.push('no se encontró el resumen del archivo');
    } else {
      if (leido.resumen.fallan !== leido.fallan.length ||
          (leido.resumen.pasan !== null && leido.resumen.pasan !== leido.pasan.length)) {
        const propio = leido.resumen.pasan === null
          ? `${leido.resumen.fallan} fallan`
          : `${leido.resumen.pasan} pasan, ${leido.resumen.fallan} fallan`;
        avisos.push(`el conteo (${leido.pasan.length} pasan, ${leido.fallan.length} fallan) no coincide con el resumen del archivo (${propio})`);
      }
    }
    if (contados !== esperados) avisos.push(`se contaron ${contados} escenarios y se esperaban ${esperados}`);
    resultados.push({
      archivo,
      nombre: nombreArchivo(archivo),
      esperados,
      pasan: leido.pasan,
      fallan: leido.fallan,
      resumen: leido.resumen,
      codigo: r.codigo,
      error: mensajeError,
      errorInesperado,
      fallido: leido.fallan.length > 0 || r.codigo !== 0,
      avisos,
      ms: r.ms,
    });
  }
  return resultados;
}

export function totales(resultados) {
  const pasan = resultados.reduce((s, r) => s + r.pasan.length, 0);
  const fallan = resultados.reduce((s, r) => s + r.fallan.length, 0);
  const conError = resultados.filter((r) => r.codigo !== 0).length;
  const algunoFallo = resultados.some((r) => r.fallido);
  return { pasan, fallan, total: pasan + fallan, conError, algunoFallo };
}

// ---------------------------------------------------------------------
// Salida en pantalla, registro de psql y archivos de evidencia
// ---------------------------------------------------------------------

const CON_COLOR = process.stdout.isTTY && !process.env.NO_COLOR;
const pintar = (codigo) => (s) => (CON_COLOR ? `\x1b[${codigo}m${s}\x1b[0m` : String(s));
export const color = {
  verde: pintar('32'),
  rojo: pintar('31'),
  amarillo: pintar('33'),
  cian: pintar('36'),
  gris: pintar('90'),
  negrita: pintar('1'),
};
const sinColor = (s) => s.replace(/\x1b\[[0-9;]*m/g, '');

// Imprime y guarda lo impreso (sin colores) para --guardar.
export function crearPantalla() {
  const lineas = [];
  return {
    linea(texto = '') {
      console.log(texto);
      lineas.push(sinColor(texto));
    },
    texto: () => lineas.join('\n'),
  };
}

// Guarda la salida completa de cada llamada a psql. Con detalle, además la
// muestra a medida que llega.
export function crearRegistro({ detalle = false } = {}) {
  const partes = [];
  return {
    agregar(titulo, r) {
      const bloque = `----- ${titulo}  (código ${r.codigo})\n${r.salida.trimEnd()}\n`;
      partes.push(bloque);
      if (detalle) console.log(color.gris(bloque));
    },
    texto: () => partes.join('\n'),
  };
}

export function segundos(ms) {
  return `${(ms / 1000).toFixed(1).replace('.', ',')} s`;
}

const dos = (n) => String(n).padStart(2, '0');

export function commitActual() {
  try {
    const hash = execSync('git rev-parse --short HEAD', { cwd: RAIZ, stdio: ['ignore', 'pipe', 'ignore'] }).toString().trim();
    const cambios = execSync('git status --porcelain', { cwd: RAIZ, stdio: ['ignore', 'pipe', 'ignore'] }).toString().trim();
    return cambios ? `${hash} (con cambios sin commitear)` : hash;
  } catch {
    return 'desconocido';
  }
}

// Escribe docs/evidencias/defensa/<prefijo>-AAAA-MM-DD-HHMM.txt con el
// resumen impreso y la salida completa de psql. Devuelve la ruta relativa.
export function guardarEvidencia(prefijo, { comando, resumen, completa }) {
  const ahora = new Date();
  const sello = `${ahora.getFullYear()}-${dos(ahora.getMonth() + 1)}-${dos(ahora.getDate())}-${dos(ahora.getHours())}${dos(ahora.getMinutes())}`;
  const carpeta = path.join(RAIZ, 'docs', 'evidencias', 'defensa');
  fs.mkdirSync(carpeta, { recursive: true });
  const archivo = path.join(carpeta, `${prefijo}-${sello}.txt`);
  const fecha = `${dos(ahora.getDate())}/${dos(ahora.getMonth() + 1)}/${ahora.getFullYear()} ${dos(ahora.getHours())}:${dos(ahora.getMinutes())}`;
  const contenido = [
    `Lecxico · ${comando}`,
    `Fecha: ${fecha} · Commit: ${commitActual()} · Postgres local ${HOST}:${PUERTO}, base ${BASE}`,
    '',
    '===================== RESUMEN =====================',
    resumen,
    '',
    '================ SALIDA COMPLETA DE PSQL ================',
    completa,
  ].join('\n');
  fs.writeFileSync(archivo, contenido, 'utf8');
  return path.relative(RAIZ, archivo).split(path.sep).join('/');
}

// Manejo común de errores de los scripts.
export function terminarConError(e) {
  if (e instanceof ErrorLocal) {
    console.error(color.rojo(e.message));
  } else {
    console.error(e);
  }
  process.exit(1);
}
