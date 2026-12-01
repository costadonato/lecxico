// =====================================================================
// Lecxico · Conteo de los escenarios de acceso indebido (métrica PA)
// =====================================================================
//
// Uso: npm run pa:contar
//
// Lee los escenarios de supabase/tests/0*.sql (salvo 00_simular_supabase.sql)
// y la tabla de filas de docs/matriz-pa.md. Controla la matriz y escribe
// docs/matriz-pa-conteo.md. Si un control falla, no escribe nada y termina
// con código 1.
//
// No ejecuta SQL: cuenta lo que está escrito en los archivos. Que cada
// escenario dé PASA se comprueba corriendo los archivos en el Postgres local
// (supabase/tests/README.md). Los totales de los dos tienen que coincidir.
// =====================================================================

import { execSync } from 'node:child_process';
import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';

const RAIZ = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..');
const CARPETA_PRUEBAS = path.join(RAIZ, 'supabase', 'tests');
const MATRIZ = path.join(RAIZ, 'docs', 'matriz-pa.md');
const SALIDA = path.join(RAIZ, 'docs', 'matriz-pa-conteo.md');

// Funciones que registran un escenario: reciben la etiqueta como primer
// argumento, la guardan en la tabla de resultados y la muestran con su
// resultado. Las que solo arman datos o sesiones (pruebas.id, pruebas.vinculo,
// pruebas.sesion, pruebas.guardar_id, pruebas.tarea, pruebas.hash,
// pruebas.tests_visibles, pg_temp.bloques_inicial, etc.) no cuentan.
//   pruebas.ok          registra el caso e imprime PASA o FALLA (las demás
//                       de pruebas terminan llamándola).
//   pruebas.falla       el SQL tiene que dar un error con un texto dado.
//   pruebas.anda        el SQL tiene que andar sin error.
//   pruebas.sin_cambios el UPDATE o DELETE no tiene que tocar ninguna fila.
//   pg_temp.probar      (solo 0006) llama a guardar_test con una sesión y
//                       compara el error con el esperado.
//   pg_temp.probar_sql  (solo 0006) ídem, con un SQL como superusuario.
// En la 0006 los resultados se muestran en una tabla (columna ok) en lugar
// de PASA/FALLA, y un escenario ("columnas nuevas guardadas") se registra
// con un INSERT directo en la tabla resultado: también cuenta (ver abajo).
const FUNCIONES_ESCENARIO = [
  'pruebas.ok',
  'pruebas.falla',
  'pruebas.anda',
  'pruebas.sin_cambios',
  'pg_temp.probar',
  'pg_temp.probar_sql',
];

// Un INSERT directo en la tabla de resultados también es un escenario: la
// etiqueta es el primer texto entre comillas después del INSERT.
const INSERT_RESULTADO = /^insert into (?:pruebas\.)?resultado \((?:caso|escenario)\b/im;

// Filas de la lista de la propuesta V6.1 (6.3): PA-01 a PA-11, con PA-03a a
// PA-03e. Las PA-12 a PA-15 las agregó el equipo.
const ULTIMA_FILA_PROPUESTA = 11;

// ---------------------------------------------------------------------
// Lectura
// ---------------------------------------------------------------------

const escaparRegex = (s) => s.replace(/[.*+?^${}()|[\]\\]/g, '\\$&');

// Llamada al principio de una sentencia con una etiqueta literal como primer
// argumento. Las llamadas internas de las ayudas (perform pruebas.ok(p_caso, …))
// no tienen etiqueta literal y no cuentan.
const LLAMADA = new RegExp(
  `^select\\s+(${FUNCIONES_ESCENARIO.map(escaparRegex).join('|')})\\(\\s*'((?:[^']|'')*)'`,
  'gim',
);

// Etiqueta: [PA-xx] [VÁLIDO] [n.n] texto
const ETIQUETA = /^(?:(PA-\d{2}[a-e]?)\s+)?(?:(VÁLIDO)\s+)?(?:(\d+\.\d+)\s+)?(.*)$/su;

function leerEscenarios(archivo) {
  const texto = fs.readFileSync(path.join(CARPETA_PRUEBAS, archivo), 'utf8').replace(/\r\n/g, '\n');
  const encontrados = [];

  for (const m of texto.matchAll(LLAMADA)) {
    encontrados.push({ pos: m.index, funcion: m[1], etiqueta: m[2].replace(/''/g, "'") });
  }

  const insert = new RegExp(INSERT_RESULTADO.source, 'gim');
  for (const m of texto.matchAll(insert)) {
    const resto = texto.slice(m.index + m[0].length);
    const literal = /'((?:[^']|'')*)'/.exec(resto.slice(resto.indexOf(')') + 1));
    if (literal) {
      encontrados.push({ pos: m.index, funcion: 'insert into resultado', etiqueta: literal[1].replace(/''/g, "'") });
    }
  }

  return encontrados
    .sort((a, b) => a.pos - b.pos)
    .map(({ pos, funcion, etiqueta }) => {
      const [, codigo, valido, numero, resto] = ETIQUETA.exec(etiqueta);
      const linea = texto.slice(0, pos).split('\n').length;
      return { archivo, linea, funcion, etiqueta, codigo: codigo ?? null, valido: Boolean(valido), numero: numero ?? null, resto };
    });
}

