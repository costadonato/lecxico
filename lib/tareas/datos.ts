/**
 * Datos de las tareas para el hogar (S15a, migración 0009). Reciben el
 * cliente de Supabase (como lib/seguimiento/datos.ts).
 *
 *   crear_tarea        → crearTarea
 *   cancelar_tarea     → cancelarTarea
 *   tareas_del_nino    → tareasDelNino (niño)
 *   autores_de_tareas  → nombre del autor en cargarTareasDeNino
 *
 * Qué tareas y qué partidas ve el profesional lo decide la RLS (las suyas o,
 * si el tutor compartió el historial, las de todos): acá no se agrega
 * ningún filtro de permisos propio.
 */
import type { SupabaseClient } from "@supabase/supabase-js"
import type { CodigoJuego, Grado } from "@/lib/entrenamiento/juegos"
import { esCodigoJuego } from "@/lib/entrenamiento/presentacion"
import {
  leerTareasDelNino,
  type ItemTarea,
  type JuegoElegido,
  type LetraTarea,
  type PartidaDeTarea,
  type TareaDelNino,
  type TareaListable,
} from "@/lib/tareas/tareas"

/** Una tarea como la ve el profesional, con sus juegos y las partidas para el avance. */
export interface TareaProfesional extends TareaListable {
  id: string
  profesional_id: string | null
  nombre: string | null
  es_mision: boolean
  letra: LetraTarea
  items: ItemTarea[]
  /** Nombre del niño (null si el perfil no es visible). */
  nino: { nombre: string; apellido: string } | null
  /** Nombre del profesional que la asignó (null si borró su cuenta o no se conoce). */
  autor: { nombre: string; apellido: string } | null
  partidas: PartidaDeTarea[]
}

/**
 * Mensajes de crear_tarea y cancelar_tarea (0009) que se pueden mostrar tal
 * cual: hablan de lo que se eligió, no de si el niño existe.
 */
const MENSAJES_SERVIDOR = [
  "La tarea necesita una lista de juegos.",
  "La tarea tiene que tener entre 1 y 10 juegos.",
  "La lista de juegos no es válida.",
  "Un juego no se puede repetir en la misma tarea.",
  "Falta la fecha de inicio.",
  "La fecha de inicio no puede ser anterior a hoy.",
  "Falta la fecha límite.",
  "La fecha límite tiene que ser mañana o después.",
  "La fecha límite no puede ser anterior a la fecha de inicio.",
  "La fecha límite puede ser hasta 90 días después de la fecha de inicio.",
  "La letra tiene que ser mayúscula o minúscula.",
  "Falta indicar si la tarea acepta entregas fuera de término.",
  "El nombre puede tener hasta 80 caracteres.",
  "El grado tiene que ser 1, 2 o 3.",
  "Una misión lleva 3 juegos distintos.",
  "No se puede cancelar una tarea vencida: queda en el historial.",
]

function textoError(error: unknown): string {
  if (error instanceof Error) return error.message
  if (typeof error === "object" && error !== null && "message" in error) return String((error as { message: unknown }).message)
  return ""
}

/** Mensaje para el usuario: el del servidor si es uno de los conocidos; si no, `generico`. */
export function mensajeErrorTarea(error: unknown, generico: string): string {
  const texto = textoError(error)
  const conocido = MENSAJES_SERVIDOR.find((m) => texto.includes(m))
  if (conocido) return conocido
  if (texto.includes("no se puede asignar a este niño")) return "Uno de los juegos no se puede asignar a este niño."
  if (texto.includes("vínculo activo")) return "No tenés un vínculo activo con este niño."
  if (/fetch|network|conexi/i.test(texto)) return "No se pudo conectar. Revisá tu conexión y probá de nuevo."
  return generico
}

export async function crearTarea(
  supabase: SupabaseClient,
  t: {
    ninoId: string
    juegos: readonly JuegoElegido[]
    desde: string
    limite: string
    letra: LetraTarea
    aceptaTardias: boolean
    nombre: string | null
    /** Misión de Lex y Lumo (S15b): 3 juegos distintos, en el orden de los desafíos. */
    esMision?: boolean
  },
): Promise<string> {
  const { data, error } = await supabase.rpc("crear_tarea", {
    p_nino: t.ninoId,
    p_items: t.juegos.map((j) => ({ juego: j.juego, grado: j.grado })),
    p_desde: t.desde,
    p_limite: t.limite,
    p_letra: t.letra,
    p_acepta_tardias: t.aceptaTardias,
    p_nombre: t.nombre?.trim() || null,
    p_es_mision: t.esMision === true,
  })
  if (error || !data) throw new Error(mensajeErrorTarea(error, "No se pudo asignar la tarea. Probá de nuevo."))
  return data as string
}

export async function cancelarTarea(supabase: SupabaseClient, tareaId: string): Promise<void> {
  const { error } = await supabase.rpc("cancelar_tarea", { p_tarea: tareaId })
  if (error) throw new Error(mensajeErrorTarea(error, "No se pudo cancelar la tarea. Probá de nuevo."))
}

