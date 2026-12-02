import { describe, expect, it } from "vitest"

import { segundosRestantes, textoReloj } from "@/lib/entrenamiento/reloj"

describe("textoReloj", () => {
  it("m:ss con los segundos enteros transcurridos", () => {
    expect(textoReloj(0)).toBe("0:00")
    expect(textoReloj(999)).toBe("0:00")
    expect(textoReloj(1000)).toBe("0:01")
    expect(textoReloj(59_999)).toBe("0:59")
    expect(textoReloj(60_000)).toBe("1:00")
    expect(textoReloj(125_400)).toBe("2:05")
  })

  it("nunca negativo ni ilegible", () => {
    expect(textoReloj(-500)).toBe("0:00")
    expect(textoReloj(Number.NaN)).toBe("0:00")
  })
})

describe("segundosRestantes", () => {
  it("redondea para arriba: al empezar se ve el límite entero", () => {
    expect(segundosRestantes(60, 0)).toBe(60)
    expect(segundosRestantes(60, 1)).toBe(60)
    expect(segundosRestantes(60, 999)).toBe(60)
    expect(segundosRestantes(60, 1000)).toBe(59)
    expect(segundosRestantes(30, 29_001)).toBe(1)
  })

  it("llega a 0 al terminarse el tiempo y no baja de 0", () => {
    expect(segundosRestantes(30, 30_000)).toBe(0)
    expect(segundosRestantes(30, 45_000)).toBe(0)
    expect(segundosRestantes(30, -100)).toBe(30)
  })
})
