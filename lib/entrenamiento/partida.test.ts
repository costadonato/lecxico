import { describe, expect, it } from "vitest"

import { itemsDe } from "@/lib/entrenamiento/bancos"
import { JUEGOS } from "@/lib/entrenamiento/juegos"
import { JUEGOS_GENERADOS, armarPartida } from "@/lib/entrenamiento/partida"
import type { ItemLee } from "@/lib/entrenamiento/lee"

function semilla(n: number) {
  let s = n
  return () => {
    s = (s * 1664525 + 1013904223) % 2 ** 32
    return s / 2 ** 32
  }
}

describe("armarPartida", () => {
  it("los juegos con banco toman los ítems de la partida del banco del grado", () => {
    const items = armarPartida("rompe", "primario", 3, semilla(1))
    expect(items).toHaveLength(JUEGOS.rompe.niveles.primario!.partida[3])
    const ids = new Set(itemsDe("rompe", "primario", 3).map((i) => i.id))
    for (const i of items) expect(ids.has(i.id)).toBe(true)
    expect(armarPartida("planeta", "primario", 1, semilla(1))).toHaveLength(8)
    expect(armarPartida("detective", "inicial", 2)).toHaveLength(8)
  })

  it("Memotono, Nombrá rápido y ¡Rápido, tocalo! generan su contenido", () => {
    expect(JUEGOS_GENERADOS).toEqual(["memotono", "nombra", "tocalo", "memopalabras", "ojo_lince", "lluvia"])
    expect(armarPartida("memopalabras", "primario", 2, semilla(3))).toHaveLength(6)
    expect(armarPartida("ojo_lince", "inicial", 1, semilla(3))[0].id).toMatch(/^OJO-1-/)
    expect(armarPartida("lluvia", "primario", 3, semilla(3))).toHaveLength(3)
    expect(armarPartida("memotono", "inicial", 1, semilla(2))[0].id).toMatch(/^MEM-/)
    expect(armarPartida("nombra", "primario", 2, semilla(2)).map((i) => i.id)).toEqual([
      "NOM-primario-2-1",
      "NOM-primario-2-2",
    ])
    expect(armarPartida("tocalo", "inicial", 3, semilla(2))).toHaveLength(12)
  })

  it("un juego que no es del nivel, o sin banco, devuelve una lista vacía", () => {
    expect(armarPartida("rompe", "inicial", 1)).toEqual([])
    expect(armarPartida("palmas", "primario", 1)).toEqual([])
  })
})

describe("armarPartida: Leé y descubrí", () => {
  it("toma 2 historias distintas y las aplana en preguntas", () => {
    for (const grado of [1, 2, 3] as const) {
      const items = armarPartida("lee", "primario", grado, semilla(grado)) as ItemLee[]
      const historias = [...new Set(items.map((i) => i.historia.id))]
      expect(historias).toHaveLength(2)
      expect(items).toHaveLength(grado === 3 ? 8 : 6)
      expect(items.filter((i) => i.esPrimera).map((i) => i.historia.id)).toEqual(historias)
      expect(items.map((i) => i.numeroHistoria)).toEqual(items.map((i) => (i.historia.id === historias[0] ? 1 : 2)))
      expect(new Set(items.map((i) => i.id)).size).toBe(items.length)
    }
  })
})

describe("armarPartida de Detective de sonidos (corrección del 26/11)", () => {
  it("primario, grados 2 y 3: 4 rondas de dos palabras con el banco del grado", () => {
    for (const grado of [2, 3] as const) {
      const items = armarPartida("detective", "primario", grado, semilla(grado)) as unknown as { id: string; palabras: string[]; opciones: string[] }[]
      expect(items).toHaveLength(4)
      const ids = new Set(itemsDe("detective", "primario", grado).map((i) => i.id))
      for (const i of items) {
        expect(i.palabras).toHaveLength(2)
        expect(i.opciones).toHaveLength(4)
        for (const id of i.id.split("+")) expect(ids.has(id)).toBe(true)
      }
    }
  })

  it("primario grado 1 e inicial siguen con una palabra por ronda", () => {
    const p1 = armarPartida("detective", "primario", 1, semilla(1))
    expect(p1).toHaveLength(JUEGOS.detective.niveles.primario!.partida[1])
    expect(p1[0]).toHaveProperty("palabra")
    for (const grado of [1, 2, 3] as const) {
      const inicial = armarPartida("detective", "inicial", grado, semilla(grado))
      expect(inicial).toHaveLength(JUEGOS.detective.niveles.inicial!.partida[grado])
      expect(inicial[0]).toHaveProperty("palabra")
    }
  })
})
