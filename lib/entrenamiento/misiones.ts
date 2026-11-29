/*
 * MISIONES DE LEX Y LUMO (S15b)
 * ------------------------------------------------------------------
 * Una misión es una historia de Lex y Lumo que une 3 desafíos (3 juegos
 * distintos del nivel del niño), jugados en orden: historia → desafío 1 →
 * puente → desafío 2 → puente → desafío 3 → final con festejo. Las
 * partidas de una misión no desbloquean grados (0008: `mision` no nulo).
 *
 * - Genéricas: 3 por nivel, siempre disponibles en el área del niño
 *   (práctica en casa, en el grado habilitado de cada juego).
 * - Propias del profesional: una tarea con es_mision = true; la historia
 *   sale de MARCOS_MISION, elegida por el id de la tarea (marcoParaTarea).
 *
 * Los textos son el borrador del 29/11/2026, a revisar con las
 * especialistas (docs/prompts/s15b-misiones.md, sección 6).
 */

import { JUEGOS, type CodigoJuego, type Grado, type Nivel } from "@/lib/entrenamiento/juegos"
import { gradoDe, type GradosHabilitados } from "@/lib/entrenamiento/partidas"
import type { PoseDe } from "@/lib/personajes"

/** Una escena: lo que dice el personaje (se escucha con el botón del globo; nada suena solo). */
export type EscenaMision =
  | { texto: string; personaje: "lex"; pose: PoseDe<"lex"> }
  | { texto: string; personaje: "lumo"; pose: PoseDe<"lumo"> }

export interface HistoriaMision {
  codigo: string
  titulo: string
  intro: EscenaMision
  /** El puente antes de cada desafío. */
  puentes: [EscenaMision, EscenaMision, EscenaMision]
  cierre: EscenaMision
}

export interface MisionGenerica extends HistoriaMision {
  nivel: Nivel
  /** Los 3 desafíos, en orden. */
  juegos: [CodigoJuego, CodigoJuego, CodigoJuego]
}

const lex = (pose: PoseDe<"lex">, texto: string): EscenaMision => ({ personaje: "lex", pose, texto })
const lumo = (pose: PoseDe<"lumo">, texto: string): EscenaMision => ({ personaje: "lumo", pose, texto })

/* ------------------------------------------------------------------ */
/*  Misiones genéricas                                                  */
/* ------------------------------------------------------------------ */

