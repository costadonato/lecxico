import { describe, expect, it } from "vitest"
import {
  ESTILO_ESTADO_TAREA,
  JUEGOS_MISION,
  ajustarATipo,
  avisoTope,
  moverJuego,
  seleccionCompleta,
  topeJuegos,
  FILTROS_ESTADO,
  FILTROS_POR_DEFECTO,
  MAX_JUEGOS_TAREA,
  alternarJuego,
  armarItems,
  avanceTarea,
  cambiarGrado,
  consultaFiltros,
  esJuegoAsignable,
  estadoTarea,
  estadosDeFiltro,
  etiquetaTarjetaTareas,
  fechasPorDefecto,
  fechasValidas,
  filtrarTareas,
  juegosAsignables,
  leerFiltros,
  leerTareasDelNino,
  nombreTarea,
  ordenarTareas,
  puedeAgregar,
  rangoCalendario,
  rutaAsignarTarea,
  sePuedeCancelar,
  tareaIncluye,
  textoAutorNino,
  textoAvance,
  textoAvisoTareas,
  textoCantidad,
  textoFechaNino,
  textoLetra,
  textoPeriodo,
  textoResultado,
  validarFechasTarea,
  type EstadoTarea,
  type FechasTarea,
  type JuegoElegido,
  type TareaListable,
} from "./tareas"
import type { CodigoJuego } from "@/lib/entrenamiento/juegos"

const HOY = "2026-11-28"

describe("validarFechasTarea", () => {
  it("sin errores con hoy y 7 días después", () => {
    const e = validarFechasTarea({ desde: HOY, limite: "2026-12-05", hoy: HOY })
    expect(e).toEqual({})
    expect(fechasValidas(e)).toBe(true)
  })

  it("pide las dos fechas", () => {
    const e = validarFechasTarea({ desde: null, limite: null, hoy: HOY })
    expect(e.desde).toBe("Elegí desde qué día.")
    expect(e.limite).toBe("Elegí la fecha límite.")
    expect(fechasValidas(e)).toBe(false)
  })

  it("desde no puede ser antes de hoy", () => {
    expect(validarFechasTarea({ desde: "2026-11-27", limite: "2026-12-05", hoy: HOY }).desde).toBe("No puede ser antes de hoy.")
  })

  it("el límite tiene que ser mañana o después (hoy no)", () => {
    expect(validarFechasTarea({ desde: HOY, limite: HOY, hoy: HOY }).limite).toBe("Tiene que ser mañana o después.")
    expect(validarFechasTarea({ desde: HOY, limite: "2026-11-29", hoy: HOY })).toEqual({})
  })

  it("el límite no puede ser antes de desde", () => {
    const e = validarFechasTarea({ desde: "2026-12-10", limite: "2026-12-05", hoy: HOY })
    expect(e.limite).toBe("No puede ser antes de «Desde».")
    expect(fechasValidas(e)).toBe(false)
  })

  it("el límite puede estar hasta 90 días después de desde", () => {
    expect(validarFechasTarea({ desde: HOY, limite: "2027-02-26", hoy: HOY })).toEqual({})
    expect(validarFechasTarea({ desde: HOY, limite: "2027-02-27", hoy: HOY }).limite).toBe(
      "Puede ser hasta 90 días después de «Desde».",
    )
  })

  it("sin desde, el límite solo se compara con mañana", () => {
    expect(validarFechasTarea({ desde: null, limite: "2027-12-31", hoy: HOY }).limite).toBeUndefined()
  })
})

describe("fechasPorDefecto y rangoCalendario", () => {
  it("arranca hoy y termina 7 días después", () => {
    expect(fechasPorDefecto(HOY)).toEqual({ desde: HOY, limite: "2026-12-05" })
  })

  it("con desde hoy, el límite va de mañana a 90 días después", () => {
    expect(rangoCalendario(HOY, HOY)).toEqual({ desdeMin: HOY, limiteMin: "2026-11-29", limiteMax: "2027-02-26" })
  })

  it("con desde más adelante, el límite arranca ese día", () => {
    expect(rangoCalendario(HOY, "2026-12-10")).toEqual({ desdeMin: HOY, limiteMin: "2026-12-10", limiteMax: "2027-03-10" })
  })

  it("sin desde (o con uno pasado) toma hoy como base", () => {
    expect(rangoCalendario(HOY, null)).toEqual({ desdeMin: HOY, limiteMin: "2026-11-29", limiteMax: null })
    expect(rangoCalendario(HOY, "2026-11-01").limiteMax).toBe("2027-02-26")
  })

  it("textoPeriodo", () => {
    expect(textoPeriodo("2026-11-28", "2026-12-05")).toBe("Del 28/11/2026 al 05/12/2026")
  })
})

