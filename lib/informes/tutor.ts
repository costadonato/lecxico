/**
 * Informe a pedido del tutor (S17b): token del enlace, hash, enmascarado
 * del correo, configuración del envío y mensajes para el usuario. Lógica
 * pura (con node:crypto): se prueba en tutor.test.ts. La usan las acciones
 * de lib/informes/acciones-tutor.ts, solo en el servidor.
 *
 * - El token viaja solo en el correo (`${URL_APP}/informe/${token}`).
 *   En la base se guarda solo su SHA-256 en hex (informe_tutor.token_hash).
 * - El límite de 3 pedidos por día y la validación del enlace (cuenta y
 *   vencimiento) viven en la base (supabase/migrations/0010): acá solo se
 *   traducen sus errores.
 */
import { createHash, randomBytes } from "node:crypto"
import { diaArgentina, formatearDia } from "@/lib/informes/periodo"
import { MENSAJE_ERROR_ACCION, type ErrorFuncion } from "@/lib/tutor/errores"

/** Días que dura el enlace. Lo fija la base (vence_at por defecto); acá solo se nombra en los textos. */
export const DIAS_VENCIMIENTO = 7

/** 32 bytes al azar en base64url: 43 caracteres sin relleno. */
const TOKEN_RE = /^[A-Za-z0-9_-]{43}$/

export function generarToken(): string {
  return randomBytes(32).toString("base64url")
}

/** SHA-256 del token en hexadecimal (64 caracteres), lo único que se guarda. */
export function hashToken(token: string): string {
  return createHash("sha256").update(token, "utf8").digest("hex")
}

/** true si `valor` tiene la forma de un token generado por generarToken. */
export function esToken(valor: unknown): valor is string {
  return typeof valor === "string" && TOKEN_RE.test(valor)
}

/** El enlace del correo: la base de URL_APP (sin barra final) y el token. */
export function enlaceInforme(urlApp: string, token: string): string {
  return `${urlApp.trim().replace(/\/+$/, "")}/informe/${token}`
}

/** "dd/mm/aaaa" del vencimiento, en hora de Argentina; "—" si no es una fecha. */
export function fechaVencimiento(venceAt: string | Date): string {
  const dia = diaArgentina(venceAt)
  return dia ? formatearDia(dia) : "—"
}

/** "donato@gmail.com" → "d•••@gmail.com". Sin arroba, solo "•••". */
export function enmascararCorreo(correo: string): string {
  const arroba = correo.lastIndexOf("@")
  if (arroba < 1) return "•••"
  return `${correo[0]}•••${correo.slice(arroba)}`
}

/* ------------------------------------------------------------------ */
/*  Configuración del envío                                             */
/* ------------------------------------------------------------------ */

export const VARIABLES_CORREO = ["GMAIL_USER", "GMAIL_APP_PASSWORD", "URL_APP"] as const

export interface ConfiguracionCorreo {
  usuario: string
  contrasena: string
  urlApp: string
}

/**
 * La configuración del envío, o la lista de variables que faltan (solo sus
 * nombres: nunca los valores). Variables solo del servidor, sin NEXT_PUBLIC_.
 */
export function configuracionCorreo(
  env: Readonly<Record<string, string | undefined>>,
): { ok: true; config: ConfiguracionCorreo } | { ok: false; faltan: string[] } {
  const faltan = VARIABLES_CORREO.filter((v) => !env[v]?.trim())
  if (faltan.length > 0) return { ok: false, faltan }
  return {
    ok: true,
    config: {
      usuario: env.GMAIL_USER!.trim(),
      // Google muestra la contraseña de aplicación en grupos de 4 con espacios.
      contrasena: env.GMAIL_APP_PASSWORD!.replace(/\s+/g, ""),
      urlApp: env.URL_APP!.trim(),
    },
  }
}

/* ------------------------------------------------------------------ */
/*  Mensajes                                                            */
/* ------------------------------------------------------------------ */

export const MENSAJE_LIMITE_PEDIDOS = "Ya pediste 3 informes hoy. Probá mañana."
export const MENSAJE_CORREO_SIN_VERIFICAR =
  "El correo de la cuenta todavía no está confirmado. Confirmalo con el mensaje que te enviamos al crear la cuenta y después pedí el informe."
export const MENSAJE_ENVIO_NO_CONFIGURADO = "Por ahora no se pueden enviar informes. Probá más tarde."
export const MENSAJE_ENVIO_FALLIDO = "No pudimos enviar el correo. Probá de nuevo en unos minutos."
export const MENSAJE_ENLACE_INVALIDO = "Este enlace ya no es válido. Pedí un informe nuevo desde el perfil."

/** El texto del raise exception de informe_tutor_registrar cuando se pasa el límite. */
const ERROR_LIMITE = "Límite de pedidos del día alcanzado."

/**
 * Mensaje para un error de informe_tutor_registrar. Solo el límite diario
 * tiene su texto; "El niño no existe.", los check/unique y cualquier otro
 * error se muestran con el genérico.
 */
export function mensajeErrorRegistrar(error: ErrorFuncion | null | undefined): string {
  if (error?.code === "P0001" && error.message?.trim() === ERROR_LIMITE) return MENSAJE_LIMITE_PEDIDOS
  return MENSAJE_ERROR_ACCION
}

/**
 * Mensaje para cualquier error al abrir el enlace: la base responde lo mismo
 * para un enlace inexistente, vencido o de otra cuenta, a propósito.
 */
export function mensajeErrorAbrir(): string {
  return MENSAJE_ENLACE_INVALIDO
}

/** Texto corto y sin datos sensibles del error de envío, para informe_tutor.error_envio. */
export function textoErrorEnvio(error: unknown): string {
  const e = error as { code?: unknown; responseCode?: unknown; message?: unknown } | null
  const partes = [e?.code, e?.responseCode].filter((p) => typeof p === "string" || typeof p === "number")
  const mensaje = typeof e?.message === "string" ? e.message : String(error)
  return [...partes, mensaje].join(" · ").slice(0, 300)
}

/** "Te enviamos el informe a d•••@gmail.com. El enlace vence el dd/mm/aaaa." */
export function avisoEnviado(correo: string, venceAt: string): string {
  return `Te enviamos el informe a ${enmascararCorreo(correo)}. El enlace vence el ${fechaVencimiento(venceAt)}.`
}
