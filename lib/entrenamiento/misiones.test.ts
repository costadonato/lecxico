import { describe, expect, it } from "vitest"
import { JUEGOS } from "@/lib/entrenamiento/juegos"
import { PERSONAJES } from "@/lib/personajes"
import {
  MARCOS_MISION,
  MISIONES_GENERICAS,
  desafiosDeMisionGenerica,
  desafioJugable,
  estadoInicialMision,
  proximoSinJugar,
  quedaOtroDesafio,
  reducirMision,
  type AccionMision,
  type EstadoMision,
  iconosDe,
  marcoParaTarea,
  misionPorCodigo,
  misionesDelNivel,
  siguienteDesafio,
  tituloMisionPropia,
  type EscenaMision,
  type HistoriaMision,
} from "./misiones"

const escenas = (h: HistoriaMision): EscenaMision[] => [h.intro, ...h.puentes, h.cierre]
const historias: HistoriaMision[] = [...MISIONES_GENERICAS, ...MARCOS_MISION]

describe("catálogo de misiones", () => {
  it("hay 3 misiones genéricas por nivel y 3 marcos", () => {
    expect(misionesDelNivel("inicial").map((m) => m.codigo)).toEqual(["jardin-sonidos", "fiesta-lumo", "viaje-globo"])
    expect(misionesDelNivel("primario").map((m) => m.codigo)).toEqual(["mapa-tesoro", "nave-lumo", "biblioteca-magica"])
    expect(MARCOS_MISION.map((m) => m.codigo)).toEqual(["marco-puertas", "marco-tren", "marco-islas"])
  })

  it("los códigos no se repiten", () => {
    const codigos = historias.map((h) => h.codigo)
    expect(new Set(codigos).size).toBe(codigos.length)
  })

  it("cada misión genérica tiene 3 juegos distintos, del catálogo, de su nivel y que se juegan en casa", () => {
    for (const m of MISIONES_GENERICAS) {
      expect(new Set(m.juegos).size, m.codigo).toBe(3)
      for (const j of m.juegos) {
        expect(JUEGOS[j], `${m.codigo}: ${j}`).toBeDefined()
        expect(JUEGOS[j].niveles[m.nivel], `${m.codigo}: ${j} no es de ${m.nivel}`).toBeDefined()
        expect(JUEGOS[j].soloConsulta, `${m.codigo}: ${j} es de solo consulta`).toBe(false)
      }
    }
  })

  it("cada historia tiene 3 puentes, textos no vacíos y poses que existen", () => {
    for (const h of historias) {
      expect(h.titulo.trim()).not.toBe("")
      expect(h.puentes).toHaveLength(3)
      for (const e of escenas(h)) {
        expect(e.texto.trim(), h.codigo).not.toBe("")
        expect(Object.keys(PERSONAJES[e.personaje].poses), `${h.codigo}: ${e.personaje} ${e.pose}`).toContain(e.pose)
      }
    }
  })

  it("intro con Lex volando o Lumo holograma; cierre festejando", () => {
    for (const h of historias) {
      expect(["volando", "holograma"]).toContain(h.intro.pose)
      expect(h.cierre.pose).toBe("festejando")
      for (const p of h.puentes) expect(["explicando", "alentando"]).toContain(p.pose)
    }
  })

  it("misionPorCodigo", () => {
    expect(misionPorCodigo("nave-lumo")?.nivel).toBe("primario")
    expect(misionPorCodigo("no-existe")).toBeUndefined()
    expect(misionPorCodigo("marco-tren")).toBeUndefined()
  })
})

