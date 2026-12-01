import { describe, expect, it } from "vitest"
import {
  EDAD_ETAPA,
  ETAPAS_POR_NIVEL,
  GRADOS_PRUEBA,
  NINO_PRUEBA,
  accesoPrueba,
  etiquetaEtapa,
  leerEtapaPrueba,
  recomendacionPrueba,
  rutaPruebaEntrenamiento,
  rutaPruebaTest,
} from "./prueba"
import { JUEGOS } from "@/lib/entrenamiento/juegos"
import { ETAPAS_ESCOLARES } from "@/lib/test/bloques"

describe("leerEtapaPrueba", () => {
  it("acepta las cinco etapas escolares", () => {
    for (const { valor } of ETAPAS_ESCOLARES) expect(leerEtapaPrueba(valor)).toBe(valor)
  })

  it("cualquier otro valor da null", () => {
    for (const valor of [null, undefined, "", "SALA_4", "cuarto", "sala_4 ", "1", "__proto__", "toString"]) {
      expect(leerEtapaPrueba(valor)).toBeNull()
    }
  })
})

describe("etiquetaEtapa", () => {
  it("lleva la edad al lado", () => {
    expect(ETAPAS_ESCOLARES.map((e) => etiquetaEtapa(e.valor))).toEqual([
      "Sala de 4 · 4 años",
      "Sala de 5 · 5 años",
      "1er grado · 6 años",
      "2do grado · 7 años",
      "3er grado · 8 años",
    ])
  })

  it("un valor que no es una etapa (forzado) muestra el valor crudo", () => {
    // @ts-expect-error: valor fuera del tipo, por si llega uno de la base vieja
    expect(etiquetaEtapa("cuarto")).toBe("cuarto · undefined años")
  })

  it("todas las etapas tienen edad", () => {
    expect(Object.keys(EDAD_ETAPA).sort()).toEqual(ETAPAS_ESCOLARES.map((e) => e.valor).sort())
  })
})

describe("ETAPAS_POR_NIVEL", () => {
  it("agrupa las salas en inicial y los grados en primario", () => {
    expect(ETAPAS_POR_NIVEL).toEqual([
      { nivel: "inicial", titulo: "Nivel inicial", etapas: ["sala_4", "sala_5"] },
      { nivel: "primario", titulo: "Nivel primario", etapas: ["primero", "segundo", "tercero"] },
    ])
  })
})

describe("GRADOS_PRUEBA", () => {
  it("los 14 juegos con los 3 grados habilitados", () => {
    expect(Object.keys(GRADOS_PRUEBA).sort()).toEqual(Object.keys(JUEGOS).sort())
    expect(Object.values(GRADOS_PRUEBA).every((g) => g === 3)).toBe(true)
  })
})

describe("NINO_PRUEBA", () => {
  it("es el nombre de las bandas", () => {
    expect(`${NINO_PRUEBA.nombre} ${NINO_PRUEBA.apellido}`).toBe("Niño de prueba")
  })
})

describe("rutas", () => {
  it("catálogo de prueba de la etapa", () => {
    expect(rutaPruebaEntrenamiento("sala_5")).toBe("/entrenar/prueba?etapa=sala_5")
  })

  it("una partida de prueba, con grado 1 por defecto", () => {
    expect(rutaPruebaEntrenamiento("segundo", "rima")).toBe("/entrenar/prueba/rima?etapa=segundo&grado=1")
    expect(rutaPruebaEntrenamiento("tercero", "eco", 3)).toBe("/entrenar/prueba/eco?etapa=tercero&grado=3")
  })

  it("codifica el código del juego", () => {
    expect(rutaPruebaEntrenamiento("sala_4", "a/b", 2)).toBe("/entrenar/prueba/a%2Fb?etapa=sala_4&grado=2")
  })

  it("la evaluación de prueba va a la página del nivel de la etapa", () => {
    expect(rutaPruebaTest("sala_4")).toBe("/test/inicial?prueba=sala_4")
    expect(rutaPruebaTest("sala_5")).toBe("/test/inicial?prueba=sala_5")
    expect(rutaPruebaTest("primero")).toBe("/test/primaria?prueba=primero")
    expect(rutaPruebaTest("segundo")).toBe("/test/primaria?prueba=segundo")
    expect(rutaPruebaTest("tercero")).toBe("/test/primaria?prueba=tercero")
  })
})