export const MISIONES_GENERICAS: readonly MisionGenerica[] = [
  // Inicial
  {
    codigo: "jardin-sonidos",
    titulo: "El jardín de los sonidos",
    nivel: "inicial",
    juegos: ["detective", "rima", "palmas"],
    intro: lumo("holograma", "¡Hola! Soy Lumo. En el jardín de Lex se escondieron los sonidos. Las flores ya no cantan. ¿Nos ayudás a encontrarlos?"),
    puentes: [
      lumo("explicando", "Escuchá con atención. Detrás de cada flor hay un sonido escondido."),
      lex("alentando", "¡Muy bien! Ahora las mariposas quieren jugar a las rimas."),
      lex("explicando", "¡Ya casi! Para despertar al árbol grande, hay que aplaudir cada palabra."),
    ],
    cierre: lumo("festejando", "¡Lo lograste! Las flores cantan otra vez. ¡Gracias por ayudarnos!"),
  },
  {
    codigo: "fiesta-lumo",
    titulo: "La fiesta de Lumo",
    nivel: "inicial",
    juegos: ["memotono", "tocalo", "detective"],
    intro: lex("volando", "¡Hoy es la fiesta de Lumo! Pero falta preparar todo. Lex y vos son los ayudantes."),
    puentes: [
      lex("explicando", "Primero, hay que recordar qué cosas lleva la fiesta. ¡Escuchá bien el orden!"),
      lumo("alentando", "¡Llegaron los globos! Tocá rápido lo que te pide Lumo."),
      lumo("explicando", "Por último, adiviná qué sonidos tiene la canción de la fiesta."),
    ],
    cierre: lex("festejando", "¡Todo listo! Empieza la fiesta. ¡Gracias por tu ayuda!"),
  },
  {
    codigo: "viaje-globo",
    titulo: "El viaje en globo",
    nivel: "inicial",
    juegos: ["palmas", "memotono", "rima"],
    intro: lex("volando", "Lex encontró un globo gigante. ¡Vamos a volar con él! Para subir, hay que pasar tres pruebas."),
    puentes: [
      lex("explicando", "Para inflar el globo, aplaudí cada pedacito de las palabras."),
      lumo("alentando", "¡Arriba! Las nubes dicen palabras. Recordalas en orden."),
      lumo("explicando", "Para bajar, buscá las palabras que suenan igual al final."),
    ],
    cierre: lex("festejando", "¡Qué gran viaje! Volvimos a casa. ¡Gracias por volar con nosotros!"),
  },
  // Primario
  {
    codigo: "mapa-tesoro",
    titulo: "El mapa del tesoro",
    nivel: "primario",
    juegos: ["detective", "rompe", "lee"],
    intro: lex("volando", "Lex y Lumo encontraron un mapa viejo. Dice que hay un tesoro en la isla. Para llegar, hay que resolver tres pistas."),
    puentes: [
      lumo("explicando", "La primera pista está en los sonidos de las palabras. ¡Escuchá bien!"),
      lex("explicando", "El puente está roto. Uní las sílabas para armar las palabras y cruzar."),
      lex("alentando", "¡Encontramos el cofre! Tiene una nota. Leela y respondé para abrirlo."),
    ],
    cierre: lex("festejando", "¡El cofre se abrió! El tesoro eran libros llenos de aventuras. ¡Gracias por ayudarnos!"),
  },
  {
    codigo: "nave-lumo",
    titulo: "La nave de Lumo",
    nivel: "primario",
    juegos: ["planeta", "eco", "memotono"],
    intro: lumo("holograma", "La nave de Lumo aterrizó en un planeta raro. Ahí usan palabras que no conocemos. ¡Ayudanos a volver a casa!"),
    puentes: [
      lumo("explicando", "Los habitantes escriben palabras de otro planeta. Leé cada una y elegí cómo suena."),
      lex("explicando", "La radio de la nave repite palabras. Escribilas para encenderla."),
      lumo("alentando", "Para despegar, hay que recordar el código secreto en orden."),
    ],
    cierre: lumo("festejando", "¡Despegamos! La nave vuelve a casa. ¡Gracias por tu ayuda!"),
  },
  {
    codigo: "biblioteca-magica",
    titulo: "La biblioteca mágica",
    nivel: "primario",
    juegos: ["caza", "rima", "tocalo"],
    intro: lex("volando", "En la biblioteca mágica, un viento travieso desordenó todo. Las palabras se escaparon de los libros."),
    puentes: [
      lex("explicando", "Algunas palabras volvieron mal escritas. ¡Encontrá los errores!"),
      lumo("explicando", "Los poemas perdieron sus rimas. Buscá las palabras que suenan igual."),
      lumo("alentando", "¡Rápido! Todo se escapa. Tocá lo que nombra Lumo."),
    ],
    cierre: lex("festejando", "¡La biblioteca está ordenada otra vez! Los libros te dan las gracias."),
  },
]

/** Las 3 misiones genéricas de un nivel, en orden. */
export function misionesDelNivel(nivel: Nivel): MisionGenerica[] {
  return MISIONES_GENERICAS.filter((m) => m.nivel === nivel)
}

/** La misión genérica con ese código, o undefined. */
export function misionPorCodigo(codigo: string): MisionGenerica | undefined {
  return MISIONES_GENERICAS.find((m) => m.codigo === codigo)
}

/* ------------------------------------------------------------------ */
/*  Marcos para las misiones propias (sirven con cualquier juego)       */
/* ------------------------------------------------------------------ */

