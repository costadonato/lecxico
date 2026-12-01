/**
 * Datos del detalle de un niño y de sus evaluaciones, para el profesional.
 * Son consultas directas con la RLS: el profesional solo lee perfil, ninos,
 * evaluaciones, bloques y partidas del entrenamiento de un niño con vínculo ACTIVO. El
 * niño no lee ninguna evaluación, ni las suyas (0007, S10).
 * Si algo no se puede leer se devuelve "sin-acceso", sin distinguir entre
 * "no existe" y "no se tiene acceso".
 */
import type { SupabaseClient } from "@supabase/supabase-js"
import { createClient } from "@/lib/supabase/client"
import { recomendacionParaNino, type DisponibilidadRecomendacion } from "@/lib/test/franjas"
import type { EntrenamientoPartida, Nino, Profile, Test, TestBloqueResultado } from "@/lib/types/database"

const UUID_RE = /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i

export type ResultadoCarga<T> = { estado: "sin-acceso" } | { estado: "listo"; datos: T }

export type TestConBloques = Test & { bloques: TestBloqueResultado[] }

export interface DetalleNino {
  perfil: Profile
  nino: Nino
  /** Vínculo activo del profesional actual con el niño. */
  vinculo: { id: string; fecha_afiliacion: string | null; comparte_historial: boolean }
  /**
   * Las evaluaciones del niño que el usuario puede ver, de la más reciente a
   * la más vieja. Para el profesional, la RLS (0005) deja solo las suyas, o
   * las de todos si el tutor compartió el historial.
   */
  tests: TestConBloques[]
  /**
   * Las últimas partidas del entrenamiento que el profesional puede ver
   * (0008: la práctica, siempre; consulta y tareas, según el historial
   * compartido), de la más reciente a la más vieja.
   */
  partidas: PartidaHistorial[]
  /** Cantidad total de partidas visibles (no solo las de `partidas`). */
  totalPartidas: number
}

/** Columnas de una partida que muestra el historial. */
export type PartidaHistorial = Pick<
  EntrenamientoPartida,
  "id" | "juego" | "grado" | "origen" | "mision" | "correctas" | "total" | "porcentaje" | "created_at"
>

/** Cuántas partidas muestra el historial de /ninos/[id]. */
export const PARTIDAS_EN_HISTORIAL = 20

function lanzar(error: { message: string } | null) {
  if (error) throw new Error(error.message || "No se pudo cargar la información.")
}

/**
 * Las evaluaciones visibles de un niño, de la más reciente a la más vieja,
 * con sus bloques traídos en UNA sola consulta. Qué es "visible" lo decide
 * la RLS: el profesional con vínculo activo ve las que tomó él, o las de
 * todos si el tutor compartió el historial (0005). Con la sesión del niño
 * devuelve siempre una lista vacía (0007).
 *
 * select("*") trae `etapa_escolar` (0011), la etapa del niño al tomar cada
 * evaluación, que da el grado de sus franjas. Si la 0011 todavía no está
 * aplicada, la columna no llega y se usa la etapa actual, como antes.
 */
export async function cargarTestsConBloques(supabase: SupabaseClient, ninoId: string): Promise<TestConBloques[]> {
  const { data, error } = await supabase
    .from("test")
    .select("*")
    .eq("nino_id", ninoId)
    .order("fecha", { ascending: false })
    .order("created_at", { ascending: false })
  lanzar(error)
  const tests = (data ?? []) as Test[]
  if (tests.length === 0) return []

  // select("*") trae también tiempo_ms, errores y detalle (denominación rápida, 0006).
  const { data: bloques, error: bloquesError } = await supabase
    .from("test_bloque_resultado")
    .select("*")
    .in(
      "test_id",
      tests.map((t) => t.id),
    )
    .order("orden", { ascending: true })
  lanzar(bloquesError)

  const bloquesPorTest = new Map<string, TestBloqueResultado[]>()
  for (const b of (bloques ?? []) as TestBloqueResultado[]) {
    bloquesPorTest.set(b.test_id, [...(bloquesPorTest.get(b.test_id) ?? []), b])
  }
  return tests.map((t) => ({ ...t, bloques: bloquesPorTest.get(t.id) ?? [] }))
}

/**
 * Perfil del niño si el usuario actual lo puede leer (profesional con
 * vínculo activo). Con la sesión del niño también devuelve el suyo, pero
 * las consultas de evaluaciones que siguen no le traen nada (0007).
 */
async function perfilVisible(ninoId: string): Promise<Profile | null> {
  if (!UUID_RE.test(ninoId)) return null
  const { data, error } = await createClient().from("profiles").select("*").eq("id", ninoId).maybeSingle<Profile>()
  lanzar(error)
  // El propio perfil del profesional también es visible: se exige rol niño.
  return data?.rol === "nino" ? data : null
}