function leerMatriz() {
  const filas = [];
  for (const linea of fs.readFileSync(MATRIZ, 'utf8').split(/\r?\n/)) {
    const m = /^\|\s*(PA-\d{2}[a-e]?)\s*\|\s*(.*?)\s*\|\s*$/.exec(linea);
    if (m) filas.push({ id: m[1], escenario: m[2] });
  }
  return filas;
}

// "0001_0004_base_y_vinculacion.sql" → "0001 a 0004"; "0005_s8_….sql" → "0005"
function nombreCorto(archivo) {
  const m = /^(\d{4})(?:_(\d{4}))?_/.exec(archivo);
  return m[2] ? `${m[1]} a ${m[2]}` : m[1];
}

function compararNumeros(a, b) {
  const [a1, a2] = a.split('.').map(Number);
  const [b1, b2] = b.split('.').map(Number);
  return a1 - b1 || a2 - b2;
}

function git(comando) {
  try {
    return execSync(`git ${comando}`, { cwd: RAIZ, encoding: 'utf8', stdio: ['ignore', 'pipe', 'ignore'] }).trim();
  } catch {
    return null;
  }
}

// ---------------------------------------------------------------------
// Conteo y controles
// ---------------------------------------------------------------------

const archivos = fs
  .readdirSync(CARPETA_PRUEBAS)
  .filter((a) => /^0.*\.sql$/.test(a) && a !== '00_simular_supabase.sql')
  .sort();

const escenarios = archivos.flatMap(leerEscenarios);
const matriz = leerMatriz();
const idsMatriz = new Set(matriz.map((f) => f.id));

const errores = [];

if (matriz.length === 0) errores.push(`No se encontró la tabla de filas en ${path.relative(RAIZ, MATRIZ)}.`);

for (const e of escenarios) {
  if (e.codigo && !idsMatriz.has(e.codigo)) {
    errores.push(`${e.archivo}:${e.linea} usa ${e.codigo}, que no está en la matriz: "${e.etiqueta}"`);
  }
  if (e.codigo && !e.numero) {
    errores.push(`${e.archivo}:${e.linea} tiene código ${e.codigo} pero no número: "${e.etiqueta}"`);
  }
}

for (const fila of matriz) {
  if (!escenarios.some((e) => e.codigo === fila.id)) {
    errores.push(`La fila ${fila.id} de la matriz no tiene ningún escenario.`);
  }
}

for (const archivo of archivos) {
  const vistos = new Map();
  for (const e of escenarios.filter((x) => x.archivo === archivo && x.numero)) {
    if (vistos.has(e.numero)) {
      errores.push(`${archivo}: el número ${e.numero} se repite (líneas ${vistos.get(e.numero)} y ${e.linea}).`);
    } else {
      vistos.set(e.numero, e.linea);
    }
  }
}

if (errores.length > 0) {
  console.error('La matriz PA no pasa los controles:');
  for (const e of errores) console.error(`  - ${e}`);
  console.error(`No se escribió ${path.relative(RAIZ, SALIDA)}.`);
  process.exit(1);
}

// ---------------------------------------------------------------------
// Salida
// ---------------------------------------------------------------------

const indebidos = (lista) => lista.filter((e) => e.codigo).length;
const total = escenarios.length;
const totalIndebidos = indebidos(escenarios);

const porArchivo = archivos.map((archivo) => {
  const lista = escenarios.filter((e) => e.archivo === archivo);
  return { archivo, total: lista.length, indebidos: indebidos(lista), validos: lista.length - indebidos(lista) };
});

const porFila = matriz.map((fila) => {
  const lista = escenarios.filter((e) => e.codigo === fila.id);
  const grupos = archivos
    .map((archivo) => {
      const numeros = lista.filter((e) => e.archivo === archivo).map((e) => e.numero).sort(compararNumeros);
      return numeros.length ? `${nombreCorto(archivo)}: ${numeros.join(', ')}` : null;
    })
    .filter(Boolean);
  return { ...fila, grupos, cantidad: lista.length };
});