const tarea = (t: Partial<FechasTarea> = {}): FechasTarea => ({
  estado: "pendiente",
  fecha_desde: "2026-11-25",
  fecha_limite: "2026-12-02",
  acepta_tardias: false,
  completada_at: null,
  ...t,
})

describe("estadoTarea", () => {
  it("programada antes de empezar", () => {
    expect(estadoTarea(tarea({ fecha_desde: "2026-11-29" }), HOY)).toBe("programada")
  })

  it("en curso desde el primer día hasta la fecha límite inclusive", () => {
    expect(estadoTarea(tarea({ fecha_desde: HOY }), HOY)).toBe("en_curso")
    expect(estadoTarea(tarea({ fecha_limite: HOY }), HOY)).toBe("en_curso")
  })

  it("después del límite: atrasada si acepta entregas fuera de término, vencida si no", () => {
    expect(estadoTarea(tarea({ fecha_limite: "2026-11-27", acepta_tardias: true }), HOY)).toBe("atrasada")
    expect(estadoTarea(tarea({ fecha_limite: "2026-11-27" }), HOY)).toBe("vencida")
  })

  it("hecha hasta la fecha límite en hora de Argentina, hecha fuera de término después", () => {
    // 03:00 UTC del 3/12 es la medianoche del 3/12 en Argentina: un día tarde.
    expect(estadoTarea(tarea({ estado: "hecha", completada_at: "2026-12-03T02:59:00Z" }), HOY)).toBe("hecha")
    expect(estadoTarea(tarea({ estado: "hecha", completada_at: "2026-12-03T03:00:00Z" }), HOY)).toBe("hecha_tarde")
  })

  it("hecha sin fecha de completada cuenta como hecha", () => {
    expect(estadoTarea(tarea({ estado: "hecha", completada_at: null }), HOY)).toBe("hecha")
  })

  it("se cancelan solo las programadas, en curso y atrasadas", () => {
    const cancelables = (Object.keys(ESTILO_ESTADO_TAREA) as EstadoTarea[]).filter(sePuedeCancelar)
    expect(cancelables).toEqual(["programada", "en_curso", "atrasada"])
  })

  it("cada estado tiene texto y color", () => {
    expect(ESTILO_ESTADO_TAREA.atrasada).toEqual({ texto: "Atrasada", badge: "mandarina" })
    expect(ESTILO_ESTADO_TAREA.hecha_tarde.texto).toBe("Hecha fuera de término")
  })
})

describe("avanceTarea", () => {
  const items = [
    { orden: 2, juego: "tocalo" as const, grado: 1 as const },
    { orden: 1, juego: "rima" as const, grado: 2 as const },
  ]

  it("sin partidas: ningún juego jugado", () => {
    const a = avanceTarea(items, [])
    expect(a.items.map((i) => i.juego)).toEqual(["rima", "tocalo"])
    expect(a.items[0]).toMatchObject({ jugado: false, mejor: null, ultimo: null })
    expect(a).toMatchObject({ jugados: 0, total: 2, texto: "0 de 2 juegos" })
  })

  it("el mejor y el último resultado de cada juego, solo del grado de la tarea", () => {
    const a = avanceTarea(items, [
      { juego: "rima", grado: 2, correctas: 7, total: 8, created_at: "2026-11-26T10:00:00Z" },
      { juego: "rima", grado: 2, correctas: 4, total: 8, created_at: "2026-11-27T10:00:00Z" },
      { juego: "rima", grado: 2, correctas: 7, total: 8, created_at: "2026-11-25T10:00:00Z" },
      { juego: "rima", grado: 1, correctas: 8, total: 8, created_at: "2026-11-28T10:00:00Z" },
    ])
    expect(a.items[0].mejor).toEqual({ correctas: 7, total: 8, porcentaje: 88 })
    expect(a.items[0].ultimo).toEqual({ correctas: 4, total: 8, porcentaje: 50 })
    expect(a.items[1].jugado).toBe(false)
    expect(a.texto).toBe("1 de 2 juegos")
  })

  it("textos", () => {
    expect(textoAvance(0, 1)).toBe("0 de 1 juego")
    expect(textoAvance(3, 3)).toBe("3 de 3 juegos")
    expect(textoResultado({ correctas: 7, total: 8, porcentaje: 88 })).toBe("7/8 · 88 %")
  })
})

