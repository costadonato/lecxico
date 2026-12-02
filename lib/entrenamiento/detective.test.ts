import { describe, expect, it } from "vitest"

import { itemsDe, type ItemDetective } from "@/lib/entrenamiento/bancos"
import {
  MAX_ESCUCHAR_DETECTIVE,
  PAUSA_DETECTIVE_MS,
  armarParesDetective,
  detectiveConPares,
  esPar,
  paresCorrectos,
  rondasDePares,
} from "@/lib/entrenamiento/detective"
import { JUEGOS, type Grado } from "@/lib/entrenamiento/juegos"

function semilla(n: number) {
  let s = n
  return () => {
    s = (s * 1664525 + 1013904223) % 2 ** 32
    return s / 2 ** 32
  }
}

describe("detectiveConPares y rondasDePares", () => {
  it("solo primario, grados 2 y 3", () => {
    expect(detectiveConPares("primario", 2)).toBe(true)
    expect(detectiveConPares("primario", 3)).toBe(true)
    expect(detectiveConPares("primario", 1)).toBe(false)
    for (const g of [1, 2, 3] as Grado[]) expect(detectiveConPares("inicial", g)).toBe(false)
  })

  it("la mitad de los ítems, redondeando para arriba", () => {
    expect(rondasDePares(8)).toBe(4)
    expect(rondasDePares(7)).toBe(4)
    expect(rondasDePares(1)).toBe(1)
    expect(rondasDePares(0)).toBe(0)
  })

  it("la pausa es la de primario y se mantienen 3 reproducciones", () => {
    expect(PAUSA_DETECTIVE_MS).toBe(700)
    expect(MAX_ESCUCHAR_DETECTIVE).toBe(3)
  })
})

describe("armarParesDetective con el banco de primario", () => {
  for (const grado of [2, 3] as Grado[]) {
    const banco = itemsDe("detective", "primario", grado)
    const rondas = rondasDePares(JUEGOS.detective.niveles.primario!.partida[grado])

    it(`grado ${grado}: ${rondas} rondas con cualquier semilla, sin repetir palabras`, () => {
      expect(rondas).toBe(4)
      for (let n = 1; n <= 200; n++) {
        const pares = armarParesDetective(banco, rondas, semilla(n))
        expect(pares, `semilla ${n}`).toHaveLength(rondas)
        const todas = pares.flatMap((p) => p.opciones)
        expect(new Set(todas).size, `semilla ${n}`).toBe(todas.length)
      }
    })

    it(`grado ${grado}: cuatro dibujos, las dos palabras y un distractor propio de cada una`, () => {
      const porId = new Map(banco.map((i) => [i.id, i]))
      for (const p of armarParesDetective(banco, rondas, semilla(grado))) {
        const [idA, idB] = p.id.split("+")
        const a = porId.get(idA)!
        const b = porId.get(idB)!
        expect(p.palabras).toEqual([a.palabra, b.palabra])
        expect(p.opciones).toHaveLength(4)
        expect(p.opciones).toEqual(expect.arrayContaining(p.palabras))
        // Un distractor de cada palabra (un mismo dibujo puede ser distractor de las dos).
        const [d1, d2] = p.opciones.filter((o) => !p.palabras.includes(o))
        const deCadaUna =
          (a.distractores.includes(d1) && b.distractores.includes(d2)) || (a.distractores.includes(d2) && b.distractores.includes(d1))
        expect(deCadaUna, p.id).toBe(true)
        expect(p.id).toMatch(/^DET-P\d-\d\d\+DET-P\d-\d\d$/)
      }
    })
  }

  it("con la misma semilla sale la misma partida, con otra cambia", () => {
    const banco = itemsDe("detective", "primario", 2)
    expect(armarParesDetective(banco, 4, semilla(7))).toEqual(armarParesDetective(banco, 4, semilla(7)))
    expect(armarParesDetective(banco, 4, semilla(7))).not.toEqual(armarParesDetective(banco, 4, semilla(8)))
  })
})

describe("armarParesDetective sin contenido suficiente", () => {
  const item = (id: string, palabra: string, distractores: string[]): ItemDetective => ({ id, palabra, distractores })

  it("devuelve las rondas que se pueden armar sin repetir", () => {
    // Todas comparten los distractores x e y: cada ronda los usa a los dos, así que entra una sola.
    const banco = [item("A", "a", ["x", "y"]), item("B", "b", ["x", "y"]), item("C", "c", ["x", "y"]), item("D", "d", ["x", "y"])]
    const pares = armarParesDetective(banco, 2, semilla(1))
    expect(pares).toHaveLength(1)
    expect(new Set(pares[0].opciones)).toEqual(new Set([...pares[0].palabras, "x", "y"]))
  })

  it("descarta pares en los que un distractor es la otra palabra o el mismo distractor", () => {
    // A+B (cada una es el distractor de la otra) y C+D (el mismo distractor) no forman ronda.
    const banco = [item("A", "a", ["b"]), item("B", "b", ["a"]), item("C", "c", ["z"]), item("D", "d", ["z"])]
    for (let n = 1; n <= 20; n++) {
      const pares = armarParesDetective(banco, 2, semilla(n))
      // Las rondas válidas (A o B con C o D) comparten la z: entra una sola.
      expect(pares).toHaveLength(1)
      expect(new Set(pares[0].opciones).size).toBe(4)
      expect(["A+B", "B+A", "C+D", "D+C"]).not.toContain(pares[0].id)
    }
  })

  it("con cero rondas o un banco vacío no arma nada", () => {
    expect(armarParesDetective(itemsDe("detective", "primario", 2), 0)).toEqual([])
    expect(armarParesDetective([], 4)).toEqual([])
  })

  it("corta la búsqueda en un banco grande que no alcanza y devuelve lo mejor que encontró", () => {
    // Cuatro distractores para todas: cada ronda usa dos, así que entran dos rondas y nunca cuatro.
    const banco = Array.from({ length: 16 }, (_, i) => item(`I${i}`, `p${i}`, ["w", "x", "y", "z"]))
    const pares = armarParesDetective(banco, 4, semilla(5))
    expect(pares).toHaveLength(2)
    const todas = pares.flatMap((p) => p.opciones)
    expect(new Set(todas).size).toBe(8)
  })
})

describe("paresCorrectos y esPar", () => {
  const par = { id: "A+B", palabras: ["boca", "gota"] as [string, string], opciones: ["boca", "foca", "gota", "nota"] }

  it("las dos palabras en cualquier orden", () => {
    expect(paresCorrectos(par, ["boca", "gota"])).toBe(true)
    expect(paresCorrectos(par, ["gota", "boca"])).toBe(true)
  })

  it("una sola, un distractor o la misma dos veces no alcanza", () => {
    expect(paresCorrectos(par, ["boca", "foca"])).toBe(false)
    expect(paresCorrectos(par, ["boca"])).toBe(false)
    expect(paresCorrectos(par, ["boca", "boca"])).toBe(false)
    expect(paresCorrectos(par, ["foca", "nota"])).toBe(false)
  })

  it("distingue un par de un ítem del banco", () => {
    expect(esPar(par)).toBe(true)
    expect(esPar({ id: "DET-01", palabra: "sol", distractores: ["sal", "col"] })).toBe(false)
  })
})
