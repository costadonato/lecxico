/*
 * TAREAS PARA EL HOGAR (S15a)
 * ------------------------------------------------------------------
 * Lógica pura de las tareas que el profesional arma para que el niño haga
 * en casa con su tutor: fechas (con las mismas reglas que crear_tarea de la
 * 0009), estado para el profesional, avance, filtros y orden del listado,
 * armado de la lista de juegos y lectura de tareas_del_nino. Sin React y
 * sin base de datos (las lecturas y escrituras están en datos.ts).
 *
 * Las fechas son "aaaa-mm-dd" (columnas date) y se comparan como texto.
 * "Hoy" es el día en Argentina (hoyAr de lib/fechas.ts).
 */

import { JUEGOS, juegosDelNivel, porcentaje, type CodigoJuego, type FichaJuego, type Grado, type Nivel } from "@/lib/entrenamiento/juegos"
import { esCodigoJuego } from "@/lib/entrenamiento/presentacion"
import { diaAr, formatearFecha, sumarDias } from "@/lib/fechas"

export type LetraTarea = "mayuscula" | "minuscula"

/** Hasta cuántos juegos lleva una tarea (crear_tarea lo controla en la base). */
export const MAX_JUEGOS_TAREA = 10
/** Una misión de Lex y Lumo lleva exactamente 3 juegos distintos (S15b; crear_tarea lo controla). */
export const JUEGOS_MISION = 3

/** "juegos": juegos sueltos (S15a); "mision": misión de Lex y Lumo (S15b). */
export type TipoTarea = "juegos" | "mision"
/** Hasta cuántos días después de "Desde" puede estar la fecha límite. */
export const MAX_DIAS_TAREA = 90
/** La fecha límite por defecto: 7 días después de "Desde". */
export const DIAS_TAREA_POR_DEFECTO = 7
/** Largo máximo del nombre de una tarea. */
export const MAX_NOMBRE_TAREA = 80

/* ------------------------------------------------------------------ */
/*  Fechas                                                              */
/* ------------------------------------------------------------------ */

export interface ErroresFechas {
  desde?: string
  limite?: string
}

/**
 * Las reglas de fechas de crear_tarea (0009), con un error corto por campo:
 * desde ≥ hoy; límite ≥ mañana, ≥ desde y ≤ desde + 90. Sin errores, {}.
 */
export function validarFechasTarea({
  desde,
  limite,
  hoy,
}: {
  desde: string | null
  limite: string | null
  hoy: string
}): ErroresFechas {
  const errores: ErroresFechas = {}
  if (!desde) errores.desde = "Elegí desde qué día."
  else if (desde < hoy) errores.desde = "No puede ser antes de hoy."

  if (!limite) errores.limite = "Elegí la fecha límite."
  else if (limite < sumarDias(hoy, 1)) errores.limite = "Tiene que ser mañana o después."
  else if (desde && limite < desde) errores.limite = "No puede ser antes de «Desde»."
  else if (desde && limite > sumarDias(desde, MAX_DIAS_TAREA)) {
    errores.limite = `Puede ser hasta ${MAX_DIAS_TAREA} días después de «Desde».`
  }
  return errores
}

/** true si no hay ningún error de fechas. */
export function fechasValidas(errores: ErroresFechas): boolean {
  return !errores.desde && !errores.limite
}

/** Fechas con las que arranca el formulario: hoy y 7 días después. */
export function fechasPorDefecto(hoy: string): { desde: string; limite: string } {
  return { desde: hoy, limite: sumarDias(hoy, DIAS_TAREA_POR_DEFECTO) }
}

/**
 * Días que se pueden elegir en los calendarios: "Desde" a partir de hoy; la
 * fecha límite desde mañana (y no antes de "Desde") hasta 90 días después
 * de "Desde".
 */
export function rangoCalendario(hoy: string, desde: string | null): {
  desdeMin: string
  limiteMin: string
  limiteMax: string | null
} {
  const manana = sumarDias(hoy, 1)
  const base = desde && desde >= hoy ? desde : hoy
  return {
    desdeMin: hoy,
    limiteMin: base > manana ? base : manana,
    limiteMax: desde ? sumarDias(base, MAX_DIAS_TAREA) : null,
  }
}

/** "Del dd/mm/aaaa al dd/mm/aaaa". */
export function textoPeriodo(desde: string, limite: string): string {
  return `Del ${formatearFecha(desde)} al ${formatearFecha(limite)}`
}

/* ------------------------------------------------------------------ */
/*  Estado para el profesional                                          */
/* ------------------------------------------------------------------ */