describe("marcoParaTarea", () => {
  it("la misma tarea da siempre el mismo marco", () => {
    const id = "8f0c2a9e-1b3d-4c5e-9f7a-2b4d6e8f0a1c"
    expect(marcoParaTarea(id)).toBe(marcoParaTarea(id))
  })

  it("elige por la suma de los códigos de los caracteres, módulo 3", () => {
    // "a" = 97 → 1; "b" = 98 → 2; "c" = 99 → 0
    expect(marcoParaTarea("a").codigo).toBe("marco-tren")
    expect(marcoParaTarea("b").codigo).toBe("marco-islas")
    expect(marcoParaTarea("c").codigo).toBe("marco-puertas")
    expect(marcoParaTarea("").codigo).toBe("marco-puertas")
  })

  it("tituloMisionPropia usa el nombre o el título del marco", () => {
    expect(tituloMisionPropia({ id: "c", nombre: "Repaso" })).toBe("Misión de Lex y Lumo: Repaso")
    expect(tituloMisionPropia({ id: "c", nombre: null })).toBe("Misión de Lex y Lumo: Las tres puertas del castillo")
    expect(tituloMisionPropia({ id: "a", nombre: "  " })).toBe("Misión de Lex y Lumo: El tren de las estrellas")
  })
})

describe("desafíos", () => {
  it("cada desafío de una genérica va en el grado habilitado de su juego (sin dato, grado 1)", () => {
    const m = misionPorCodigo("jardin-sonidos")!
    expect(desafiosDeMisionGenerica(m, { rima: 3, palmas: 2 })).toEqual([
      { orden: 1, juego: "detective", grado: 1, jugado: false },
      { orden: 2, juego: "rima", grado: 3, jugado: false },
      { orden: 3, juego: "palmas", grado: 2, jugado: false },
    ])
  })

  it("siguienteDesafio: el primero sin jugar por orden, o null", () => {
    const items = [
      { orden: 3, jugado: false },
      { orden: 1, jugado: true },
      { orden: 2, jugado: false },
    ]
    expect(siguienteDesafio(items)).toEqual({ orden: 2, jugado: false })
    expect(siguienteDesafio(items.map((i) => ({ ...i, jugado: true })))).toBeNull()
    expect(siguienteDesafio([])).toBeNull()
  })

  it("iconosDe", () => {
    expect(iconosDe(["rima", "palmas"])).toEqual([JUEGOS.rima.icono, JUEGOS.palmas.icono])
  })
})

