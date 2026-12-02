/*
 * PUNTAJE DE LOS JUEGOS DE SELECCIÓN (S14a)
 * ------------------------------------------------------------------
 * Juegos en los que se marcan varios elementos y se corrige al tocar
 * "Listo": Caza errores (S14a) y Memopalabras, Ojo de lince y Lluvia (S14b).
 *
 * Los objetivos y los marcados se identifican por índice, no por texto:
 * una oración puede repetir una palabra.
 *
 *   encontrados = objetivos marcados
 *   equivocados = marcados que no eran objetivos
 *   omitidos    = objetivos sin marcar
 *   correctas   = encontrados
 *   total       = objetivos + equivocados
 *
 * Así, marcar todo no da 100 %: cada marca equivocada suma al total.
 */

import type { DetalleRonda, FaseRonda, ResultadoRondas } from "@/lib/entrenamiento/rondas"

export interface PuntajeSeleccion {
  encontrados: number
  equivocados: number
  omitidos: number
  correctas: number
  total: number
}

export function puntajeSeleccion({
  objetivos,
  marcados,
}: {
  objetivos: Iterable<number>
  marcados: Iterable<number>
}): PuntajeSeleccion {
  const obj = new Set(objetivos)
  const mar = new Set(marcados)
  const encontrados = [...mar].filter((i) => obj.has(i)).length
  const equivocados = mar.size - encontrados
  const omitidos = obj.size - encontrados
  return { encontrados, equivocados, omitidos, correctas: encontrados, total: obj.size + equivocados }
}

/** true si encontró todos los objetivos sin ninguna marca equivocada. */
export function seleccionPerfecta(p: PuntajeSeleccion): boolean {
  return p.omitidos === 0 && p.equivocados === 0
}

/*
 * SEGUNDA OPORTUNIDAD (corrección 1 de la reunión del 26/11/2026)
 * ------------------------------------------------------------------
 * Caza errores, Memopalabras y Ojo de lince:
 *   - Primer "Finalizar" o "Listo" con la selección perfecta: la ronda es
 *     correcta (acción "responder" con correcta: true de rondas.ts).
 *   - Primer "Finalizar" o "Listo" con la selección no perfecta: no se
 *     muestra la corrección; se avisa con TEXTO_REVISAR_SELECCION y las
 *     marcas quedan para cambiarlas (fase "reintento" de rondas.ts).
 *   - Segundo "Finalizar" o "Listo": es el definitivo y muestra la
 *     corrección. La ronda cuenta como error aunque sea perfecta (la regla
 *     de rondas.ts: "un reintento acertado cuenta como error").
 *   - El puntaje de selección de la ronda es el del PRIMER intento, así la
 *     segunda oportunidad no infla el desbloqueo. El detalle guarda las dos
 *     selecciones (la segunda en `reintento`) e `intentos: 1 | 2`.
 *   - Ojo de lince, grado 3: si el tiempo se terminó en el primer intento,
 *     la ronda se resuelve directamente, sin segunda oportunidad.
 * Lluvia no la usa: es en tiempo real y los elementos ya cayeron.
 */

/**
 * Aviso de la segunda oportunidad. No dice si falta encontrar o si sobra
 * una marca: decir solo una de las dos le revelaría al niño que las marcas
 * que hizo están bien (o que encontró todo).
 */
export const TEXTO_REVISAR_SELECCION = "Revisá: te falta encontrar alguno o marcaste alguno de más."

/** Lo que marcó en un intento y su puntaje. */
export interface IntentoSeleccion {
  marcados: readonly number[]
  puntaje: PuntajeSeleccion
}

/** Los intentos de una ronda: el primero y, si tuvo segunda oportunidad, el reintento. */
export interface RegistroSeleccion extends IntentoSeleccion {
  reintento?: IntentoSeleccion
}

/** Suma un intento al registro de la ronda: el primero, o el de la segunda oportunidad. */
export function anotarIntento(previo: RegistroSeleccion | undefined, intento: IntentoSeleccion): RegistroSeleccion {
  return previo ? { ...previo, reintento: intento } : { marcados: intento.marcados, puntaje: intento.puntaje }
}

/** Acción de rondas.ts que corresponde a un "Finalizar" o "Listo". */
export interface PasoSeleccion {
  accion: { tipo: "responder" | "resolver"; correcta: boolean }
  /** true si abre la segunda oportunidad: no se muestra la corrección. */
  segundaOportunidad: boolean
}

/**
 * Qué pasa al tocar "Finalizar" o "Listo" en la fase actual de la ronda.
 * `agotado`: se terminó el tiempo (Ojo de lince, grado 3).
 */
export function pasoSeleccion(fase: FaseRonda, puntaje: PuntajeSeleccion, { agotado = false } = {}): PasoSeleccion {
  const perfecta = seleccionPerfecta(puntaje)
  if (fase === "esperando" && !perfecta) {
    // Sin tiempo no hay segunda oportunidad: la ronda se resuelve en un intento.
    if (agotado) return { accion: { tipo: "resolver", correcta: false }, segundaOportunidad: false }
    return { accion: { tipo: "responder", correcta: false }, segundaOportunidad: true }
  }
  return { accion: { tipo: "responder", correcta: perfecta }, segundaOportunidad: false }
}

/** Lo marcado en un intento y su puntaje, como va al detalle. */
export interface MarcasDetalle {
  marcados: number[]
  encontrados: number
  equivocados: number
  omitidos: number
}

/**
 * Detalle de una ronda de selección: el de las rondas más lo que marcó y su
 * puntaje en el primer intento y, si tuvo segunda oportunidad, en `reintento`.
 */
export interface DetalleSeleccion extends DetalleRonda, MarcasDetalle {
  reintento?: MarcasDetalle
}

function marcasDetalle(s: IntentoSeleccion): MarcasDetalle {
  return {
    marcados: [...s.marcados].sort((a, b) => a - b),
    encontrados: s.puntaje.encontrados,
    equivocados: s.puntaje.equivocados,
    omitidos: s.puntaje.omitidos,
  }
}

/**
 * Resultado de una partida de selección: correctas y total son la suma de
 * los puntajes de cada ronda (no la cuenta de rondas perfectas), siempre
 * los del primer intento. `rondas` trae una entrada por ronda resuelta, en
 * orden; `seleccion`, lo marcado y el puntaje de cada una.
 */
export function resultadoSeleccion(
  rondas: ResultadoRondas,
  seleccion: readonly (RegistroSeleccion | undefined)[],
): ResultadoRondas<DetalleSeleccion> {
  const vacio: RegistroSeleccion = { marcados: [], puntaje: puntajeSeleccion({ objetivos: [], marcados: [] }) }
  const detalle = rondas.detalle.map((d, i) => {
    const s = seleccion[i] ?? vacio
    return { ...d, ...marcasDetalle(s), ...(s.reintento ? { reintento: marcasDetalle(s.reintento) } : {}) }
  })
  const sumar = (campo: "correctas" | "total") => seleccion.reduce((acc, s) => acc + (s?.puntaje[campo] ?? 0), 0)
  return { correctas: sumar("correctas"), total: sumar("total"), detalle }
}