export type EstadoTarea = "programada" | "en_curso" | "atrasada" | "vencida" | "hecha" | "hecha_tarde"

export interface FechasTarea {
  estado: "pendiente" | "hecha"
  fecha_desde: string
  fecha_limite: string
  acepta_tardias: boolean
  completada_at: string | null
}

/**
 * - programada: pendiente y todavía no empezó;
 * - en_curso: pendiente, empezó y no pasó la fecha límite (inclusive);
 * - atrasada: pendiente, pasó la fecha límite y acepta entregas fuera de término;
 * - vencida: pendiente, pasó la fecha límite y no las acepta (cerrada);
 * - hecha: se completó hasta la fecha límite (día de completada_at en Argentina);
 * - hecha_tarde: se completó después.
 */
export function estadoTarea(tarea: FechasTarea, hoy: string): EstadoTarea {
  if (tarea.estado === "hecha") {
    const dia = tarea.completada_at ? diaAr(tarea.completada_at) : ""
    return dia && dia > tarea.fecha_limite ? "hecha_tarde" : "hecha"
  }
  if (hoy < tarea.fecha_desde) return "programada"
  if (hoy <= tarea.fecha_limite) return "en_curso"
  return tarea.acepta_tardias ? "atrasada" : "vencida"
}

/** Se puede cancelar mientras está pendiente y no venció cerrada (cancelar_tarea de la 0009). */
export function sePuedeCancelar(estado: EstadoTarea): boolean {
  return estado === "programada" || estado === "en_curso" || estado === "atrasada"
}

/**
 * Texto y color de cada estado, en un solo lugar (como ESTILO_FRANJA). El
 * chip lleva siempre el texto: el color nunca es la única señal.
 */
export const ESTILO_ESTADO_TAREA: Record<
  EstadoTarea,
  { texto: string; badge: "celeste" | "sol" | "mandarina" | "rojo" | "menta" }
> = {
  programada: { texto: "Programada", badge: "celeste" },
  en_curso: { texto: "En curso", badge: "sol" },
  atrasada: { texto: "Atrasada", badge: "mandarina" },
  vencida: { texto: "Vencida", badge: "rojo" },
  hecha: { texto: "Hecha", badge: "menta" },
  hecha_tarde: { texto: "Hecha fuera de término", badge: "menta" },
}

/* ------------------------------------------------------------------ */
/*  Avance                                                              */
/* ------------------------------------------------------------------ */

export interface ItemTarea {
  orden: number
  juego: CodigoJuego
  grado: Grado
}

export interface PartidaDeTarea {
  juego: string
  grado: number
  correctas: number
  total: number
  created_at: string
}

export interface ResultadoPartida {
  correctas: number
  total: number
  porcentaje: number
}

export interface AvanceItem extends ItemTarea {
  jugado: boolean
  /** La partida con más porcentaje (a igual porcentaje, la más reciente). */
  mejor: ResultadoPartida | null
  /** La partida más reciente. */
  ultimo: ResultadoPartida | null
}

export interface Avance {
  items: AvanceItem[]
  jugados: number
  total: number
  /** "2 de 3 juegos". */
  texto: string
}

const resultado = (p: PartidaDeTarea): ResultadoPartida => ({
  correctas: p.correctas,
  total: p.total,
  porcentaje: porcentaje(p.correctas, p.total),
})

/**
 * Avance de una tarea: por ítem, si se jugó y su mejor y último resultado;
 * y el total "k de n juegos". `partidas` son las de esa tarea (las que el
 * profesional puede ver: lo decide la RLS).
 */
export function avanceTarea(items: readonly ItemTarea[], partidas: readonly PartidaDeTarea[]): Avance {
  const avance = [...items]
    .sort((a, b) => a.orden - b.orden)
    .map((item) => {
      const delItem = partidas
        .filter((p) => p.juego === item.juego && p.grado === item.grado)
        .sort((a, b) => b.created_at.localeCompare(a.created_at))
      let mejor: PartidaDeTarea | null = null
      for (const p of delItem) {
        if (!mejor || porcentaje(p.correctas, p.total) > porcentaje(mejor.correctas, mejor.total)) mejor = p
      }
      return {
        ...item,
        jugado: delItem.length > 0,
        mejor: mejor ? resultado(mejor) : null,
        ultimo: delItem[0] ? resultado(delItem[0]) : null,
      }
    })
  const jugados = avance.filter((i) => i.jugado).length
  return { items: avance, jugados, total: avance.length, texto: textoAvance(jugados, avance.length) }
}

