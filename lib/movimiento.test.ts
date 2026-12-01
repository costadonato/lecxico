import { describe, expect, it } from "vitest"

import { ANIMACIONES } from "@/components/personajes/animaciones"
import { LIMITE_MOVIMIENTO, bucleFinito, duracionTotal } from "@/lib/movimiento"

describe("bucleFinito", () => {
  it("repite el ciclo mientras entre en 5 segundos", () => {
    // 1 + 1 + 1 + 1 + 1 = 5: cuatro repeticiones después del primero.
    expect(bucleFinito({ duration: 1 })).toEqual({ duration: 1, repeat: 4 })
    // 1,1 + 0,6 de pausa: 1,1 + 1,7 + 1,7 = 4,5 (una más daría 6,2).
    expect(bucleFinito({ duration: 1.1, repeatDelay: 0.6 })).toEqual({ duration: 1.1, repeatDelay: 0.6, repeat: 2 })
  })

  it("cuenta la espera inicial dentro del límite", () => {
    // Quedan 3 s: 1,2 + 1,2 = 2,4.
    expect(bucleFinito({ duration: 1.2, delay: 2 })).toEqual({ duration: 1.2, delay: 2, repeat: 1 })
  })

  it("un ciclo más largo que el tiempo que queda se acelera y va una sola vez", () => {
    expect(bucleFinito({ duration: 8 })).toEqual({ duration: 5, repeat: 0 })
    expect(bucleFinito({ duration: 14, delay: 2 })).toEqual({ duration: 3, delay: 2, repeat: 0 })
    // Justo igual al tiempo que queda: una vez, sin cambiar la duración.
    expect(bucleFinito({ duration: 5 })).toEqual({ duration: 5, repeat: 0 })
  })

  it("si la espera ya pasa el límite, no se mueve", () => {
    expect(bucleFinito({ duration: 2, delay: 5 })).toEqual({ duration: 0, delay: 5, repeat: 0 })
    expect(bucleFinito({ duration: 2, delay: 6 })).toEqual({ duration: 0, delay: 6, repeat: 0 })
  })

  it("acepta otro límite y conserva el resto de la transición", () => {
    expect(bucleFinito({ duration: 1, ease: "easeInOut" }, 3)).toEqual({ duration: 1, ease: "easeInOut", repeat: 2 })
  })

  it("nunca pasa del límite (duraciones y esperas de la app)", () => {
    for (const duration of [0.7, 1.1, 1.2, 1.4, 1.6, 2.4, 2.6, 3, 3.6, 4, 5, 6, 8, 9, 10, 12, 14, 16]) {
      for (const delay of [0, 0.15, 0.4, 0.6, 0.9, 1, 1.5, 1.6, 1.8, 2, 2.5, 3]) {
        for (const repeatDelay of [0, 0.3, 0.6, 1.8, 2.2]) {
          const t = bucleFinito({ duration, delay, repeatDelay })
          expect(duracionTotal(t)).toBeLessThanOrEqual(LIMITE_MOVIMIENTO + 1e-9)
          expect(t.repeat).toBeGreaterThanOrEqual(0)
        }
      }
    }
  })

  it("las animaciones de Lex y Lumo terminan en su posición de reposo", () => {
    for (const { animate } of Object.values(ANIMACIONES)) {
      for (const valores of Object.values(animate)) {
        const lista = valores as number[]
        expect(lista[lista.length - 1]).toBe(lista[0])
      }
    }
  })
})

describe("duracionTotal", () => {
  it("suma la espera, los ciclos y las pausas entre ciclos", () => {
    expect(duracionTotal({ duration: 1.4, delay: 0.15, repeatDelay: 0.3, repeat: 2 })).toBeCloseTo(0.15 + 1.4 * 3 + 0.3 * 2)
    expect(duracionTotal({ duration: 2, repeat: 0 })).toBe(2)
  })
})
