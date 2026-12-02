import { describe, expect, it } from "vitest"

import { iniciarRondas, reducirRondas, resultadoRondas } from "@/lib/entrenamiento/rondas"
import {
  TEXTO_REVISAR_SELECCION,
  anotarIntento,
  pasoSeleccion,
  puntajeSeleccion,
  resultadoSeleccion,
  seleccionPerfecta,
  type RegistroSeleccion,
} from "@/lib/entrenamiento/seleccion"

describe("puntajeSeleccion", () => {
  it("todo encontrado y nada de más: perfecta", () => {
    const p = puntajeSeleccion({ objetivos: [2, 5], marcados: [5, 2] })
    expect(p).toEqual({ encontrados: 2, equivocados: 0, omitidos: 0, correctas: 2, total: 2 })
    expect(seleccionPerfecta(p)).toBe(true)
  })

  it("marcar todo no da 100 %: cada marca equivocada suma al total", () => {
    const p = puntajeSeleccion({ objetivos: [1], marcados: [0, 1, 2, 3, 4] })
    expect(p).toEqual({ encontrados: 1, equivocados: 4, omitidos: 0, correctas: 1, total: 5 })
    expect(seleccionPerfecta(p)).toBe(false)
  })

  it("sin marcar nada: 0 encontradas", () => {
    const p = puntajeSeleccion({ objetivos: [3, 4], marcados: [] })
    expect(p).toEqual({ encontrados: 0, equivocados: 0, omitidos: 2, correctas: 0, total: 2 })
    expect(seleccionPerfecta(p)).toBe(false)
  })

  it("se identifica por índice: dos palabras iguales son distintas", () => {
    // "el" en 0 y en 4; solo la de 4 es objetivo.
    expect(puntajeSeleccion({ objetivos: [4], marcados: [0] })).toMatchObject({ encontrados: 0, equivocados: 1, omitidos: 1 })
  })

  it("los repetidos no cuentan dos veces", () => {
    expect(puntajeSeleccion({ objetivos: [1, 1], marcados: [1, 1] }).total).toBe(1)
  })
})

describe("resultadoSeleccion", () => {
  it("suma los puntajes de cada ronda (no las rondas perfectas) y guarda lo marcado", () => {
    let e = iniciarRondas(["a", "b"])
    e = reducirRondas(e, { tipo: "resolver", correcta: true })
    e = reducirRondas(e, { tipo: "siguiente" })
    e = reducirRondas(e, { tipo: "resolver", correcta: false })
    e = reducirRondas(e, { tipo: "siguiente" })
    const r = resultadoSeleccion(resultadoRondas(e), [
      { marcados: [3], puntaje: puntajeSeleccion({ objetivos: [3], marcados: [3] }) },
      { marcados: [5, 1], puntaje: puntajeSeleccion({ objetivos: [1, 2], marcados: [5, 1] }) },
    ])
    expect(r.correctas).toBe(2) // 1 + 1
    expect(r.total).toBe(4) // 1 + (2 objetivos + 1 equivocado)
    expect(r.detalle).toEqual([
      { item: "a", correcta: true, intentos: 1, marcados: [3], encontrados: 1, equivocados: 0, omitidos: 0 },
      { item: "b", correcta: false, intentos: 1, marcados: [1, 5], encontrados: 1, equivocados: 1, omitidos: 1 },
    ])
  })

  it("una ronda sin selección registrada queda vacía", () => {
    let e = iniciarRondas(["a"])
    e = reducirRondas(e, { tipo: "resolver", correcta: false })
    const r = resultadoSeleccion(resultadoRondas(e), [])
    expect(r.detalle[0]).toMatchObject({ marcados: [], encontrados: 0 })
    expect([r.correctas, r.total]).toEqual([0, 0])
  })
})

