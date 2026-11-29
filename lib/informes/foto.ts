/**
 * La "foto" del informe del tutor (S17b): los datos del niño en el momento
 * del pedido, que se guardan en informe_tutor.datos (0010) y se devuelven
 * al abrir el enlace. Lógica pura: se prueba en foto.test.ts.
 *
 * - Solo lo que imprime el informe del tutor (minimización): datos del
 *   niño, todas las evaluaciones con sus bloques (aciertos, total, y tiempo
 *   y errores de denominación rápida), todas las partidas (juego, nivel,
 *   grado, origen y fecha: sin aciertos ni detalle), las tareas con su
 *   estado y el nombre de cada profesional que registró algo.
 * - SIN franjas, bandas ni recomendación: no se calculan ni se guardan.
 * - Sin ids de la base: ni del niño, ni de los profesionales, ni de las filas.
 * - Las columnas de tareas de la 0009 (fecha_desde, fecha_limite) son
 *   opcionales: entran si la fila las trae.
 */
import type { Nivel } from "@/lib/entrenamiento/juegos"
import type { BloqueCodigo, EtapaEscolar } from "@/lib/test/bloques"

export const VERSION_FOTO = 1

export interface BloqueFoto {
  bloque_codigo: BloqueCodigo
  orden: number
  correctas: number
  total: number
  tiempo_ms: number | null
  errores: number | null
}

export interface EvaluacionFoto {
  fecha: string
  created_at: string
  nivel: Nivel
  /** Quién la tomó ("Nombre Apellido"), o null si borró su cuenta. */
  profesional: string | null
  bloques: BloqueFoto[]
}

export interface PartidaFoto {
  juego: string
  nivel: Nivel
  grado: number
  origen: "consulta" | "tarea" | "practica"
  created_at: string
}

export interface TareaFoto {
  nombre: string | null
  es_mision: boolean
  estado: "pendiente" | "hecha"
  created_at: string
  completada_at: string | null
  /** Desde la 0009 (S15); null si la columna no existe o no tiene valor. */
  fecha_desde: string | null
  fecha_limite: string | null
  /** Quién la asignó, o null si borró su cuenta. */
  profesional: string | null
  juegos: { orden: number; juego: string; grado: number }[]
}

export interface FotoInformeTutor {
  version: typeof VERSION_FOTO
  nino: { nombre: string; apellido: string; fecha_nacimiento: string; etapa_escolar: EtapaEscolar }
  /** De la más vieja a la más nueva. */
  evaluaciones: EvaluacionFoto[]
  /** De la más vieja a la más nueva. */
  partidas: PartidaFoto[]
  /** De la más vieja a la más nueva. */
  tareas: TareaFoto[]
  /** Los profesionales que registraron algo, por nombre, sin repetir. */
  profesionales: string[]
}

/* ------------------------------------------------------------------ */
/*  Filas tal como llegan de la base (service_role)                     */
/* ------------------------------------------------------------------ */

export interface FilasFoto {
  perfil: { nombre: string; apellido: string }
  nino: { fecha_nacimiento: string; etapa_escolar: EtapaEscolar }
  tests: readonly {
    fecha: string
    created_at: string
    nivel: Nivel
    profesional_id: string | null
    test_bloque_resultado: readonly BloqueFoto[] | null
  }[]
  partidas: readonly PartidaFoto[]
  /** entrenamiento_tarea con select("*"): puede traer columnas de más (0009). */
  tareas: readonly (Record<string, unknown> & {
    nombre: string | null
    es_mision: boolean
    estado: "pendiente" | "hecha"
    created_at: string
    completada_at: string | null
    profesional_id: string | null
    entrenamiento_tarea_item: readonly { orden: number; juego: string; grado: number }[] | null
  })[]
  /** id → "Nombre Apellido" de los profesionales. */
  nombres: Readonly<Record<string, string>>
}

const momento = (iso: string) => Date.parse(iso) || 0

/** Una fecha opcional de una columna que puede no existir. */
const fechaOpcional = (valor: unknown): string | null => (typeof valor === "string" && valor ? valor : null)

/** Los ids de profesionales que aparecen en las filas (para buscar sus nombres). */
export function autoresDeFilas(filas: Pick<FilasFoto, "tests" | "tareas">): string[] {
  const ids = [...filas.tests.map((t) => t.profesional_id), ...filas.tareas.map((t) => t.profesional_id)]
  return [...new Set(ids.filter((id): id is string => !!id))]
}

export function armarFoto(filas: FilasFoto): FotoInformeTutor {
  const nombre = (id: string | null) => (id && filas.nombres[id]?.trim()) || null

  const evaluaciones: EvaluacionFoto[] = [...filas.tests]
    .sort((a, b) => momento(a.fecha) - momento(b.fecha) || momento(a.created_at) - momento(b.created_at))
    .map((t) => ({
      fecha: t.fecha,
      created_at: t.created_at,
      nivel: t.nivel,
      profesional: nombre(t.profesional_id),
      bloques: [...(t.test_bloque_resultado ?? [])]
        .sort((a, b) => a.orden - b.orden)
        .map((b) => ({
          bloque_codigo: b.bloque_codigo,
          orden: b.orden,
          correctas: b.correctas,
          total: b.total,
          tiempo_ms: b.tiempo_ms ?? null,
          errores: b.errores ?? null,
        })),
    }))

  const partidas: PartidaFoto[] = [...filas.partidas]
    .sort((a, b) => momento(a.created_at) - momento(b.created_at))
    .map((p) => ({ juego: p.juego, nivel: p.nivel, grado: p.grado, origen: p.origen, created_at: p.created_at }))

  const tareas: TareaFoto[] = [...filas.tareas]
    .sort((a, b) => momento(a.created_at) - momento(b.created_at))
    .map((t) => ({
      nombre: t.nombre,
      es_mision: t.es_mision,
      estado: t.estado,
      created_at: t.created_at,
      completada_at: t.completada_at,
      fecha_desde: fechaOpcional(t.fecha_desde),
      fecha_limite: fechaOpcional(t.fecha_limite),
      profesional: nombre(t.profesional_id),
      juegos: [...(t.entrenamiento_tarea_item ?? [])]
        .sort((a, b) => a.orden - b.orden)
        .map((i) => ({ orden: i.orden, juego: i.juego, grado: i.grado })),
    }))

  const profesionales = [
    ...new Set([...evaluaciones.map((e) => e.profesional), ...tareas.map((t) => t.profesional)].filter((n): n is string => !!n)),
  ].sort((a, b) => a.localeCompare(b, "es"))

  return {
    version: VERSION_FOTO,
    nino: {
      nombre: filas.perfil.nombre,
      apellido: filas.perfil.apellido,
      fecha_nacimiento: filas.nino.fecha_nacimiento,
      etapa_escolar: filas.nino.etapa_escolar,
    },
    evaluaciones,
    partidas,
    tareas,
    profesionales,
  }
}

/** true si `valor` tiene la forma de una foto de esta versión (lo que devuelve la base). */
export function esFotoInforme(valor: unknown): valor is FotoInformeTutor {
  if (!valor || typeof valor !== "object") return false
  const f = valor as Partial<FotoInformeTutor>
  return (
    f.version === VERSION_FOTO &&
    !!f.nino &&
    typeof f.nino === "object" &&
    typeof f.nino.nombre === "string" &&
    Array.isArray(f.evaluaciones) &&
    Array.isArray(f.partidas) &&
    Array.isArray(f.tareas) &&
    Array.isArray(f.profesionales)
  )
}