export const MARCOS_MISION: readonly [HistoriaMision, HistoriaMision, HistoriaMision] = [
  {
    codigo: "marco-puertas",
    titulo: "Las tres puertas del castillo",
    intro: lex("volando", "Lex y Lumo llegaron a un castillo con tres puertas cerradas. Cada puerta se abre con un desafío."),
    puentes: [
      lex("explicando", "Primera puerta. ¡Vamos con el primer desafío!"),
      lumo("alentando", "¡Se abrió! Ahora, la segunda puerta."),
      lex("alentando", "¡Falta una! La última puerta es la más grande."),
    ],
    cierre: lex("festejando", "¡Abriste las tres puertas! Adentro había una fiesta para vos."),
  },
  {
    codigo: "marco-tren",
    titulo: "El tren de las estrellas",
    intro: lumo("holograma", "El tren de las estrellas está por salir. Para arrancar, necesita tres estrellas."),
    puentes: [
      lumo("explicando", "Ganá la primera estrella."),
      lex("alentando", "¡Una estrella! El tren empieza a moverse. Vamos por la segunda."),
      lumo("alentando", "¡Ya casi llegamos! Falta la última estrella."),
    ],
    cierre: lumo("festejando", "¡Tres estrellas! El tren llegó a la estación. ¡Qué gran viaje!"),
  },
  {
    codigo: "marco-islas",
    titulo: "Las islas de Lumo",
    intro: lumo("holograma", "Lumo quiere visitar tres islas en su barco. En cada isla lo espera un desafío."),
    puentes: [
      lumo("explicando", "Llegamos a la primera isla."),
      lex("alentando", "¡Muy bien! Navegamos a la segunda isla."),
      lumo("alentando", "¡Tierra a la vista! Es la última isla."),
    ],
    cierre: lumo("festejando", "¡Visitaste las tres islas! Lumo te regala su mapa."),
  },
]

/**
 * El marco de una misión propia, elegido de forma determinista por el id
 * de la tarea (suma de los códigos de sus caracteres, módulo 3): la misma
 * tarea da siempre la misma historia, para el niño y para el profesional.
 */
export function marcoParaTarea(tareaId: string): HistoriaMision {
  let suma = 0
  for (let i = 0; i < tareaId.length; i++) suma += tareaId.charCodeAt(i)
  return MARCOS_MISION[suma % MARCOS_MISION.length]
}

/* ------------------------------------------------------------------ */
/*  Desafíos                                                            */
/* ------------------------------------------------------------------ */

export interface DesafioMision {
  /** 1, 2 o 3. */
  orden: number
  juego: CodigoJuego
  grado: Grado
  jugado: boolean
}

/** Los 3 desafíos de una misión genérica, cada uno en el grado habilitado en casa de su juego. */
export function desafiosDeMisionGenerica(mision: MisionGenerica, grados: GradosHabilitados): DesafioMision[] {
  return mision.juegos.map((juego, i) => ({ orden: i + 1, juego, grado: gradoDe(grados, juego), jugado: false }))
}

/** El primer desafío (por orden) sin jugar, o null si están todos. */
export function siguienteDesafio<T extends { orden: number; jugado: boolean }>(items: readonly T[]): T | null {
  return [...items].sort((a, b) => a.orden - b.orden).find((i) => !i.jugado) ?? null
}

/** Título de una misión propia para el niño: "Misión de Lex y Lumo: [nombre o título del marco]". */
export function tituloMisionPropia(tarea: { id: string; nombre: string | null }): string {
  return `Misión de Lex y Lumo: ${tarea.nombre?.trim() || marcoParaTarea(tarea.id).titulo}`
}

/** Ícono de cada juego de una lista (para el camino de 3 pasos). */
export function iconosDe(juegos: readonly CodigoJuego[]): string[] {
  return juegos.map((j) => JUEGOS[j].icono)
}

/** true si el desafío se puede abrir: juego del catálogo, del nivel, que se juega en casa y con grado 1, 2 o 3. */
export function desafioJugable(desafio: { juego: string; grado: number }, nivel: Nivel): boolean {
  const ficha = (JUEGOS as Record<string, (typeof JUEGOS)[CodigoJuego] | undefined>)[desafio.juego]
  return !!ficha && !!ficha.niveles[nivel] && !ficha.soloConsulta && [1, 2, 3].includes(desafio.grado)
}