/** "2 de 3 juegos", "0 de 1 juego". */
export function textoAvance(jugados: number, total: number): string {
  return `${jugados} de ${total} ${total === 1 ? "juego" : "juegos"}`
}

/** "7/8 · 88 %". */
export function textoResultado(r: ResultadoPartida): string {
  return `${r.correctas}/${r.total} · ${r.porcentaje} %`
}

/* ------------------------------------------------------------------ */
/*  Listado: filtros y orden                                            */
/* ------------------------------------------------------------------ */

export type FiltroEstado = "activas" | "programadas" | "en_curso" | "atrasadas" | "vencidas" | "hechas" | "todas"
export type OrdenTareas = "limite" | "recientes"

/** Chips de estado de /tareas, en orden. null = todas. */
export const FILTROS_ESTADO: readonly { valor: FiltroEstado; texto: string; estados: readonly EstadoTarea[] | null }[] = [
  { valor: "activas", texto: "Activas", estados: ["programada", "en_curso", "atrasada"] },
  { valor: "programadas", texto: "Programadas", estados: ["programada"] },
  { valor: "en_curso", texto: "En curso", estados: ["en_curso"] },
  { valor: "atrasadas", texto: "Atrasadas", estados: ["atrasada"] },
  { valor: "vencidas", texto: "Vencidas", estados: ["vencida"] },
  { valor: "hechas", texto: "Hechas", estados: ["hecha", "hecha_tarde"] },
  { valor: "todas", texto: "Todas", estados: null },
]

export const ORDENES: readonly { valor: OrdenTareas; texto: string }[] = [
  { valor: "limite", texto: "Fecha límite más próxima" },
  { valor: "recientes", texto: "Más recientes" },
]

/** Estados de un filtro (null = todos). */
export function estadosDeFiltro(filtro: FiltroEstado): readonly EstadoTarea[] | null {
  return FILTROS_ESTADO.find((f) => f.valor === filtro)?.estados ?? null
}

export interface TareaListable extends FechasTarea {
  nino_id: string
  created_at: string
}

/**
 * Las tareas de un niño (o de todos, con ninoId null) cuyo estado está en
 * `estados` (null = cualquiera).
 */
export function filtrarTareas<T extends TareaListable>(
  tareas: readonly T[],
  filtros: { ninoId: string | null; estados: readonly EstadoTarea[] | null },
  hoy: string,
): T[] {
  return tareas.filter(
    (t) =>
      (!filtros.ninoId || t.nino_id === filtros.ninoId) &&
      (!filtros.estados || filtros.estados.includes(estadoTarea(t, hoy))),
  )
}

/**
 * "limite": la fecha límite más próxima primero (empates por fecha de
 * creación, la más vieja primero). "recientes": la creada más
 * recientemente primero. No modifica la lista recibida.
 */
export function ordenarTareas<T extends TareaListable>(tareas: readonly T[], orden: OrdenTareas): T[] {
  const copia = [...tareas]
  if (orden === "recientes") return copia.sort((a, b) => b.created_at.localeCompare(a.created_at))
  return copia.sort((a, b) => a.fecha_limite.localeCompare(b.fecha_limite) || a.created_at.localeCompare(b.created_at))
}

export interface FiltrosListado {
  nino: string | null
  estado: FiltroEstado
  orden: OrdenTareas
}

export const FILTROS_POR_DEFECTO: FiltrosListado = { nino: null, estado: "activas", orden: "limite" }

/** Filtros de la URL de /tareas (?nino=&estado=&orden=); lo desconocido toma el valor por defecto. */
export function leerFiltros(params: { get(nombre: string): string | null }): FiltrosListado {
  const estado = params.get("estado")
  const orden = params.get("orden")
  return {
    nino: params.get("nino") || null,
    estado: FILTROS_ESTADO.some((f) => f.valor === estado) ? (estado as FiltroEstado) : FILTROS_POR_DEFECTO.estado,
    orden: ORDENES.some((o) => o.valor === orden) ? (orden as OrdenTareas) : FILTROS_POR_DEFECTO.orden,
  }
}

/** Consulta de la URL para unos filtros, sin los valores por defecto ("" si son todos por defecto). */
export function consultaFiltros(filtros: FiltrosListado): string {
  const q = new URLSearchParams()
  if (filtros.nino) q.set("nino", filtros.nino)
  if (filtros.estado !== FILTROS_POR_DEFECTO.estado) q.set("estado", filtros.estado)
  if (filtros.orden !== FILTROS_POR_DEFECTO.orden) q.set("orden", filtros.orden)
  const texto = q.toString()
  return texto ? `?${texto}` : ""
}

