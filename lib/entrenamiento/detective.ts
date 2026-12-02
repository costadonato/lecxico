/*
 * DETECTIVE DE SONIDOS CON DOS PALABRAS (corrección 2, reunión del 26/11/2026)
 * ------------------------------------------------------------------
 * Solo en primeros lectores (primario), grados 2 y 3. El nivel inicial y el
 * grado 1 de primario siguen con una palabra y tres dibujos.
 *
 * Ronda: Lumo dice dos palabras seguidas (decirSecuencia, con la pausa de
 * primario) y hay cuatro dibujos: las dos palabras y un distractor de cada
 * una, en un orden al azar fijo para la partida. El niño toca los dos
 * dibujos, en cualquier orden; es correcta si eligió las dos palabras.
 *
 * Contenido: sin ítems nuevos. Los pares salen del banco del grado
 * (bancos.json), con dos reglas:
 *   - los cuatro dibujos de una ronda son distintos (el distractor de una
 *     palabra no puede ser la otra palabra ni el otro distractor);
 *   - ninguna palabra (dicha o distractor) se repite en la partida.
 * La partida tiene la mitad de rondas que ítems usaba (ficha.partida),
 * redondeando para arriba. Si el banco no alcanza, la partida tiene las
 * rondas que se pudieron armar (hoy alcanza: 4 rondas en los dos grados).
 * El id de la ronda combina los dos ítems, en el orden en que se dicen
 * ("DET-P2-03+DET-P2-11").
 */

import { mezclar, type ItemDetective } from "@/lib/entrenamiento/bancos"
import type { Grado, Nivel } from "@/lib/entrenamiento/juegos"
import { PAUSA_MEMOTONO_MS } from "@/lib/entrenamiento/memotono"

/** Una ronda de dos palabras. */
export interface ItemDetectivePar {
  /** Los ids de los dos ítems del banco, en el orden en que se dicen, unidos por "+". */
  id: string
  /** Las dos palabras, en el orden en que las dice Lumo. */
  palabras: [string, string]
  /** Los cuatro dibujos, en orden al azar fijo para la partida. */
  opciones: string[]
}

/** Pausa entre las dos palabras: la de primario (la misma de Memotono). */
export const PAUSA_DETECTIVE_MS = PAUSA_MEMOTONO_MS.primario

/** Reproducciones por ronda (igual que con una palabra). */
export const MAX_ESCUCHAR_DETECTIVE = 3

/** Tope de pasos de la búsqueda de pares: corta aunque el banco sea grande o no alcance. */
const TOPE_BUSQUEDA = 20000

/** true si en ese nivel y grado Detective se juega con dos palabras por ronda. */
export function detectiveConPares(nivel: Nivel, grado: Grado): boolean {
  return nivel === "primario" && grado !== 1
}

/** Rondas de una partida de pares: la mitad de los ítems, redondeando para arriba. */
export function rondasDePares(items: number): number {
  return Math.max(0, Math.ceil(items / 2))
}

interface Candidata {
  a: ItemDetective
  b: ItemDetective
  palabras: string[]
}

/**
 * Arma hasta `rondas` pares del banco, sin repetir ninguna palabra en la
 * partida. Prueba combinaciones en orden al azar (búsqueda con vuelta
 * atrás) y se queda con la que tenga más rondas; si el banco alcanza,
 * siempre devuelve `rondas`.
 */
export function armarParesDetective(
  banco: readonly ItemDetective[],
  rondas: number,
  azar: () => number = Math.random,
): ItemDetectivePar[] {
  const items = mezclar(banco, azar)
  const candidatas: Candidata[] = []
  for (let i = 0; i < items.length; i++) {
    for (let j = i + 1; j < items.length; j++) {
      const a = items[i]
      const b = items[j]
      for (const da of mezclar(a.distractores, azar)) {
        for (const db of mezclar(b.distractores, azar)) {
          const palabras = [a.palabra, b.palabra, da, db]
          if (new Set(palabras).size === 4) candidatas.push({ a, b, palabras })
        }
      }
    }
  }
  const orden = mezclar(candidatas, azar)

  let mejor: Candidata[] = []
  let pasos = 0
  const buscar = (desde: number, usadas: Set<string>, elegidas: Candidata[]): void => {
    pasos++
    if (elegidas.length > mejor.length) mejor = [...elegidas]
    if (mejor.length >= rondas || pasos > TOPE_BUSQUEDA) return
    for (let k = desde; k < orden.length; k++) {
      const c = orden[k]
      if (c.palabras.some((p) => usadas.has(p))) continue
      buscar(k + 1, new Set([...usadas, ...c.palabras]), [...elegidas, c])
      if (mejor.length >= rondas || pasos > TOPE_BUSQUEDA) return
    }
  }
  if (rondas > 0) buscar(0, new Set(), [])

  return mejor.map(({ a, b, palabras }) => {
    const [primero, segundo] = mezclar([a, b], azar)
    return {
      id: `${primero.id}+${segundo.id}`,
      palabras: [primero.palabra, segundo.palabra],
      opciones: mezclar(palabras, azar),
    }
  })
}

/** true si eligió exactamente las dos palabras, en cualquier orden. */
export function paresCorrectos(item: Pick<ItemDetectivePar, "palabras">, elegidas: readonly string[]): boolean {
  const unicas = new Set(elegidas)
  return unicas.size === 2 && item.palabras.every((p) => unicas.has(p))
}

/** true si el ítem es una ronda de dos palabras (y no un ítem del banco de una). */
export function esPar(item: ItemDetective | ItemDetectivePar): item is ItemDetectivePar {
  return "palabras" in item
}