const listable = (id: string, t: Partial<TareaListable> = {}): TareaListable & { id: string } => ({
  id,
  nino_id: "n1",
  created_at: "2026-11-20T10:00:00Z",
  ...tarea(),
  ...t,
})

describe("filtrarTareas y ordenarTareas", () => {
  const tareas = [
    listable("prog", { fecha_desde: "2026-11-30", fecha_limite: "2026-12-07" }),
    listable("curso", { nino_id: "n2" }),
    listable("atr", { fecha_limite: "2026-11-27", acepta_tardias: true }),
    listable("venc", { fecha_limite: "2026-11-27" }),
    listable("hecha", { estado: "hecha", completada_at: "2026-11-26T12:00:00Z" }),
    listable("tarde", { estado: "hecha", fecha_limite: "2026-11-26", completada_at: "2026-11-27T12:00:00Z" }),
  ]
  const ids = (l: { id: string }[]) => l.map((t) => t.id)

  it("activas = programadas, en curso y atrasadas", () => {
    expect(ids(filtrarTareas(tareas, { ninoId: null, estados: estadosDeFiltro("activas") }, HOY))).toEqual(["prog", "curso", "atr"])
  })

  it("hechas incluye las fuera de término; todas no filtra", () => {
    expect(ids(filtrarTareas(tareas, { ninoId: null, estados: estadosDeFiltro("hechas") }, HOY))).toEqual(["hecha", "tarde"])
    expect(filtrarTareas(tareas, { ninoId: null, estados: estadosDeFiltro("todas") }, HOY)).toHaveLength(6)
  })

  it("por niño", () => {
    expect(ids(filtrarTareas(tareas, { ninoId: "n2", estados: null }, HOY))).toEqual(["curso"])
  })

  it("cada chip tiene sus estados", () => {
    expect(FILTROS_ESTADO.map((f) => f.valor)).toEqual(["activas", "programadas", "en_curso", "atrasadas", "vencidas", "hechas", "todas"])
    expect(estadosDeFiltro("vencidas")).toEqual(["vencida"])
    expect(estadosDeFiltro("desconocido" as never)).toBeNull()
  })

  it("por fecha límite, con empates por fecha de creación", () => {
    const l = [
      listable("b", { fecha_limite: "2026-12-05", created_at: "2026-11-22T00:00:00Z" }),
      listable("a", { fecha_limite: "2026-12-01" }),
      listable("c", { fecha_limite: "2026-12-05", created_at: "2026-11-21T00:00:00Z" }),
    ]
    expect(ids(ordenarTareas(l, "limite"))).toEqual(["a", "c", "b"])
    expect(ids(l)).toEqual(["b", "a", "c"]) // no cambia la original
  })

  it("más recientes primero", () => {
    const l = [listable("vieja", { created_at: "2026-11-01T00:00:00Z" }), listable("nueva", { created_at: "2026-11-27T00:00:00Z" })]
    expect(ids(ordenarTareas(l, "recientes"))).toEqual(["nueva", "vieja"])
  })
})

describe("filtros en la URL", () => {
  const params = (q: string) => new URLSearchParams(q)

  it("sin parámetros, los valores por defecto", () => {
    expect(leerFiltros(params(""))).toEqual(FILTROS_POR_DEFECTO)
    expect(consultaFiltros(FILTROS_POR_DEFECTO)).toBe("")
  })

  it("lee niño, estado y orden válidos", () => {
    expect(leerFiltros(params("nino=n1&estado=vencidas&orden=recientes"))).toEqual({ nino: "n1", estado: "vencidas", orden: "recientes" })
    expect(consultaFiltros({ nino: "n1", estado: "vencidas", orden: "recientes" })).toBe("?nino=n1&estado=vencidas&orden=recientes")
  })

  it("lo desconocido toma el valor por defecto", () => {
    expect(leerFiltros(params("nino=&estado=raro&orden=otro"))).toEqual(FILTROS_POR_DEFECTO)
  })

  it("textoCantidad", () => {
    expect(textoCantidad(1)).toBe("1 tarea")
    expect(textoCantidad(0)).toBe("0 tareas")
  })
})

