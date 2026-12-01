/*
 * MOVIMIENTO DECORATIVO CON FIN (WCAG 2.2.2)
 * ------------------------------------------------------------------
 * Las animaciones decorativas en bucle (objetos que flotan, la sombra de
 * Lex y Lumo, los gestos de Lumo) se detienen solas a los 5 segundos o
 * antes, sin depender de "reducir movimiento" del sistema. No se usa para
 * las animaciones que son la actividad (las gotas de Lluvia) ni para las
 * que acompañan un audio mientras suena.
 */

/** Segundos que puede durar, como máximo, una animación decorativa. */
export const LIMITE_MOVIMIENTO = 5

/** Lo que importa de la transición de un bucle (en segundos, como Motion). */
export interface CicloAnimacion {
  /** Duración de un ciclo. */
  duration: number
  /** Espera antes del primer ciclo. */
  delay?: number
  /** Pausa entre un ciclo y el siguiente. */
  repeatDelay?: number
}

/**
 * Convierte un bucle infinito en uno finito que termina antes de `limite`
 * segundos contados desde que aparece (incluida la espera inicial).
 *
 * - Cada ciclo empieza y termina en la posición de reposo (los keyframes
 *   vuelven al primer valor), así que al terminar queda quieto ahí.
 * - Si un ciclo no entra en el tiempo que queda, se acelera para que entre
 *   una vez; si no queda tiempo, dura 0 y no se mueve.
 * - `repeat` es la cantidad de repeticiones después del primer ciclo, como
 *   en Motion.
 */
export function bucleFinito<const T extends CicloAnimacion>(
  transicion: T,
  limite: number = LIMITE_MOVIMIENTO,
): T & { repeat: number } {
  const espera = transicion.delay ?? 0
  const pausa = transicion.repeatDelay ?? 0
  const disponible = limite - espera
  if (disponible <= 0) return { ...transicion, duration: 0, repeat: 0 }
  if (transicion.duration >= disponible) return { ...transicion, duration: disponible, repeat: 0 }
  const repeticiones = Math.floor((disponible - transicion.duration) / (transicion.duration + pausa))
  return { ...transicion, repeat: repeticiones }
}

/** Segundos que dura en total una transición finita, con su espera. */
export function duracionTotal(transicion: CicloAnimacion & { repeat: number }): number {
  const pausa = transicion.repeatDelay ?? 0
  return (transicion.delay ?? 0) + transicion.duration * (transicion.repeat + 1) + pausa * transicion.repeat
}