/** Las tareas que el niño de la sesión puede hacer hoy (tareas_del_nino). */
export async function tareasDelNino(supabase: SupabaseClient): Promise<TareaDelNino[]> {
  const { data, error } = await supabase.rpc("tareas_del_nino")
  if (error) throw new Error(mensajeErrorTarea(error, "No se pudieron cargar las tareas."))
  return leerTareasDelNino(data)
}

/* ------------------------------------------------------------------ */
/*  Profesional                                                         */
/* ------------------------------------------------------------------ */

const COLUMNAS_TAREA =
  "id, nino_id, profesional_id, nombre, es_mision, estado, fecha_desde, fecha_limite, letra, acepta_tardias, created_at, completada_at, " +
  "entrenamiento_tarea_item (orden, juego, grado), " +
  "nino:profiles!entrenamiento_tarea_nino_id_fkey (nombre, apellido)"

interface FilaTarea extends TareaListable {
  id: string
  profesional_id: string | null
  nombre: string | null
  es_mision: boolean
  letra: LetraTarea
  entrenamiento_tarea_item: { orden: number; juego: string; grado: number }[] | null
  nino: { nombre: string; apellido: string } | null
}

/** Ids por consulta de partidas (la lista va en la URL). */
const IDS_POR_CONSULTA = 100

const aGrado = (n: number): Grado => (n === 2 || n === 3 ? n : 1)

/** Partidas de esas tareas que el profesional puede ver (RLS de la 0008). */
async function partidasDeTareas(supabase: SupabaseClient, ids: string[]): Promise<Map<string, PartidaDeTarea[]>> {
  const porTarea = new Map<string, PartidaDeTarea[]>()
  for (let i = 0; i < ids.length; i += IDS_POR_CONSULTA) {
    const { data, error } = await supabase
      .from("entrenamiento_partida")
      .select("tarea_id, juego, grado, correctas, total, created_at")
      .in("tarea_id", ids.slice(i, i + IDS_POR_CONSULTA))
    if (error) throw new Error("No se pudo cargar el avance de las tareas.")
    for (const p of (data ?? []) as (PartidaDeTarea & { tarea_id: string })[]) {
      porTarea.set(p.tarea_id, [...(porTarea.get(p.tarea_id) ?? []), p])
    }
  }
  return porTarea
}

function aTarea(
  f: FilaTarea,
  partidas: Map<string, PartidaDeTarea[]>,
  autores: Map<string, { nombre: string; apellido: string }>,
): TareaProfesional {
  const { entrenamiento_tarea_item, ...resto } = f
  return {
    ...resto,
    items: (entrenamiento_tarea_item ?? [])
      .filter((i) => esCodigoJuego(i.juego))
      .map((i) => ({ orden: i.orden, juego: i.juego as CodigoJuego, grado: aGrado(i.grado) }))
      .sort((a, b) => a.orden - b.orden),
    autor: f.profesional_id ? (autores.get(f.profesional_id) ?? null) : null,
    partidas: partidas.get(f.id) ?? [],
  }
}

async function completar(
  supabase: SupabaseClient,
  filas: FilaTarea[],
  autores: Map<string, { nombre: string; apellido: string }>,
): Promise<TareaProfesional[]> {
  const partidas = await partidasDeTareas(
    supabase,
    filas.map((f) => f.id),
  )
  return filas.map((f) => aTarea(f, partidas, autores))
}

/**
 * Las tareas que asignó el profesional, con sus juegos, el nombre del niño
 * y las partidas para el avance. Las de niños sin vínculo activo las saca
 * la RLS; la página además se queda con las de sus niños vinculados.
 */
export async function cargarTareasDelProfesional(
  supabase: SupabaseClient,
  { profesionalId }: { profesionalId: string },
): Promise<TareaProfesional[]> {
  const { data, error } = await supabase
    .from("entrenamiento_tarea")
    .select(COLUMNAS_TAREA)
    .eq("profesional_id", profesionalId)
    .order("fecha_limite", { ascending: true })
  if (error) throw new Error("No se pudieron cargar las tareas.")
  return completar(supabase, (data ?? []) as unknown as FilaTarea[], new Map())
}

/**
 * Todas las tareas que el profesional puede ver de un niño (las suyas y, si
 * el tutor compartió el historial, las de los demás), con el nombre de
 * quien la asignó (autores_de_tareas) y las partidas para el avance.
 */
export async function cargarTareasDeNino(supabase: SupabaseClient, ninoId: string): Promise<TareaProfesional[]> {
  const [tareasRes, autoresRes] = await Promise.all([
    supabase.from("entrenamiento_tarea").select(COLUMNAS_TAREA).eq("nino_id", ninoId).order("fecha_limite", { ascending: true }),
    supabase.rpc("autores_de_tareas", { p_nino: ninoId }),
  ])
  if (tareasRes.error || autoresRes.error) throw new Error("No se pudieron cargar las tareas.")
  const autores = new Map(
    ((autoresRes.data ?? []) as { profesional_id: string; nombre: string; apellido: string }[]).map((a) => [
      a.profesional_id,
      { nombre: a.nombre, apellido: a.apellido },
    ]),
  )
  return completar(supabase, (tareasRes.data ?? []) as unknown as FilaTarea[], autores)
}