describe("armado de la tarea", () => {
  it("juegos asignables: los del nivel, sin Nombrá rápido", () => {
    const inicial = juegosAsignables("inicial").map((j) => j.codigo)
    expect(inicial).not.toContain("nombra")
    expect(inicial).not.toContain("rompe")
    expect(inicial).toContain("palmas")
    expect(juegosAsignables("primario").map((j) => j.codigo)).toContain("rompe")
  })

  it("esJuegoAsignable", () => {
    expect(esJuegoAsignable("rima", "inicial")).toBe(true)
    expect(esJuegoAsignable("nombra", "inicial")).toBe(false)
    expect(esJuegoAsignable("rompe", "inicial")).toBe(false)
    expect(esJuegoAsignable("inventado", "primario")).toBe(false)
    expect(esJuegoAsignable(null, "primario")).toBe(false)
  })

  it("elegir agrega al final con su grado y volver a tocar lo quita", () => {
    let s: JuegoElegido[] = []
    s = alternarJuego(s, "rima", 2)
    s = alternarJuego(s, "palmas", 1)
    expect(s).toEqual([{ juego: "rima", grado: 2 }, { juego: "palmas", grado: 1 }])
    s = cambiarGrado(s, "rima", 3)
    expect(s[0]).toEqual({ juego: "rima", grado: 3 })
    expect(alternarJuego(s, "rima", 1)).toEqual([{ juego: "palmas", grado: 1 }])
  })

  it("hasta 10 juegos", () => {
    const codigos = juegosAsignables("primario").map((j) => j.codigo).slice(0, MAX_JUEGOS_TAREA)
    const diez = codigos.map((juego) => ({ juego, grado: 1 as const }))
    expect(puedeAgregar(diez.slice(0, 9))).toBe(true)
    expect(puedeAgregar(diez)).toBe(false)
    const otro = juegosAsignables("primario").find((j) => !codigos.includes(j.codigo))!.codigo
    expect(alternarJuego(diez, otro, 1)).toHaveLength(10)
  })

  it("armarItems respeta el orden y deja un grado por juego", () => {
    const s: JuegoElegido[] = [
      { juego: "tocalo", grado: 1 },
      { juego: "rima", grado: 3 },
      { juego: "tocalo", grado: 2 },
    ]
    expect(armarItems(s)).toEqual([{ juego: "tocalo", grado: 1 }, { juego: "rima", grado: 3 }])
  })

  it("rutaAsignarTarea vuelve al detalle del niño", () => {
    expect(rutaAsignarTarea("n1")).toBe("/tareas/nueva?nino=n1&volver=%2Fninos%2Fn1")
    expect(rutaAsignarTarea("n1", "rima")).toBe("/tareas/nueva?nino=n1&juego=rima&volver=%2Fninos%2Fn1")
  })

  it("nombre y letra", () => {
    expect(nombreTarea(null)).toBe("Tarea para el hogar")
    expect(nombreTarea("  ")).toBe("Tarea para el hogar")
    expect(nombreTarea("Rimas")).toBe("Rimas")
    expect(textoLetra("mayuscula")).toBe("MAYÚSCULA")
    expect(textoLetra("minuscula")).toBe("minúscula")
  })
})

