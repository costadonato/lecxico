/**
 * Filas de las tablas de Supabase (ver supabase/migrations/).
 * Fechas: strings ISO tal como las devuelve PostgREST.
 */
import type { BloqueCodigo, EtapaEscolar, Nivel } from "@/lib/test/bloques"

export type { BloqueCodigo, EtapaEscolar, Nivel }

export type Rol = "profesional" | "nino"

export type EstadoVinculo = "pendiente" | "activa" | "inactiva"

export type ConclusionTest = "indicadores_detectados" | "sin_indicadores"

export interface Profile {
  id: string
  rol: Rol
  nombre: string
  apellido: string
  /** Null solo mientras un alta por Google no lo completó. */
  nombre_usuario: string | null
  acepta_tyc: boolean
  fecha_aceptacion_tyc: string | null
  /** Solo profesionales: compromiso de uso responsable de los datos (0005). No se revierte. */
  acepta_compromiso: boolean
  /** La fija la base al aceptar. */
  fecha_aceptacion_compromiso: string | null
  created_at: string
}

export interface Nino {
  profile_id: string
  /** date: "YYYY-MM-DD" */
  fecha_nacimiento: string
  etapa_escolar: EtapaEscolar
  tutor_email: string
  tutor_telefono: string | null
  ultima_conexion: string | null
  ultimo_entrenamiento: string | null
  ultima_prueba: string | null
  /** Switch "A a" del entrenamiento (0008). */
  letra_entrenamiento: "mayuscula" | "minuscula"
}

export interface ProfesionalNino {
  id: string
  profesional_id: string
  nino_id: string
  estado: EstadoVinculo
  fecha_invitacion: string
  fecha_afiliacion: string | null
  fecha_baja: string | null
  /**
   * Elección del tutor al aceptar (0005): true = el profesional ve también
   * lo que registraron los demás profesionales. Null mientras está pendiente;
   * obligatorio en 'activa'; se conserva en 'inactiva'.
   */
  comparte_historial: boolean | null
}

export interface Test {
  id: string
  nino_id: string
  /** Null si el profesional borró su cuenta. */
  profesional_id: string | null
  nivel: Nivel
  fecha: string
  puntaje_total: number
  porcentaje_total: number
  conclusion: ConclusionTest | null
  created_at: string
  /**
   * Etapa del niño al tomar la evaluación (0011, PB-58): la fija la base al
   * guardarla y no cambia. Da el grado de las franjas (gradoDeEvaluacion).
   * null en las evaluaciones anteriores a la 0011.
   */
  etapa_escolar: EtapaEscolar | null
}

/** Un ejercicio (cuadrícula) de denominación rápida, dentro de test_bloque_resultado.detalle (0006). */
export interface DetalleEjercicioDenominacion {
  /** id del ejercicio en lib/test/denominacion-config.ts. */
  ejercicio: string
  tiempo_ms: number
  errores: number
  correctas: number
  total: number
}

export interface TestBloqueResultado {
  id: string
  test_id: string
  bloque_codigo: BloqueCodigo
  orden: number
  correctas: number
  total: number
  /** Solo denominacion_rapida (0006); null en los demás bloques y en evaluaciones anteriores. */
  tiempo_ms: number | null
  errores: number | null
  detalle: DetalleEjercicioDenominacion[] | null
}

/**
 * Una partida del entrenamiento (entrenamiento_partida, 0008). La escribe
 * solo guardar_partida; la leen los profesionales con vínculo activo (la
 * práctica, todos; consulta y tareas, según el historial compartido).
 */
export interface EntrenamientoPartida {
  id: string
  nino_id: string
  /** Autor: quien jugó en consulta o quien asignó la tarea; null en la práctica. */
  profesional_id: string | null
  juego: string
  nivel: Nivel
  grado: 1 | 2 | 3
  origen: "consulta" | "tarea" | "practica"
  tarea_id: string | null
  mision: string | null
  correctas: number
  total: number
  /** Columna generada: round(100 * correctas / total). */
  porcentaje: number
  tiempo_ms: number | null
  errores: number | null
  detalle: { item: string; correcta: boolean; intentos: number }[] | null
  created_at: string
}

/**
 * Una tarea para el hogar (entrenamiento_tarea, 0008 + 0009). La escriben
 * solo crear_tarea y cancelar_tarea; guardar_partida la marca hecha. La ven
 * el niño (desde fecha_desde) y el profesional con vínculo activo (las
 * suyas, o todas si el tutor compartió el historial).
 */
export interface EntrenamientoTarea {
  id: string
  nino_id: string
  /** Quien la asignó; null si borró su cuenta. */
  profesional_id: string | null
  nombre: string | null
  es_mision: boolean
  estado: "pendiente" | "hecha"
  created_at: string
  completada_at: string | null
  /** Desde qué día el niño la ve y la puede hacer ("aaaa-mm-dd", 0009). */
  fecha_desde: string
  /** Último día para hacerla, inclusive ("aaaa-mm-dd", 0009). */
  fecha_limite: string
  /** Letra de todos los juegos de la tarea (0009). */
  letra: "mayuscula" | "minuscula"
  /** Si se puede seguir haciendo después de fecha_limite (0009). */
  acepta_tardias: boolean
}

/** Un juego de una tarea (entrenamiento_tarea_item, 0008). */
export interface EntrenamientoTareaItem {
  tarea_id: string
  orden: number
  juego: string
  grado: 1 | 2 | 3
}

/** Fila de la RPC vinculos_del_profesional (0003). */
export interface VinculoDelProfesional {
  vinculo_id: string
  estado: EstadoVinculo
  nino_id: string
  /** Siempre presente: es lo que el profesional escribió para invitar. */
  nombre_usuario: string
  /** nombre, apellido y etapa_escolar solo con estado 'activa'. */
  nombre: string | null
  apellido: string | null
  etapa_escolar: EtapaEscolar | null
  fecha_invitacion: string
  fecha_afiliacion: string | null
  fecha_baja: string | null
}

/** Datos públicos del profesional que el niño puede ver (vínculo pendiente o activo). */
export type ProfesionalVisible = Pick<Profile, "nombre" | "apellido" | "nombre_usuario">

/** Vínculo visto desde la cuenta del niño, con el perfil del profesional. */
export interface VinculoDelNino {
  id: string
  estado: EstadoVinculo
  fecha_invitacion: string
  fecha_afiliacion: string | null
  /** Null mientras la invitación está pendiente. */
  comparte_historial: boolean | null
  profesional: ProfesionalVisible | null
}

/** Fila de la RPC ninos_para_test (0004): niños con vínculo activo y su último test. */
export interface NinoParaTest {
  nino_id: string
  nombre: string
  apellido: string
  nombre_usuario: string
  etapa_escolar: EtapaEscolar
  nivel: Nivel
  /**
   * De la evaluación más reciente que el profesional puede ver (las suyas, o
   * las de cualquiera si el tutor compartió el historial); null si no hay.
   */
  fecha_ultimo_test: string | null
  porcentaje_ultimo_test: number | null
}