/** "3 tareas", "1 tarea". */
export function textoCantidad(n: number): string {
  return `${n} ${n === 1 ? "tarea" : "tareas"}`
}

/* ------------------------------------------------------------------ */
/*  Armado                                                              */
/* ------------------------------------------------------------------ */

export interface JuegoElegido {
  juego: CodigoJuego
  grado: Grado
}

/** Juegos que se pueden asignar a un niño de ese nivel: los suyos, sin los de solo consulta. */
export function juegosAsignables(nivel: Nivel): FichaJuego[] {
  return juegosDelNivel(nivel, { incluirSoloConsulta: false })
}

/** true si el código es un juego asignable para ese nivel. */
export function esJuegoAsignable(codigo: string | null | undefined, nivel: Nivel): codigo is CodigoJuego {
  return !!codigo && esCodigoJuego(codigo) && !JUEGOS[codigo].soloConsulta && !!JUEGOS[codigo].niveles[nivel]
}

/** Cuántos juegos entran: 10 en una tarea de juegos sueltos, 3 en una misión. */
export function topeJuegos(tipo: TipoTarea): number {
  return tipo === "mision" ? JUEGOS_MISION : MAX_JUEGOS_TAREA
}

/** Aviso al llegar al tope. */
export function avisoTope(tipo: TipoTarea): string {
  return tipo === "mision" ? "Una misión lleva 3 juegos distintos." : "Una tarea lleva hasta 10 juegos."
}

/** true si todavía entra otro juego (hasta 10, o hasta 3 en una misión). */
export function puedeAgregar(seleccion: readonly JuegoElegido[], tipo: TipoTarea = "juegos"): boolean {
  return seleccion.length < topeJuegos(tipo)
}

/** Se puede seguir: al menos 1 juego, o exactamente 3 en una misión. */
export function seleccionCompleta(seleccion: readonly JuegoElegido[], tipo: TipoTarea): boolean {
  return tipo === "mision" ? seleccion.length === JUEGOS_MISION : seleccion.length > 0
}

/**
 * Al cambiar el tipo de tarea: a misión se conservan los 3 primeros
 * elegidos (`recortada` dice si sobraban); a juegos sueltos no cambia nada.
 */
export function ajustarATipo(
  seleccion: readonly JuegoElegido[],
  tipo: TipoTarea,
): { seleccion: JuegoElegido[]; recortada: boolean } {
  const tope = topeJuegos(tipo)
  return { seleccion: seleccion.slice(0, tope), recortada: seleccion.length > tope }
}

/** Sube (-1) o baja (+1) un juego en el orden (el orden de los desafíos de una misión). */
export function moverJuego(seleccion: readonly JuegoElegido[], juego: CodigoJuego, paso: -1 | 1): JuegoElegido[] {
  const i = seleccion.findIndex((s) => s.juego === juego)
  const j = i + paso
  if (i < 0 || j < 0 || j >= seleccion.length) return [...seleccion]
  const copia = [...seleccion]
  ;[copia[i], copia[j]] = [copia[j], copia[i]]
  return copia
}

/**
 * Elegir o quitar un juego. Al elegirlo va al final con `grado` (el
 * habilitado en casa); si ya estaba, se quita. Con 10 elegidos no agrega.
 */
export function alternarJuego(
  seleccion: readonly JuegoElegido[],
  juego: CodigoJuego,
  grado: Grado,
  tipo: TipoTarea = "juegos",
): JuegoElegido[] {
  if (seleccion.some((s) => s.juego === juego)) return seleccion.filter((s) => s.juego !== juego)
  if (!puedeAgregar(seleccion, tipo)) return [...seleccion]
  return [...seleccion, { juego, grado }]
}

/** Cambia el grado de un juego elegido (un grado por juego). */
export function cambiarGrado(seleccion: readonly JuegoElegido[], juego: CodigoJuego, grado: Grado): JuegoElegido[] {
  return seleccion.map((s) => (s.juego === juego ? { ...s, grado } : s))
}

/** El p_items de crear_tarea: en el orden de selección, un grado por juego. */
export function armarItems(seleccion: readonly JuegoElegido[]): { juego: CodigoJuego; grado: Grado }[] {
  const vistos = new Set<CodigoJuego>()
  const items: { juego: CodigoJuego; grado: Grado }[] = []
  for (const s of seleccion) {
    if (vistos.has(s.juego)) continue
    vistos.add(s.juego)
    items.push({ juego: s.juego, grado: s.grado })
  }
  return items
}

/**
 * Ruta para asignar una tarea a un niño desde su detalle o desde la
 * recomendación: /tareas/nueva?nino=<id>[&juego=<codigo>]&volver=/ninos/<id>.
 */