describe("segunda oportunidad (corrección del 26/11)", () => {
  const perfecta = puntajeSeleccion({ objetivos: [1, 2], marcados: [1, 2] })
  const falta = puntajeSeleccion({ objetivos: [1, 2], marcados: [1] })
  const sobra = puntajeSeleccion({ objetivos: [1, 2], marcados: [1, 2, 3] })

  it("el aviso no dice cuáles faltan ni cuáles sobran", () => {
    expect(TEXTO_REVISAR_SELECCION).toBe("Revisá: te falta encontrar alguno o marcaste alguno de más.")
  })

  it("primer intento perfecto: correcta, sin segunda oportunidad", () => {
    expect(pasoSeleccion("esperando", perfecta)).toEqual({ accion: { tipo: "responder", correcta: true }, segundaOportunidad: false })
  })

  it("primer intento no perfecto (falta o sobra): segunda oportunidad", () => {
    for (const p of [falta, sobra]) {
      expect(pasoSeleccion("esperando", p)).toEqual({ accion: { tipo: "responder", correcta: false }, segundaOportunidad: true })
    }
  })

  it("en la segunda oportunidad se corrige siempre", () => {
    expect(pasoSeleccion("reintento", perfecta)).toEqual({ accion: { tipo: "responder", correcta: true }, segundaOportunidad: false })
    expect(pasoSeleccion("reintento", falta)).toEqual({ accion: { tipo: "responder", correcta: false }, segundaOportunidad: false })
    // También si se terminó el tiempo en la segunda oportunidad.
    expect(pasoSeleccion("reintento", falta, { agotado: true }).segundaOportunidad).toBe(false)
  })

  it("si el tiempo se terminó en el primer intento: sin segunda oportunidad", () => {
    expect(pasoSeleccion("esperando", falta, { agotado: true })).toEqual({
      accion: { tipo: "resolver", correcta: false },
      segundaOportunidad: false,
    })
    // Perfecta justo al terminarse el tiempo: correcta.
    expect(pasoSeleccion("esperando", perfecta, { agotado: true }).accion).toEqual({ tipo: "responder", correcta: true })
  })

  it("anotarIntento: el primero y después el de la segunda oportunidad", () => {
    const primero = anotarIntento(undefined, { marcados: [1], puntaje: falta })
    expect(primero).toEqual({ marcados: [1], puntaje: falta })
    const segundo = anotarIntento(primero, { marcados: [1, 2], puntaje: perfecta })
    expect(segundo).toEqual({ marcados: [1], puntaje: falta, reintento: { marcados: [1, 2], puntaje: perfecta } })
  })

  it("la ronda que necesitó la segunda oportunidad cuenta como error y suma el puntaje del primer intento", () => {
    let e = iniciarRondas(["a", "b"])
    const registros: RegistroSeleccion[] = []
    // Ronda a: primero le falta una, después la encuentra (perfecta).
    let paso = pasoSeleccion(e.fase, falta)
    registros[0] = anotarIntento(undefined, { marcados: [1], puntaje: falta })
    e = reducirRondas(e, paso.accion)
    expect(e.fase).toBe("reintento")
    paso = pasoSeleccion(e.fase, perfecta)
    registros[0] = anotarIntento(registros[0], { marcados: [2, 1], puntaje: perfecta })
    e = reducirRondas(e, paso.accion)
    expect(e.fase).toBe("acierto")
    e = reducirRondas(e, { tipo: "siguiente" })
    // Ronda b: perfecta de entrada.
    paso = pasoSeleccion(e.fase, perfecta)
    registros[1] = anotarIntento(undefined, { marcados: [1, 2], puntaje: perfecta })
    e = reducirRondas(e, paso.accion)
    e = reducirRondas(e, { tipo: "siguiente" })

    const r = resultadoSeleccion(resultadoRondas(e), registros)
    expect(r.correctas).toBe(3) // 1 (primer intento de a) + 2
    expect(r.total).toBe(4)
    expect(r.detalle).toEqual([
      {
        item: "a",
        correcta: false,
        intentos: 2,
        marcados: [1],
        encontrados: 1,
        equivocados: 0,
        omitidos: 1,
        reintento: { marcados: [1, 2], encontrados: 2, equivocados: 0, omitidos: 0 },
      },
      { item: "b", correcta: true, intentos: 1, marcados: [1, 2], encontrados: 2, equivocados: 0, omitidos: 0 },
    ])
  })

  it("una ronda sin registro en el medio no suma", () => {
    let e = iniciarRondas(["a", "b"])
    e = reducirRondas(e, { tipo: "resolver", correcta: false })
    e = reducirRondas(e, { tipo: "siguiente" })
    e = reducirRondas(e, { tipo: "resolver", correcta: true })
    const r = resultadoSeleccion(resultadoRondas(e), [undefined, { marcados: [1, 2], puntaje: perfecta }])
    expect([r.correctas, r.total]).toEqual([2, 2])
    expect(r.detalle[0]).toMatchObject({ marcados: [], encontrados: 0 })
  })
})
