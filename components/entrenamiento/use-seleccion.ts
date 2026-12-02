"use client"

import { useCallback, useRef, useState } from "react"
import type { useRondas } from "@/components/entrenamiento/use-rondas"
import {
  anotarIntento,
  pasoSeleccion,
  puntajeSeleccion,
  type PuntajeSeleccion,
  type RegistroSeleccion,
} from "@/lib/entrenamiento/seleccion"

type Rondas = Pick<ReturnType<typeof useRondas<{ id: string }>>, "estado" | "puedeResponder" | "responder" | "resolver">

/**
 * Las marcas de una ronda de selección con segunda oportunidad (Caza
 * errores, Memopalabras y Ojo de lince; regla en lib/entrenamiento/seleccion.ts).
 *
 *   - `alternar(i)` marca o desmarca, también durante la segunda oportunidad.
 *   - `finalizar()` corrige: si la primera selección no es perfecta, abre la
 *     segunda oportunidad (sin corrección, `enRevision`); si no, resuelve y
 *     deja `puntaje` con la selección corregida.
 *   - `finalizar({ agotado: true })` lo llama Ojo de lince al terminarse el
 *     tiempo: corrige con lo marcado hasta ese momento.
 *
 * `onIntento` recibe el registro de la ronda después de cada intento (el
 * primero y, si lo hay, el de la segunda oportunidad).
 */
export function useSeleccion(r: Rondas, objetivos: readonly number[], onIntento: (registro: RegistroSeleccion) => void) {
  const [marcados, setMarcados] = useState<number[]>([])
  const [puntaje, setPuntaje] = useState<PuntajeSeleccion | null>(null)
  // Lo último marcado y la ronda, para el fin del tiempo (lo llama un temporizador).
  const marcadosRef = useRef(marcados)
  const registro = useRef<RegistroSeleccion | undefined>(undefined)
  const rondaRef = useRef(r)
  rondaRef.current = r

  const alternar = useCallback((i: number) => {
    if (!rondaRef.current.puedeResponder) return
    const m = marcadosRef.current
    const nuevos = m.includes(i) ? m.filter((x) => x !== i) : [...m, i]
    marcadosRef.current = nuevos
    setMarcados(nuevos)
  }, [])

  const finalizar = useCallback(
    ({ agotado = false }: { agotado?: boolean } = {}) => {
      const ronda = rondaRef.current
      if (!ronda.puedeResponder) return
      const actuales = [...marcadosRef.current]
      const p = puntajeSeleccion({ objetivos, marcados: actuales })
      const paso = pasoSeleccion(ronda.estado.fase, p, { agotado })
      registro.current = anotarIntento(registro.current, { marcados: actuales, puntaje: p })
      onIntento(registro.current)
      if (!paso.segundaOportunidad) setPuntaje(p)
      if (paso.accion.tipo === "resolver") ronda.resolver(paso.accion.correcta)
      else ronda.responder(paso.accion.correcta)
    },
    [objetivos, onIntento],
  )

  return {
    marcados,
    /** La selección corregida (la del intento definitivo), o null mientras se puede marcar. */
    puntaje,
    corregida: puntaje !== null,
    /** true durante la segunda oportunidad: se muestra el aviso para revisar. */
    enRevision: r.estado.fase === "reintento",
    alternar,
    finalizar,
  }
}