export function rutaAsignarTarea(ninoId: string, juego?: string): string {
  const q = new URLSearchParams({ nino: ninoId })
  if (juego) q.set("juego", juego)
  q.set("volver", `/ninos/${ninoId}`)
  return `/tareas/nueva?${q}`
}

/** Nombre de una tarea para el profesional. */
export function nombreTarea(nombre: string | null | undefined): string {
  return nombre?.trim() || "Tarea para el hogar"
}

/** "MAYÚSCULA" o "minúscula". */
export function textoLetra(letra: LetraTarea): string {
  return letra === "minuscula" ? "minúscula" : "MAYÚSCULA"
}

/* ------------------------------------------------------------------ */
/*  Lo que ve el niño (tareas_del_nino de la 0009)                      */
/* ------------------------------------------------------------------ */

export interface ItemTareaNino extends ItemTarea {
  jugado: boolean
}

export interface TareaDelNino {
  id: string
  nombre: string | null
  esMision: boolean
  letra: LetraTarea
  fechaDesde: string
  fechaLimite: string
  aceptaTardias: boolean
  atrasada: boolean
  profesional: { nombre: string; apellido: string } | null
  items: ItemTareaNino[]
}

const aGrado = (n: unknown): Grado => (n === 2 || n === 3 ? n : 1)
const texto = (v: unknown): string => (typeof v === "string" ? v : "")

/**
 * Lee la respuesta de tareas_del_nino (una lista jsonb). Lo que no tiene la
 * forma esperada se descarta, igual que los juegos que no están en el
 * catálogo.
 */
export function leerTareasDelNino(datos: unknown): TareaDelNino[] {
  if (!Array.isArray(datos)) return []
  return datos
    .filter((t): t is Record<string, unknown> => typeof t === "object" && t !== null && typeof t.id === "string")
    .map((t) => {
      const prof = t.profesional as Record<string, unknown> | null | undefined
      return {
        id: t.id as string,
        nombre: typeof t.nombre === "string" ? t.nombre : null,
        esMision: t.es_mision === true,
        letra: t.letra === "minuscula" ? "minuscula" : "mayuscula",
        fechaDesde: texto(t.fecha_desde),
        fechaLimite: texto(t.fecha_limite),
        aceptaTardias: t.acepta_tardias === true,
        atrasada: t.atrasada === true,
        profesional: prof && typeof prof === "object" ? { nombre: texto(prof.nombre), apellido: texto(prof.apellido) } : null,
        items: (Array.isArray(t.items) ? (t.items as Record<string, unknown>[]) : [])
          .filter((i) => typeof i?.juego === "string" && esCodigoJuego(i.juego))
          .map((i) => ({
            orden: Number(i.orden),
            juego: i.juego as CodigoJuego,
            grado: aGrado(i.grado),
            jugado: i.jugado === true,
          }))
          .sort((a, b) => a.orden - b.orden),
      }
    })
}

/** true si la tarea incluye ese juego en ese grado. */
export function tareaIncluye(tarea: { items: readonly ItemTarea[] }, juego: string, grado: Grado): boolean {
  return tarea.items.some((i) => i.juego === juego && i.grado === grado)
}

/** "Tarea de Ana Arias" o "Tarea de tu profesional". */
export function textoAutorNino(profesional: TareaDelNino["profesional"]): string {
  const nombre = profesional ? `${profesional.nombre} ${profesional.apellido}`.trim() : ""
  return nombre ? `Tarea de ${nombre}` : "Tarea de tu profesional"
}

/** "Para hacer hasta el dd/mm/aaaa" o, atrasada, "La fecha era el dd/mm/aaaa. ¡Todavía podés hacerla!". */
export function textoFechaNino(tarea: Pick<TareaDelNino, "fechaLimite" | "atrasada">): string {
  const fecha = formatearFecha(tarea.fechaLimite)
  return tarea.atrasada ? `La fecha era el ${fecha}. ¡Todavía podés hacerla!` : `Para hacer hasta el ${fecha}`
}

/** "Tenés 1 tarea de tu profesional", "Tenés 3 tareas de tu profesional". */
export function textoAvisoTareas(n: number): string {
  return `Tenés ${n} ${n === 1 ? "tarea" : "tareas"} de tu profesional`
}

/** Nombre accesible de la tarjeta del inicio del niño: "Mis tareas, 2 pendientes". */
export function etiquetaTarjetaTareas(n: number): string {
  if (n <= 0) return "Mis tareas"
  return `Mis tareas, ${n} ${n === 1 ? "pendiente" : "pendientes"}`
}