/* ------------------------------------------------------------------ */
/*  Recorrido de una misión (reductor)                                  */
/* ------------------------------------------------------------------ */

/**
 * Escena de la misión. `n` es el índice del desafío (0, 1 o 2). Ninguna
 * escena es una salida: salir de la misión es una navegación aparte (el
 * botón del final o la salida confirmada).
 */
export type EtapaMision = { tipo: "intro" } | { tipo: "puente"; n: number } | { tipo: "jugando"; n: number } | { tipo: "final" }

export interface EstadoMision {
  etapa: EtapaMision
  /** Un valor por desafío: si ya se jugó (en una propia, lo que dice tareas_del_nino). */
  hechos: boolean[]
}

export type AccionMision =
  | { tipo: "empezar" }
  | { tipo: "aJugar" }
  | { tipo: "terminoDesafio" }
  /** Retoma una misión propia desde el desafío `desde` (índice): los anteriores cuentan como hechos. */
  | { tipo: "retomar"; desde: number }

/** El estado al entrar: la intro, con los desafíos ya jugados marcados. */
export function estadoInicialMision(desafios: readonly { jugado: boolean }[]): EstadoMision {
  return { etapa: { tipo: "intro" }, hechos: desafios.map((d) => d.jugado) }
}

/** El primer desafío sin jugar desde `desde` (y si no hay, desde el principio), o null. */
export function proximoSinJugar(hechos: readonly boolean[], desde = 0): number | null {
  for (let k = desde; k < hechos.length; k++) if (!hechos[k]) return k
  for (let k = 0; k < Math.min(desde, hechos.length); k++) if (!hechos[k]) return k
  return null
}

const puenteOFinal = (hechos: boolean[], desde: number): EtapaMision => {
  const n = proximoSinJugar(hechos, desde)
  return n === null ? { tipo: "final" } : { tipo: "puente", n }
}

/**
 * intro → puente(n) → jugando(n) → puente(siguiente) … → final.
 * - empezar: desde la intro, al puente del primer desafío sin jugar.
 * - retomar(desde): desde la intro, al puente de `desde` (los anteriores, hechos).
 * - aJugar: del puente(n) a jugando(n). Nunca sale de la misión.
 * - terminoDesafio: marca jugando(n) como hecho y va al puente del
 *   siguiente sin jugar, o al final si no queda ninguno.
 * Una acción que no corresponde a la escena actual no cambia nada.
 */
export function reducirMision(estado: EstadoMision, accion: AccionMision): EstadoMision {
  const { etapa, hechos } = estado
  switch (accion.tipo) {
    case "empezar":
      return etapa.tipo === "intro" ? { hechos, etapa: puenteOFinal(hechos, 0) } : estado
    case "retomar": {
      if (etapa.tipo !== "intro") return estado
      const desde = Math.max(0, Math.trunc(accion.desde))
      const marcados = hechos.map((h, k) => h || k < desde)
      return { hechos: marcados, etapa: puenteOFinal(marcados, desde) }
    }
    case "aJugar":
      return etapa.tipo === "puente" ? { hechos, etapa: { tipo: "jugando", n: etapa.n } } : estado
    case "terminoDesafio": {
      if (etapa.tipo !== "jugando") return estado
      const marcados = hechos.map((h, k) => h || k === etapa.n)
      return { hechos: marcados, etapa: puenteOFinal(marcados, etapa.n + 1) }
    }
  }
}

/** Si después del desafío que se está jugando queda otro sin jugar ("Seguir la misión") o no ("Ver el final"). */
export function quedaOtroDesafio(estado: EstadoMision): boolean {
  if (estado.etapa.tipo !== "jugando") return false
  const n = estado.etapa.n
  return proximoSinJugar(
    estado.hechos.map((h, k) => h || k === n),
    n + 1,
  ) !== null
}
