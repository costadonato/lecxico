import { describe, expect, it } from "vitest"
import { armarFoto, autoresDeFilas, esFotoInforme, VERSION_FOTO, type FilasFoto } from "./foto"

const PROF_A = "00000000-0000-4000-8000-00000000000a"
const PROF_B = "00000000-0000-4000-8000-00000000000b"

const filas: FilasFoto = {
  perfil: { nombre: "Nico", apellido: "Uno" },
  nino: { fecha_nacimiento: "2020-05-01", etapa_escolar: "sala_5" },
  tests: [
    {
      fecha: "2026-11-10",
      created_at: "2026-11-10T15:00:00Z",
      nivel: "inicial",
      profesional_id: PROF_B,
      test_bloque_resultado: [
        { bloque_codigo: "denominacion_rapida", orden: 5, correctas: 22, total: 24, tiempo_ms: 80_000, errores: 2 },
        { bloque_codigo: "discriminacion_auditiva", orden: 1, correctas: 5, total: 6, tiempo_ms: null, errores: null },
      ],
    },
    { fecha: "2026-09-01", created_at: "2026-09-01T15:00:00Z", nivel: "inicial", profesional_id: null, test_bloque_resultado: null },
  ],
  partidas: [
    { juego: "rima", nivel: "inicial", grado: 2, origen: "practica", created_at: "2026-11-20T10:00:00Z" },
    { juego: "detective", nivel: "inicial", grado: 1, origen: "consulta", created_at: "2026-10-01T10:00:00Z" },
  ],
  tareas: [
    {
      id: "no-va-en-la-foto",
      nino_id: "tampoco",
      nombre: "Rimas",
      es_mision: false,
      estado: "hecha",
      created_at: "2026-11-15T10:00:00Z",
      completada_at: "2026-11-16T10:00:00Z",
      profesional_id: PROF_A,
      fecha_desde: "2026-11-15",
      fecha_limite: "2026-11-22",
      letra: "minuscula",
      entrenamiento_tarea_item: [
        { orden: 2, juego: "detective", grado: 1 },
        { orden: 1, juego: "rima", grado: 2 },
      ],
    },
    {
      nombre: null,
      es_mision: true,
      estado: "pendiente",
      created_at: "2026-10-15T10:00:00Z",
      completada_at: null,
      profesional_id: PROF_B,
      entrenamiento_tarea_item: null,
    },
  ],
  nombres: { [PROF_A]: "Ana Arias", [PROF_B]: "  " },
}

describe("armarFoto", () => {
  const foto = armarFoto(filas)

  it("versión y datos del niño", () => {
    expect(foto.version).toBe(VERSION_FOTO)
    expect(foto.nino).toEqual({ nombre: "Nico", apellido: "Uno", fecha_nacimiento: "2020-05-01", etapa_escolar: "sala_5" })
  })

  it("evaluaciones de la más vieja a la más nueva, con los bloques en orden y el nombre de quien la tomó", () => {
    expect(foto.evaluaciones.map((e) => e.fecha)).toEqual(["2026-09-01", "2026-11-10"])
    expect(foto.evaluaciones[0]).toMatchObject({ profesional: null, bloques: [] })
    expect(foto.evaluaciones[1].bloques.map((b) => b.bloque_codigo)).toEqual(["discriminacion_auditiva", "denominacion_rapida"])
    expect(foto.evaluaciones[1].bloques[1]).toEqual({
      bloque_codigo: "denominacion_rapida",
      orden: 5,
      correctas: 22,
      total: 24,
      tiempo_ms: 80_000,
      errores: 2,
    })
    // Un nombre vacío cuenta como desconocido.
    expect(foto.evaluaciones[1].profesional).toBeNull()
  })

  it("partidas mínimas (sin aciertos ni autor), de la más vieja a la más nueva", () => {
    expect(foto.partidas).toEqual([
      { juego: "detective", nivel: "inicial", grado: 1, origen: "consulta", created_at: "2026-10-01T10:00:00Z" },
      { juego: "rima", nivel: "inicial", grado: 2, origen: "practica", created_at: "2026-11-20T10:00:00Z" },
    ])
  })

  it("tareas con las columnas de la 0009 si existen, sin ids ni columnas de más", () => {
    expect(foto.tareas.map((t) => t.created_at)).toEqual(["2026-10-15T10:00:00Z", "2026-11-15T10:00:00Z"])
    expect(foto.tareas[1]).toEqual({
      nombre: "Rimas",
      es_mision: false,
      estado: "hecha",
      created_at: "2026-11-15T10:00:00Z",
      completada_at: "2026-11-16T10:00:00Z",
      fecha_desde: "2026-11-15",
      fecha_limite: "2026-11-22",
      profesional: "Ana Arias",
      juegos: [
        { orden: 1, juego: "rima", grado: 2 },
        { orden: 2, juego: "detective", grado: 1 },
      ],
    })
    expect(foto.tareas[0]).toMatchObject({ fecha_desde: null, fecha_limite: null, profesional: null, juegos: [] })
  })

  it("sin ningún id de la base ni franjas", () => {
    const json = JSON.stringify(foto)
    expect(json).not.toContain(PROF_A)
    expect(json).not.toContain(PROF_B)
    expect(json).not.toMatch(/"id"|nino_id|profesional_id|franja|banda|recomendacion/)
  })

  it("los profesionales con nombre, sin repetir y ordenados", () => {
    expect(foto.profesionales).toEqual(["Ana Arias"])
  })
})

describe("autoresDeFilas", () => {
  it("los ids de quienes tomaron evaluaciones o asignaron tareas, sin repetir ni nulls", () => {
    expect(autoresDeFilas(filas).sort()).toEqual([PROF_A, PROF_B].sort())
    expect(autoresDeFilas({ tests: [], tareas: [] })).toEqual([])
  })
})

describe("esFotoInforme", () => {
  it("acepta una foto armada", () => {
    expect(esFotoInforme(armarFoto(filas))).toBe(true)
  })

  it("rechaza otras versiones y formas", () => {
    const foto = armarFoto(filas)
    expect(esFotoInforme({ ...foto, version: 2 })).toBe(false)
    expect(esFotoInforme({ ...foto, nino: null })).toBe(false)
    expect(esFotoInforme({ ...foto, nino: { apellido: "x" } })).toBe(false)
    expect(esFotoInforme({ ...foto, evaluaciones: {} })).toBe(false)
    expect(esFotoInforme({ ...foto, partidas: null })).toBe(false)
    expect(esFotoInforme({ ...foto, tareas: "x" })).toBe(false)
    expect(esFotoInforme({ ...foto, profesionales: undefined })).toBe(false)
    expect(esFotoInforme(null)).toBe(false)
    expect(esFotoInforme("foto")).toBe(false)
  })
})