describe("tareas del niño", () => {
  const fila = {
    id: "t1",
    nombre: "Rimas",
    es_mision: false,
    letra: "minuscula",
    fecha_desde: "2026-11-25",
    fecha_limite: "2026-11-27",
    acepta_tardias: true,
    atrasada: true,
    profesional: { nombre: "Ana", apellido: "Arias" },
    items: [
      { orden: 2, juego: "palmas", grado: 3, jugado: false },
      { orden: 1, juego: "rima", grado: 2, jugado: true },
      { orden: 3, juego: "inventado", grado: 1, jugado: false },
    ],
  }

  it("lee la respuesta de tareas_del_nino", () => {
    const [t] = leerTareasDelNino([fila])
    expect(t).toMatchObject({
      id: "t1",
      nombre: "Rimas",
      esMision: false,
      letra: "minuscula",
      fechaLimite: "2026-11-27",
      aceptaTardias: true,
      atrasada: true,
      profesional: { nombre: "Ana", apellido: "Arias" },
    })
    expect(t.items).toEqual([
      { orden: 1, juego: "rima", grado: 2, jugado: true },
      { orden: 2, juego: "palmas", grado: 3, jugado: false },
    ])
  })

  it("valores ausentes o raros", () => {
    const [t] = leerTareasDelNino([{ id: "t2", nombre: null, profesional: null, items: null, letra: "x" }, null, { id: 3 }, "x"])
    expect(t).toMatchObject({
      nombre: null,
      esMision: false,
      letra: "mayuscula",
      fechaDesde: "",
      aceptaTardias: false,
      atrasada: false,
      profesional: null,
      items: [],
    })
    expect(leerTareasDelNino(null)).toEqual([])
    expect(leerTareasDelNino([{ id: "t3", profesional: { nombre: 1 }, items: [{ juego: "rima", grado: 9, orden: 1 }] }])[0]).toMatchObject({
      profesional: { nombre: "", apellido: "" },
      items: [{ juego: "rima", grado: 1, jugado: false }],
    })
  })

  it("tareaIncluye", () => {
    const [t] = leerTareasDelNino([fila])
    expect(tareaIncluye(t, "rima", 2)).toBe(true)
    expect(tareaIncluye(t, "rima", 1)).toBe(false)
    expect(tareaIncluye(t, "tocalo" as CodigoJuego, 2)).toBe(false)
  })

  it("textos para el niño", () => {
    expect(textoAutorNino({ nombre: "Ana", apellido: "Arias" })).toBe("Tarea de Ana Arias")
    expect(textoAutorNino(null)).toBe("Tarea de tu profesional")
    expect(textoAutorNino({ nombre: "", apellido: "" })).toBe("Tarea de tu profesional")
    expect(textoFechaNino({ fechaLimite: "2026-12-05", atrasada: false })).toBe("Para hacer hasta el 05/12/2026")
    expect(textoFechaNino({ fechaLimite: "2026-11-27", atrasada: true })).toBe("La fecha era el 27/11/2026. ¡Todavía podés hacerla!")
    expect(textoAvisoTareas(1)).toBe("Tenés 1 tarea de tu profesional")
    expect(textoAvisoTareas(3)).toBe("Tenés 3 tareas de tu profesional")
    expect(etiquetaTarjetaTareas(0)).toBe("Mis tareas")
    expect(etiquetaTarjetaTareas(1)).toBe("Mis tareas, 1 pendiente")
    expect(etiquetaTarjetaTareas(2)).toBe("Mis tareas, 2 pendientes")
  })
})

describe("misiones propias (S15b)", () => {
  const tres: JuegoElegido[] = [
    { juego: "rima", grado: 1 },
    { juego: "palmas", grado: 2 },
    { juego: "detective", grado: 3 },
  ]

  it("tope y aviso según el tipo", () => {
    expect(topeJuegos("mision")).toBe(JUEGOS_MISION)
    expect(topeJuegos("juegos")).toBe(MAX_JUEGOS_TAREA)
    expect(avisoTope("mision")).toBe("Una misión lleva 3 juegos distintos.")
    expect(avisoTope("juegos")).toBe("Una tarea lleva hasta 10 juegos.")
  })

  it("una misión no deja agregar un cuarto juego", () => {
    expect(puedeAgregar(tres.slice(0, 2), "mision")).toBe(true)
    expect(puedeAgregar(tres, "mision")).toBe(false)
    expect(alternarJuego(tres, "memotono", 1, "mision")).toEqual(tres)
    expect(alternarJuego(tres, "memotono", 1)).toHaveLength(4)
  })

  it("se puede seguir con exactamente 3 en una misión, con 1 o más en juegos sueltos", () => {
    expect(seleccionCompleta(tres, "mision")).toBe(true)
    expect(seleccionCompleta(tres.slice(0, 2), "mision")).toBe(false)
    expect(seleccionCompleta(tres.slice(0, 1), "juegos")).toBe(true)
    expect(seleccionCompleta([], "juegos")).toBe(false)
  })

  it("al pasar a misión con más de 3, se conservan los 3 primeros", () => {
    const cinco = [...tres, { juego: "memotono" as const, grado: 1 as const }, { juego: "tocalo" as const, grado: 1 as const }]
    expect(ajustarATipo(cinco, "mision")).toEqual({ seleccion: tres, recortada: true })
    expect(ajustarATipo(tres, "mision")).toEqual({ seleccion: tres, recortada: false })
    expect(ajustarATipo(cinco, "juegos")).toEqual({ seleccion: cinco, recortada: false })
  })

  it("moverJuego sube y baja, sin salirse de los bordes", () => {
    expect(moverJuego(tres, "palmas", -1).map((s) => s.juego)).toEqual(["palmas", "rima", "detective"])
    expect(moverJuego(tres, "palmas", 1).map((s) => s.juego)).toEqual(["rima", "detective", "palmas"])
    expect(moverJuego(tres, "rima", -1)).toEqual(tres)
    expect(moverJuego(tres, "detective", 1)).toEqual(tres)
    expect(moverJuego(tres, "tocalo", 1)).toEqual(tres)
  })
})
