import "server-only"
import type { SupabaseClient } from "@supabase/supabase-js"
import { armarFoto, autoresDeFilas, type FilasFoto, type FotoInformeTutor } from "@/lib/informes/foto"

/**
 * Lee con el cliente service_role (lib/supabase/admin.ts) todo lo que va en
 * la foto del informe del tutor y la arma con armarFoto (lib/informes/foto.ts).
 * Solo se llama desde pedirInformeTutor, después de verificar la contraseña
 * del tutor, con el id del niño que sale de la sesión.
 *
 * - Todas las evaluaciones y todas las partidas (la RLS no aplica: el tutor
 *   ve todo lo del niño, de cualquier profesional).
 * - Las tareas con select("*"): así trae las columnas de la 0009 (S15)
 *   cuando existan. No usa tareas_del_nino(), que devuelve solo las de hoy.
 * - Los nombres de los profesionales que registraron evaluaciones o tareas.
 * Lanza un Error si falla alguna consulta.
 */

const PAGINA = 1000
const MAX_PAGINAS = 100

function lanzar(error: { message?: string; code?: string } | null, que: string) {
  if (error) throw new Error(`No se pudo leer ${que} (${error.code ?? "sin código"})`)
}

async function leerPartidas(admin: SupabaseClient, ninoId: string): Promise<FilasFoto["partidas"]> {
  const todas: FilasFoto["partidas"][number][] = []
  for (let pagina = 0; pagina < MAX_PAGINAS; pagina++) {
    const { data, error } = await admin
      .from("entrenamiento_partida")
      .select("juego, nivel, grado, origen, created_at")
      .eq("nino_id", ninoId)
      .order("created_at", { ascending: true })
      .order("id", { ascending: true })
      .range(pagina * PAGINA, (pagina + 1) * PAGINA - 1)
    lanzar(error, "las partidas")
    const filas = (data ?? []) as FilasFoto["partidas"][number][]
    todas.push(...filas)
    if (filas.length < PAGINA) break
  }
  return todas
}

export async function cargarFotoTutor(admin: SupabaseClient, ninoId: string): Promise<FotoInformeTutor> {
  const [perfil, nino, tests, partidas, tareas] = await Promise.all([
    admin.from("profiles").select("nombre, apellido").eq("id", ninoId).single(),
    admin.from("ninos").select("fecha_nacimiento, etapa_escolar").eq("profile_id", ninoId).single(),
    admin
      .from("test")
      .select("fecha, created_at, nivel, profesional_id, test_bloque_resultado (bloque_codigo, orden, correctas, total, tiempo_ms, errores)")
      .eq("nino_id", ninoId),
    leerPartidas(admin, ninoId),
    admin.from("entrenamiento_tarea").select("*, entrenamiento_tarea_item (orden, juego, grado)").eq("nino_id", ninoId),
  ])
  lanzar(perfil.error, "el perfil")
  lanzar(nino.error, "los datos del niño")
  lanzar(tests.error, "las evaluaciones")
  lanzar(tareas.error, "las tareas")

  const filas: Omit<FilasFoto, "nombres"> = {
    perfil: perfil.data as FilasFoto["perfil"],
    nino: nino.data as FilasFoto["nino"],
    tests: (tests.data ?? []) as unknown as FilasFoto["tests"],
    partidas,
    tareas: (tareas.data ?? []) as FilasFoto["tareas"],
  }

  const autores = autoresDeFilas(filas)
  const nombres: Record<string, string> = {}
  if (autores.length > 0) {
    const { data, error } = await admin.from("profiles").select("id, nombre, apellido").in("id", autores)
    lanzar(error, "los nombres de los profesionales")
    for (const p of (data ?? []) as { id: string; nombre: string; apellido: string }[]) {
      nombres[p.id] = `${p.nombre} ${p.apellido}`.trim()
    }
  }

  return armarFoto({ ...filas, nombres })
}
