/*
 * RELOJES VISIBLES DEL ENTRENAMIENTO (correcciones del 26/11/2026)
 * ------------------------------------------------------------------
 * Dos relojes en m:ss que ve el niño:
 *   - el cronómetro de cada pregunta de Leé y descubrí (corrección 3),
 *     que cuenta para arriba desde 0:00 y no se guarda;
 *   - la cuenta regresiva de Ojo de lince, grado 3 (corrección 5), que
 *     arranca en el límite y llega a 0:00.
 * Los dos se muestran por segundos enteros, sin animación.
 */

/** "m:ss" de los segundos ENTEROS transcurridos (0,9 s todavía es "0:00"). Nunca negativo. */
export function textoReloj(ms: number): string {
  const segundos = Number.isFinite(ms) ? Math.max(0, Math.floor(ms / 1000)) : 0
  const minutos = Math.floor(segundos / 60)
  return `${minutos}:${String(segundos % 60).padStart(2, "0")}`
}

/**
 * Segundos que quedan de un límite, redondeados para arriba: al empezar
 * se ve el límite entero ("1:00") y "0:00" recién cuando se terminó el
 * tiempo. Nunca baja de 0.
 */
export function segundosRestantes(limiteSegundos: number, transcurridoMs: number): number {
  return Math.max(0, Math.ceil((limiteSegundos * 1000 - Math.max(0, transcurridoMs)) / 1000))
}
