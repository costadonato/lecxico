/**
 * Modo prueba del profesional: juega los entrenamientos o toma la
 * evaluación entera sin un niño vinculado, eligiendo una etapa escolar.
 * Nada de lo que hace se guarda (ni partidas, ni evaluaciones, ni la
 * preferencia "A a"): cada escritura del camino del juego y de la
 * evaluación mira `prueba` y se saltea.
 *
 * Rutas:
 * - /entrenar/prueba?etapa=<etapa>: el catálogo de juegos del nivel.
 * - /entrenar/prueba/<juego>?etapa=<etapa>&grado=<n>: una partida.
 * - /test/inicial?prueba=<etapa> y /test/primaria?prueba=<etapa>: la evaluación.
 */

import { JUEGOS, type CodigoJuego, type FichaJuego, type Grado } from "@/lib/entrenamiento/juegos"
import type { GradosHabilitados } from "@/lib/entrenamiento/partidas"
import { juegosPorBloque } from "@/lib/entrenamiento/presentacion"
import { gradoParaFranja, recomendacion, type BloqueParaFranja, type Franja } from "@/lib/test/franjas"
import { ETAPAS_ESCOLARES, NIVEL_LABEL, nivelParaEtapa, type BloqueCodigo, type EtapaEscolar, type Nivel } from "@/lib/test/bloques"

/** El nombre que se muestra en las bandas del modo prueba. */
export const NINO_PRUEBA = { nombre: "Niño", apellido: "de prueba" } as const

/** Id del niño en el marco de juego del modo prueba (no es un uuid: nunca llega a la base). */
export const ID_NINO_PRUEBA = "prueba"

/** Texto del chip gris de las bandas del modo prueba. */
export const TEXTO_CHIP_PRUEBA = "Modo prueba · no se guarda"

/** En el modo prueba los 3 grados de todos los juegos están habilitados (no hay desbloqueo). */
export const GRADOS_PRUEBA: GradosHabilitados = Object.fromEntries(
  (Object.keys(JUEGOS) as CodigoJuego[]).map((codigo) => [codigo, 3 as Grado]),
)

/** Edad típica de cada etapa escolar (para el diálogo y las bandas). */
export const EDAD_ETAPA: Record<EtapaEscolar, number> = {
  sala_4: 4,
  sala_5: 5,
  primero: 6,
  segundo: 7,
  tercero: 8,
}

/** La etapa del query param (`etapa` o `prueba`), o null si no es una de ETAPAS_ESCOLARES. */
export function leerEtapaPrueba(valor: string | null | undefined): EtapaEscolar | null {
  return ETAPAS_ESCOLARES.find((e) => e.valor === valor)?.valor ?? null
}

/** "Sala de 4 · 4 años", "2do grado · 7 años". */
export function etiquetaEtapa(etapa: EtapaEscolar): string {
  const label = ETAPAS_ESCOLARES.find((e) => e.valor === etapa)?.label ?? etapa
  return `${label} · ${EDAD_ETAPA[etapa]} años`
}

/** Las etapas del diálogo, agrupadas por nivel: "Nivel inicial" (salas) y "Nivel primario" (grados). */
export const ETAPAS_POR_NIVEL: readonly { nivel: Nivel; titulo: string; etapas: EtapaEscolar[] }[] = (
  ["inicial", "primario"] as const
).map((nivel) => ({
  nivel,
  titulo: `Nivel ${NIVEL_LABEL[nivel].toLowerCase()}`,
  etapas: ETAPAS_ESCOLARES.map((e) => e.valor).filter((e) => nivelParaEtapa(e) === nivel),
}))

/** Catálogo de prueba de la etapa o, con `juego`, una partida de prueba (grado 1 por defecto). */
export function rutaPruebaEntrenamiento(etapa: EtapaEscolar, juego?: string, grado?: Grado): string {
  if (!juego) return `/entrenar/prueba?etapa=${etapa}`
  return `/entrenar/prueba/${encodeURIComponent(juego)}?etapa=${etapa}&grado=${grado ?? 1}`
}

/** La evaluación de prueba del nivel de la etapa: /test/inicial?prueba=sala_4, /test/primaria?prueba=segundo. */
export function rutaPruebaTest(etapa: EtapaEscolar): string {
  return `/test/${nivelParaEtapa(etapa) === "inicial" ? "inicial" : "primaria"}?prueba=${etapa}`
}

/**
 * Decide si se puede tomar la evaluación de `nivel` en modo prueba con la
 * etapa `valor` (el query param `prueba`). Una etapa inválida da el mensaje
 * de siempre; una etapa de otro nivel, el mismo aviso que con un niño real.
 * El rol (solo profesional) lo verifica useAccesoTest antes.
 */
export function accesoPrueba(
  valor: string | null | undefined,
  nivel: Nivel,
): { permitido: true; etapa: EtapaEscolar } | { permitido: false; motivo: string | null } {
  const etapa = leerEtapaPrueba(valor)
  if (!etapa) return { permitido: false, motivo: null }
  const nivelEtapa = nivelParaEtapa(etapa)
  if (nivelEtapa !== nivel) {
    return {
      permitido: false,
      motivo: `Por su etapa escolar, al niño de prueba le corresponde la evaluación de nivel ${NIVEL_LABEL[nivelEtapa]}.`,
    }
  }
  return { permitido: true, etapa }
}

/** Un bloque recomendado en la evaluación de prueba, con sus juegos (el principal primero). */
export interface BloqueRecomendadoPrueba {
  bloque: BloqueCodigo
  franja: Franja
  juegos: FichaJuego[]
}

/**
 * La recomendación de juegos de la evaluación de prueba: los bloques en
 * "intermedio" o "a observar" según la etapa elegida (`recomendacion` de
 * S11) y los juegos del nivel para cada uno, incluido Nombrá rápido.
 */
export function recomendacionPrueba(
  nivel: Nivel,
  bloques: readonly BloqueParaFranja[],
  etapa: EtapaEscolar,
): BloqueRecomendadoPrueba[] {
  const franjas = new Map(
    recomendacion(nivel, bloques, gradoParaFranja(nivel, etapa)).recomendados.map((b) => [b.bloque_codigo, b.franja]),
  )
  // En el orden de los bloques de la evaluación.
  return juegosPorBloque(nivel, { incluirSoloConsulta: true }).flatMap((g) => {
    const franja = franjas.get(g.bloque)
    return franja ? [{ bloque: g.bloque, franja, juegos: g.juegos }] : []
  })
}