export async function cargarDetalleNino(ninoId: string): Promise<ResultadoCarga<DetalleNino>> {
  const supabase = createClient()
  const { data: { user } } = await supabase.auth.getUser()
  if (!user) return { estado: "sin-acceso" }

  const perfil = await perfilVisible(ninoId)
  if (!perfil) return { estado: "sin-acceso" }

  const [ninoRes, vinculoRes, tests, partidasRes] = await Promise.all([
    supabase.from("ninos").select("*").eq("profile_id", ninoId).maybeSingle<Nino>(),
    supabase
      .from("profesional_nino")
      .select("id, fecha_afiliacion, comparte_historial")
      .eq("profesional_id", user.id)
      .eq("nino_id", ninoId)
      .eq("estado", "activa")
      .maybeSingle<{ id: string; fecha_afiliacion: string | null; comparte_historial: boolean }>(),
    cargarTestsConBloques(supabase, ninoId),
    supabase
      .from("entrenamiento_partida")
      .select("id, juego, grado, origen, mision, correctas, total, porcentaje, created_at", { count: "exact" })
      .eq("nino_id", ninoId)
      .order("created_at", { ascending: false })
      .limit(PARTIDAS_EN_HISTORIAL),
  ])
  lanzar(ninoRes.error)
  lanzar(vinculoRes.error)
  lanzar(partidasRes.error)
  if (!ninoRes.data || !vinculoRes.data) return { estado: "sin-acceso" }

  return {
    estado: "listo",
    datos: {
      perfil,
      nino: ninoRes.data,
      vinculo: vinculoRes.data,
      tests,
      partidas: (partidasRes.data ?? []) as PartidaHistorial[],
      totalPartidas: partidasRes.count ?? (partidasRes.data ?? []).length,
    },
  }
}

export interface NinoParaEntrenar {
  perfil: Pick<Profile, "id" | "nombre" | "apellido">
  nino: Nino
}

/**
 * El niño para el modo en consulta: solo si el profesional actual tiene un
 * vínculo ACTIVO con él. Si no, "sin-acceso" (sin decir si existe).
 */
export async function cargarNinoParaEntrenar(ninoId: string): Promise<ResultadoCarga<NinoParaEntrenar>> {
  const supabase = createClient()
  const { data: { user } } = await supabase.auth.getUser()
  if (!user) return { estado: "sin-acceso" }

  const perfil = await perfilVisible(ninoId)
  if (!perfil) return { estado: "sin-acceso" }

  const [ninoRes, vinculoRes] = await Promise.all([
    supabase.from("ninos").select("*").eq("profile_id", ninoId).maybeSingle<Nino>(),
    supabase
      .from("profesional_nino")
      .select("id")
      .eq("profesional_id", user.id)
      .eq("nino_id", ninoId)
      .eq("estado", "activa")
      .maybeSingle<{ id: string }>(),
  ])
  lanzar(ninoRes.error)
  lanzar(vinculoRes.error)
  if (!ninoRes.data || !vinculoRes.data) return { estado: "sin-acceso" }

  return {
    estado: "listo",
    datos: { perfil: { id: perfil.id, nombre: perfil.nombre, apellido: perfil.apellido }, nino: ninoRes.data },
  }
}

/** La recomendación de un niño, o "error" si no se pudieron leer sus evaluaciones. */
export type RecomendacionNino = DisponibilidadRecomendacion<TestConBloques> | { estado: "error" }

/**
 * Evaluaciones visibles del niño (misma RLS que el detalle: las del
 * profesional, o las de todos si el tutor compartió el historial) y la
 * recomendación de la última (S11b; S15a la usa al armar tareas). Si
 * falla, devuelve "error" y quien la usa sigue sin recomendación.
 */
export async function cargarRecomendacion(ninoId: string, etapa: Nino["etapa_escolar"]): Promise<RecomendacionNino> {
  try {
    const tests = await cargarTestsConBloques(createClient(), ninoId)
    return recomendacionParaNino(tests, etapa)
  } catch (e) {
    console.error("recomendación:", e)
    return { estado: "error" }
  }
}

export interface TestDeNino {
  perfil: Pick<Profile, "id" | "nombre" | "apellido">
  test: TestConBloques
  /**
   * Etapa escolar ACTUAL del niño. El grado de las franjas sale de la etapa
   * guardada con la evaluación (`test.etapa_escolar`, 0011); esta solo se usa
   * si la evaluación es anterior a la 0011 (gradoDeEvaluacion).
   */
  etapa_escolar: Nino["etapa_escolar"] | null
}

/**
 * Una evaluación del historial, solo si pertenece a ese niño y el usuario
 * actual la puede ver: el profesional con vínculo activo, según el
 * historial compartido (0005). El niño no ve sus evaluaciones (0007).
 */
export async function cargarTestDeNino(ninoId: string, testId: string): Promise<ResultadoCarga<TestDeNino>> {
  if (!UUID_RE.test(testId)) return { estado: "sin-acceso" }
  const perfil = await perfilVisible(ninoId)
  if (!perfil) return { estado: "sin-acceso" }

  const supabase = createClient()
  const { data: test, error } = await supabase
    .from("test")
    .select("*")
    .eq("id", testId)
    .eq("nino_id", ninoId)
    .maybeSingle<Test>()
  lanzar(error)
  if (!test) return { estado: "sin-acceso" }

  // select("*") trae test.etapa_escolar (0011). La etapa actual sale de `ninos`
  // con la RLS de siempre (profesional con vínculo activo), para las anteriores a la 0011.
  const [bloquesRes, ninoRes] = await Promise.all([
    supabase.from("test_bloque_resultado").select("*").eq("test_id", testId).order("orden", { ascending: true }),
    supabase.from("ninos").select("etapa_escolar").eq("profile_id", ninoId).maybeSingle<Pick<Nino, "etapa_escolar">>(),
  ])
  lanzar(bloquesRes.error)
  lanzar(ninoRes.error)
  const bloques = bloquesRes.data

  return {
    estado: "listo",
    datos: {
      perfil: { id: perfil.id, nombre: perfil.nombre, apellido: perfil.apellido },
      test: { ...test, bloques: (bloques ?? []) as TestBloqueResultado[] },
      etapa_escolar: ninoRes.data?.etapa_escolar ?? null,
    },
  }
}
