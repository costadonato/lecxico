// =====================================================================
// Lecxico · Postgres local descartable para las pruebas SQL
// =====================================================================
//
// Uso:
//   npm run pg:levantar   crea el servidor (la primera vez) y lo levanta
//   npm run pg:estado     dice si está levantado y dónde
//   npm run pg:apagar     lo apaga
//
// Datos en <carpeta temporal>/lecxico-pg, log en <carpeta temporal>/
// lecxico-pg.log, puerto 55432. No toca el servicio de Postgres instalado
// ni necesita su contraseña: el servidor es propio y acepta al usuario
// postgres sin contraseña, solo desde esta máquina (-A trust).
// NUNCA contra Supabase.
// =====================================================================

import { spawnSync } from 'node:child_process';
import fs from 'node:fs';
import {
  ARCHIVO_LOG,
  CARPETA_DATOS,
  ErrorLocal,
  PUERTO,
  color,
  entornoPg,
  programa,
  psql,
  servidorDisponible,
  terminarConError,
} from './sql-local.mjs';

function correr(nombre, args, { mostrar = false } = {}) {
  // pg_ctl start deja corriendo al servidor: con stdio 'ignore' el servidor
  // no hereda las tuberías de Node y spawnSync no se queda esperando.
  const r = spawnSync(programa(nombre), args, {
    env: entornoPg(),
    stdio: mostrar ? 'inherit' : 'ignore',
    windowsHide: true,
  });
  if (r.error) throw new ErrorLocal(`No se pudo ejecutar ${nombre}: ${r.error.message}`);
  return r.status;
}

// pg_ctl status: 0 levantado, 3 apagado, 4 sin carpeta de datos válida.
const estaLevantado = () => fs.existsSync(CARPETA_DATOS) && correr('pg_ctl', ['status', '-D', CARPETA_DATOS]) === 0;

function colaDelLog() {
  try {
    return fs.readFileSync(ARCHIVO_LOG, 'utf8').trim().split(/\r?\n/).slice(-10).join('\n');
  } catch {
    return '(no hay log)';
  }
}

async function esperarConexion(segundos = 20) {
  const limite = Date.now() + segundos * 1000;
  while (Date.now() < limite) {
    if (await servidorDisponible()) return true;
    await new Promise((r) => setTimeout(r, 300));
  }
  return false;
}

async function levantar() {
  if (!fs.existsSync(CARPETA_DATOS)) {
    console.log(`Creando el servidor en ${CARPETA_DATOS} …`);
    const codigo = correr('initdb', ['-D', CARPETA_DATOS, '-U', 'postgres', '-A', 'trust', '-E', 'UTF8', '--locale=C'], { mostrar: false });
    if (codigo !== 0) throw new ErrorLocal(`initdb terminó con código ${codigo}. Borrá ${CARPETA_DATOS} y probá de nuevo.`);
  }
  if (estaLevantado()) {
    console.log(color.verde(`El Postgres local ya estaba levantado (puerto ${PUERTO}).`));
    return;
  }
  if (await servidorDisponible()) {
    throw new ErrorLocal(
      `Ya hay otro Postgres escuchando en el puerto ${PUERTO} y no es el de ${CARPETA_DATOS}.\n` +
        'Apagalo antes de seguir.',
    );
  }
  console.log(`Levantando el Postgres local en el puerto ${PUERTO} …`);
  const codigo = correr('pg_ctl', ['start', '-D', CARPETA_DATOS, '-o', `-p ${PUERTO}`, '-l', ARCHIVO_LOG, '-w']);
  if (codigo !== 0 || !(await esperarConexion())) {
    throw new ErrorLocal(`No se pudo levantar el Postgres local. Últimas líneas de ${ARCHIVO_LOG}:\n${colaDelLog()}`);
  }
  console.log(color.verde(`Listo: Postgres local en localhost:${PUERTO}.`));
}

async function apagar() {
  if (!estaLevantado()) {
    console.log('El Postgres local no estaba levantado.');
    return;
  }
  const codigo = correr('pg_ctl', ['stop', '-D', CARPETA_DATOS, '-m', 'fast', '-w']);
  if (codigo !== 0) throw new ErrorLocal(`pg_ctl stop terminó con código ${codigo}.`);
  console.log(color.verde('Postgres local apagado.'));
}

async function estado() {
  console.log(`Datos:  ${CARPETA_DATOS}${fs.existsSync(CARPETA_DATOS) ? '' : ' (no existe: se crea con npm run pg:levantar)'}`);
  console.log(`Log:    ${ARCHIVO_LOG}`);
  console.log(`Puerto: ${PUERTO}`);
  if (estaLevantado() && (await servidorDisponible())) {
    const r = await psql(['-At', '-c', 'show server_version'], { base: 'postgres' });
    console.log(color.verde(`Levantado · PostgreSQL ${r.stdout.trim()}`));
  } else {
    console.log(color.amarillo('Apagado. Para levantarlo: npm run pg:levantar'));
  }
}

const ACCIONES = { levantar, apagar, estado };
const accion = ACCIONES[process.argv[2]];
if (!accion) {
  console.error('Uso: node scripts/pg-local.mjs levantar | apagar | estado');
  process.exit(1);
}
accion().catch(terminarConError);