describe("accesoPrueba", () => {
  it("una etapa del nivel de la página entra", () => {
    expect(accesoPrueba("sala_4", "inicial")).toEqual({ permitido: true, etapa: "sala_4" })
    expect(accesoPrueba("tercero", "primario")).toEqual({ permitido: true, etapa: "tercero" })
  })

  it("una etapa de otro nivel se deniega con el aviso de siempre", () => {
    expect(accesoPrueba("segundo", "inicial")).toEqual({
      permitido: false,
      motivo: "Por su etapa escolar, al niño de prueba le corresponde la evaluación de nivel Primario.",
    })
    expect(accesoPrueba("sala_5", "primario")).toEqual({
      permitido: false,
      motivo: "Por su etapa escolar, al niño de prueba le corresponde la evaluación de nivel Inicial.",
    })
  })

  it("una etapa inválida se deniega sin motivo propio", () => {
    expect(accesoPrueba("cuarto", "primario")).toEqual({ permitido: false, motivo: null })
    expect(accesoPrueba(null, "inicial")).toEqual({ permitido: false, motivo: null })
  })
})

describe("recomendacionPrueba", () => {
  const bloque = (bloque_codigo: string, orden: number, correctas: number, total: number) =>
    ({ bloque_codigo, orden, correctas, total }) as Parameters<typeof recomendacionPrueba>[1][number]

  it("inicial: solo los bloques en intermedio o a observar, con sus juegos", () => {
    const r = recomendacionPrueba(
      "inicial",
      [
        bloque("discriminacion_auditiva", 1, 6, 6), // correcto
        bloque("conciencia_fonologica", 2, 1, 3), // intermedio
        bloque("conciencia_silabica", 3, 0, 7), // a observar
        bloque("memoria_fonologica", 4, 4, 4), // correcto
      ],
      "sala_4",
    )
    expect(r.map((b) => [b.bloque, b.franja])).toEqual([
      ["conciencia_fonologica", "intermedio"],
      ["conciencia_silabica", "a_observar"],
    ])
    expect(r[0].juegos.length).toBeGreaterThan(0)
  })

  it("todo correcto: sin recomendación", () => {
    expect(recomendacionPrueba("inicial", [bloque("discriminacion_auditiva", 1, 6, 6)], "sala_5")).toEqual([])
  })

  it("primario: el corte por grado usa la etapa elegida", () => {
    const correspondencia = [bloque("correspondencia_sonido_letra", 6, 5, 6)]
    // 5 de 6 es correcto en 1.º y intermedio en 2.º.
    expect(recomendacionPrueba("primario", correspondencia, "primero")).toEqual([])
    expect(recomendacionPrueba("primario", correspondencia, "segundo").map((b) => b.franja)).toEqual(["intermedio"])
  })

  it("denominación rápida del primario incluye Nombrá rápido entre sus juegos", () => {
    const r = recomendacionPrueba(
      "primario",
      [{ ...bloque("denominacion_rapida", 9, 90, 100), tiempo_ms: 200_000, errores: 10 }],
      "tercero",
    )
    expect(r.map((b) => b.franja)).toEqual(["a_observar"])
    expect(r[0].juegos.map((j) => j.codigo)).toContain("nombra")
  })

  it("un bloque sin juegos en el catálogo del nivel queda con la lista vacía", () => {
    // Comprensión lectora no existe en inicial: no tiene corte, así que no se recomienda.
    expect(recomendacionPrueba("inicial", [bloque("comprension_lectora", 5, 0, 3)], "sala_4")).toEqual([])
  })
})