describe("recorrido de una misión (reducirMision)", () => {
  const sinJugar = [{ jugado: false }, { jugado: false }, { jugado: false }]
  const pasos = (estado: EstadoMision, acciones: AccionMision[]) => {
    const etapas: EstadoMision["etapa"][] = []
    for (const a of acciones) {
      estado = reducirMision(estado, a)
      etapas.push(estado.etapa)
    }
    return { estado, etapas }
  }

  it("recorrido completo de una genérica: intro → puente → jugando ×3 → final", () => {
    const { estado, etapas } = pasos(estadoInicialMision(sinJugar), [
      { tipo: "empezar" },
      { tipo: "aJugar" },
      { tipo: "terminoDesafio" },
      { tipo: "aJugar" },
      { tipo: "terminoDesafio" },
      { tipo: "aJugar" },
      { tipo: "terminoDesafio" },
    ])
    expect(etapas).toEqual([
      { tipo: "puente", n: 0 },
      { tipo: "jugando", n: 0 },
      { tipo: "puente", n: 1 },
      { tipo: "jugando", n: 1 },
      { tipo: "puente", n: 2 },
      { tipo: "jugando", n: 2 },
      { tipo: "final" },
    ])
    expect(estado.hechos).toEqual([true, true, true])
  })

  it("aJugar lleva a jugando(n) del mismo desafío, nunca a otra escena", () => {
    for (const n of [0, 1, 2]) {
      const e = reducirMision({ etapa: { tipo: "puente", n }, hechos: [false, false, false] }, { tipo: "aJugar" })
      expect(e.etapa).toEqual({ tipo: "jugando", n })
    }
    const intro = estadoInicialMision(sinJugar)
    expect(reducirMision(intro, { tipo: "aJugar" })).toBe(intro)
  })

  it("el tercer terminoDesafio lleva al final", () => {
    const e = reducirMision({ etapa: { tipo: "jugando", n: 2 }, hechos: [true, true, false] }, { tipo: "terminoDesafio" })
    expect(e).toEqual({ etapa: { tipo: "final" }, hechos: [true, true, true] })
  })

  it("retomar una propia desde el desafío 2", () => {
    const { etapas } = pasos(estadoInicialMision([{ jugado: true }, { jugado: false }, { jugado: false }]), [
      { tipo: "retomar", desde: 1 },
      { tipo: "aJugar" },
      { tipo: "terminoDesafio" },
      { tipo: "aJugar" },
      { tipo: "terminoDesafio" },
    ])
    expect(etapas).toEqual([
      { tipo: "puente", n: 1 },
      { tipo: "jugando", n: 1 },
      { tipo: "puente", n: 2 },
      { tipo: "jugando", n: 2 },
      { tipo: "final" },
    ])
  })

  it("empezar en una propia con el 1 jugado va directo al puente del 2", () => {
    const e = reducirMision(estadoInicialMision([{ jugado: true }, { jugado: false }, { jugado: false }]), { tipo: "empezar" })
    expect(e.etapa).toEqual({ tipo: "puente", n: 1 })
  })

  it("si queda uno sin jugar antes del actual, vuelve a ese; si no queda ninguno, final", () => {
    const e = reducirMision({ etapa: { tipo: "jugando", n: 2 }, hechos: [false, true, false] }, { tipo: "terminoDesafio" })
    expect(e.etapa).toEqual({ tipo: "puente", n: 0 })
    const todos = estadoInicialMision([{ jugado: true }, { jugado: true }, { jugado: true }])
    expect(reducirMision(todos, { tipo: "empezar" }).etapa).toEqual({ tipo: "final" })
    expect(reducirMision(estadoInicialMision(sinJugar), { tipo: "retomar", desde: 5 }).etapa).toEqual({ tipo: "final" })
    expect(reducirMision(estadoInicialMision(sinJugar), { tipo: "retomar", desde: -2 }).etapa).toEqual({ tipo: "puente", n: 0 })
  })

  it("una acción fuera de lugar no cambia nada", () => {
    const puente: EstadoMision = { etapa: { tipo: "puente", n: 0 }, hechos: [false, false, false] }
    expect(reducirMision(puente, { tipo: "empezar" })).toBe(puente)
    expect(reducirMision(puente, { tipo: "retomar", desde: 1 })).toBe(puente)
    expect(reducirMision(puente, { tipo: "terminoDesafio" })).toBe(puente)
  })

  it("quedaOtroDesafio decide entre «Seguir la misión» y «Ver el final»", () => {
    expect(quedaOtroDesafio({ etapa: { tipo: "jugando", n: 1 }, hechos: [true, false, false] })).toBe(true)
    expect(quedaOtroDesafio({ etapa: { tipo: "jugando", n: 2 }, hechos: [true, true, false] })).toBe(false)
    expect(quedaOtroDesafio({ etapa: { tipo: "puente", n: 0 }, hechos: [false, false, false] })).toBe(false)
  })

  it("proximoSinJugar", () => {
    expect(proximoSinJugar([true, false, true])).toBe(1)
    expect(proximoSinJugar([false, true, true], 2)).toBe(0)
    expect(proximoSinJugar([true, true, true])).toBeNull()
  })

  it("desafioJugable", () => {
    expect(desafioJugable({ juego: "rima", grado: 2 }, "inicial")).toBe(true)
    expect(desafioJugable({ juego: "rompe", grado: 1 }, "inicial")).toBe(false)
    expect(desafioJugable({ juego: "nombra", grado: 1 }, "inicial")).toBe(false)
    expect(desafioJugable({ juego: "inventado", grado: 1 }, "primario")).toBe(false)
    expect(desafioJugable({ juego: "rima", grado: 4 }, "primario")).toBe(false)
  })
})