const esPropuesta = (id) => Number(id.slice(3, 5)) <= ULTIMA_FILA_PROPUESTA;
const filasPropuesta = porFila.filter((f) => esPropuesta(f.id));
const filasEquipo = porFila.filter((f) => !esPropuesta(f.id));
const suma = (lista) => lista.reduce((s, f) => s + f.cantidad, 0);
const rango = (lista) => `${lista[0].id} a ${lista.at(-1).id}`;

const hoy = new Date();
const fecha = [hoy.getDate(), hoy.getMonth() + 1].map((n) => String(n).padStart(2, '0')).join('/') + `/${hoy.getFullYear()}`;
const commit = git('rev-parse --short HEAD');
const cambiosLocales = git('status --porcelain -- supabase/tests docs/matriz-pa.md');
const origen = commit
  ? `commit \`${commit}\`${cambiosLocales ? ', con cambios sin commitear en `supabase/tests/` o en la matriz' : ''}`
  : 'commit no disponible';

const celda = (s) => s.replace(/\|/g, '\\|');

const md = [
  '# Conteo de la matriz PA',
  '',
  '> No editar a mano: lo genera `npm run pa:contar` (`scripts/contar-pa.mjs`).',
  '',
  `Generado el ${fecha}, ${origen}.`,
  '',
  'Cuenta los escenarios escritos en `supabase/tests/0*.sql` (salvo `00_simular_supabase.sql`) y los agrupa por fila de `docs/matriz-pa.md`. Un escenario es de acceso indebido si su etiqueta empieza con un código PA; si no, es válido. Que todos den PASA se comprueba corriendo los archivos en el Postgres local (`supabase/tests/README.md`).',
  '',
  `Funciones que cuentan como escenario: ${FUNCIONES_ESCENARIO.map((f) => `\`${f}\``).join(', ')} y el INSERT directo en \`resultado\` de la 0006.`,
  '',
  '## Por archivo',
  '',
  '| Archivo | Escenarios | De acceso indebido | Válidos |',
  '| --- | ---: | ---: | ---: |',
  ...porArchivo.map((f) => `| \`${f.archivo}\` | ${f.total} | ${f.indebidos} | ${f.validos} |`),
  `| **Total** | **${total}** | **${totalIndebidos}** | **${total - totalIndebidos}** |`,
  '',
  '## Por fila de la matriz',
  '',
  'Los números son los de cada archivo (`<sección>.<n>`).',
  '',
  '| ID | Escenario de acceso indebido | Escenarios que lo verifican | Cantidad |',
  '| --- | --- | --- | ---: |',
  ...porFila.map((f) => `| ${f.id} | ${celda(f.escenario)} | ${f.grupos.join('; ')} | ${f.cantidad} |`),
  `| **Total** | | | **${suma(porFila)}** |`,
  '',
  '## Origen de las filas',
  '',
  '| Origen | Filas | Escenarios |',
  '| --- | --- | ---: |',
  `| Lista de la propuesta V6.1 (6.3) | ${rango(filasPropuesta)} (${filasPropuesta.length} filas, con PA-03a a PA-03e y PA-04) | ${suma(filasPropuesta)} |`,
  `| Agregadas por el equipo | ${rango(filasEquipo)} (${filasEquipo.length} filas) | ${suma(filasEquipo)} |`,
  `| **Total** | ${porFila.length} filas | **${suma(porFila)}** |`,
  '',
].join('\n');

fs.writeFileSync(SALIDA, md);

console.log(`Escenarios: ${total} (${totalIndebidos} de acceso indebido, ${total - totalIndebidos} válidos)`);
for (const f of porArchivo) {
  console.log(`  ${f.archivo.padEnd(36)} ${String(f.total).padStart(3)}  indebidos ${String(f.indebidos).padStart(3)}  válidos ${String(f.validos).padStart(3)}`);
}
console.log(`Lista de la propuesta (${rango(filasPropuesta)}): ${suma(filasPropuesta)}`);
console.log(`Agregadas por el equipo (${rango(filasEquipo)}): ${suma(filasEquipo)}`);
const sinNumero = escenarios.filter((e) => !e.numero).length;
if (sinNumero) console.log(`Aviso: ${sinNumero} escenarios válidos sin número.`);
console.log(`Controles: OK. Escrito ${path.relative(RAIZ, SALIDA)}.`);
