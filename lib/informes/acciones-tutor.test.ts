import { afterEach, beforeEach, describe, expect, it, vi } from "vitest"
import { fotoEjemplo } from "@/lib/informes/ejemplo"
import {
  MENSAJE_CORREO_SIN_VERIFICAR,
  MENSAJE_ENLACE_INVALIDO,
  MENSAJE_ENVIO_FALLIDO,
  MENSAJE_ENVIO_NO_CONFIGURADO,
  MENSAJE_LIMITE_PEDIDOS,
  generarToken,
  hashToken,
} from "@/lib/informes/tutor"
import { MENSAJE_CONTRASENA_INCORRECTA, MENSAJE_ERROR_ACCION } from "@/lib/tutor/errores"
import { abrirInformeTutor, pedirInformeTutor, ultimoInformeTutor } from "./acciones-tutor"

/*
 * Las acciones del informe del tutor con los clientes de Supabase y
 * nodemailer simulados: contraseña incorrecta, sin sesión, otra cuenta,
 * correo sin verificar, límite diario, falla del envío y apertura del enlace.
 */

const NINO = "00000000-0000-4000-8000-0000000000n1"
const OTRO = "00000000-0000-4000-8000-0000000000n2"
const CORREO = "tutor@prueba.test"
const VENCE = "2026-12-06T15:00:00Z"

/** Una consulta de supabase-js: cada método devuelve la misma cadena y al final se espera el resultado. */
function cadena(resultado: unknown) {
  const c: Record<string, unknown> = {}
  for (const m of ["select", "eq", "order", "limit", "update", "maybeSingle", "in", "range", "single"]) c[m] = vi.fn(() => c)
  c.then = (ok: (v: unknown) => unknown, mal: (e: unknown) => unknown) => Promise.resolve(resultado).then(ok, mal)
  return c as Record<string, ReturnType<typeof vi.fn>> & PromiseLike<unknown>
}

const m = vi.hoisted(() => ({
  getUser: vi.fn(),
  perfil: vi.fn(),
  signInWithPassword: vi.fn(),
  signOut: vi.fn(),
  getUserById: vi.fn(),
  rpc: vi.fn(),
  from: vi.fn(),
  cargarFotoTutor: vi.fn(),
  sendMail: vi.fn(),
  createTransport: vi.fn(),
}))

vi.mock("server-only", () => ({}))
vi.mock("@/lib/supabase/server", () => ({
  createClient: async () => ({ auth: { getUser: m.getUser }, from: () => m.perfil() }),
}))
vi.mock("@supabase/supabase-js", () => ({
  createClient: () => ({ auth: { signInWithPassword: m.signInWithPassword, signOut: m.signOut } }),
}))
vi.mock("@/lib/supabase/admin", () => ({
  createAdminClient: () => ({ auth: { admin: { getUserById: m.getUserById } }, rpc: m.rpc, from: m.from }),
}))
vi.mock("@/lib/informes/foto-servidor", () => ({ cargarFotoTutor: m.cargarFotoTutor }))
vi.mock("nodemailer", () => ({ default: { createTransport: m.createTransport } }))


let errores: ReturnType<typeof vi.spyOn>
let actualizaciones: ReturnType<typeof cadena>[]

function sesion(id: string | null, rol = "nino") {
  m.getUser.mockResolvedValue({ data: { user: id ? { id, email: CORREO } : null } })
  m.perfil.mockReturnValue(cadena({ data: { rol }, error: null }))
}

beforeEach(() => {
  vi.stubEnv("GMAIL_USER", "proyecto@gmail.com")
  vi.stubEnv("GMAIL_APP_PASSWORD", "abcd efgh ijkl mnop")
  vi.stubEnv("URL_APP", "https://lecxico-three.vercel.app/")
  errores = vi.spyOn(console, "error").mockImplementation(() => {})
  actualizaciones = []

  sesion(NINO)
  m.signInWithPassword.mockResolvedValue({ data: { user: { id: NINO } }, error: null })
  m.signOut.mockResolvedValue({ error: null })
  m.getUserById.mockResolvedValue({ data: { user: { id: NINO, email: CORREO, email_confirmed_at: "2026-01-01T00:00:00Z" } }, error: null })
  m.cargarFotoTutor.mockResolvedValue(fotoEjemplo())
  m.rpc.mockResolvedValue({ data: { informe: "inf-1", vence_at: VENCE }, error: null })
  m.from.mockImplementation(() => {
    const c = cadena({ data: null, error: null })
    actualizaciones.push(c)
    return c
  })
  m.sendMail.mockResolvedValue({ messageId: "x" })
  m.createTransport.mockReturnValue({ sendMail: m.sendMail })
})

afterEach(() => {
  vi.unstubAllEnvs()
  vi.clearAllMocks()
  errores.mockRestore()
})

/** Todo lo que se logueó, en un texto. */
const logueado = () => errores.mock.calls.flat().map(String).join("\n")

describe("pedirInformeTutor: validación", () => {
  it("contraseña incorrecta: error y no registra ni envía nada", async () => {
    m.signInWithPassword.mockResolvedValue({ data: { user: null }, error: { status: 400, code: "invalid_credentials" } })
    expect(await pedirInformeTutor({ password: "mala" })).toEqual({ ok: false, error: MENSAJE_CONTRASENA_INCORRECTA })
    expect(m.rpc).not.toHaveBeenCalled()
    expect(m.sendMail).not.toHaveBeenCalled()
  })

  it("sin contraseña: error sin probarla", async () => {
    expect(await pedirInformeTutor({ password: "" })).toEqual({ ok: false, error: MENSAJE_CONTRASENA_INCORRECTA })
    expect(await pedirInformeTutor(undefined as unknown as { password: string })).toEqual({
      ok: false,
      error: MENSAJE_CONTRASENA_INCORRECTA,
    })
    expect(m.signInWithPassword).not.toHaveBeenCalled()
  })

  it("sin sesión: error genérico", async () => {
    sesion(null)
    expect(await pedirInformeTutor({ password: "buena" })).toEqual({ ok: false, error: MENSAJE_ERROR_ACCION })
    expect(m.rpc).not.toHaveBeenCalled()
  })

  it("con la sesión de un profesional: error genérico", async () => {
    sesion(OTRO, "profesional")
    expect(await pedirInformeTutor({ password: "buena" })).toEqual({ ok: false, error: MENSAJE_ERROR_ACCION })
    expect(m.rpc).not.toHaveBeenCalled()
  })

  it("con la contraseña de otra cuenta: error genérico", async () => {
    m.signInWithPassword.mockResolvedValue({ data: { user: { id: OTRO } }, error: null })
    expect(await pedirInformeTutor({ password: "de-otro" })).toEqual({ ok: false, error: MENSAJE_ERROR_ACCION })
    expect(m.rpc).not.toHaveBeenCalled()
  })

  it("correo sin verificar: no sigue", async () => {
    m.getUserById.mockResolvedValue({ data: { user: { id: NINO, email: CORREO, email_confirmed_at: null } }, error: null })
    expect(await pedirInformeTutor({ password: "buena" })).toEqual({ ok: false, error: MENSAJE_CORREO_SIN_VERIFICAR })
    m.getUserById.mockResolvedValue({ data: { user: { id: NINO, email: null, email_confirmed_at: "2026-01-01" } }, error: null })
    expect(await pedirInformeTutor({ password: "buena" })).toEqual({ ok: false, error: MENSAJE_CORREO_SIN_VERIFICAR })
    expect(m.cargarFotoTutor).not.toHaveBeenCalled()
    expect(m.rpc).not.toHaveBeenCalled()
  })

  it("si no se puede leer la cuenta: error genérico", async () => {
    m.getUserById.mockResolvedValue({ data: { user: null }, error: { status: 500, code: "unexpected_failure" } })
    expect(await pedirInformeTutor({ password: "buena" })).toEqual({ ok: false, error: MENSAJE_ERROR_ACCION })
    m.getUserById.mockResolvedValue({ data: null, error: null })
    expect(await pedirInformeTutor({ password: "buena" })).toEqual({ ok: false, error: MENSAJE_ERROR_ACCION })
  })

  it("sin las variables del correo: error claro, logueado sin valores, y no registra", async () => {
    vi.stubEnv("GMAIL_APP_PASSWORD", "")
    expect(await pedirInformeTutor({ password: "buena" })).toEqual({ ok: false, error: MENSAJE_ENVIO_NO_CONFIGURADO })
    expect(logueado()).toContain("GMAIL_APP_PASSWORD")
    expect(logueado()).not.toContain("proyecto@gmail.com")
    expect(m.rpc).not.toHaveBeenCalled()
  })

  it("si falla la carga de la foto: error genérico", async () => {
    m.cargarFotoTutor.mockRejectedValue(new Error("No se pudo leer las partidas (XX000)"))
    expect(await pedirInformeTutor({ password: "buena" })).toEqual({ ok: false, error: MENSAJE_ERROR_ACCION })
    expect(m.rpc).not.toHaveBeenCalled()
  })
})

describe("pedirInformeTutor: registro y envío", () => {
  it("registra con el id de la sesión y solo el hash, y manda el enlace con el token", async () => {
    const r = await pedirInformeTutor({ password: "buena" })
    expect(r).toEqual({
      ok: true,
      aviso: "Te enviamos el informe a t•••@prueba.test. El enlace vence el 06/12/2026.",
      pedidoAt: expect.any(String),
    })

    expect(m.cargarFotoTutor).toHaveBeenCalledWith(expect.anything(), NINO)
    expect(m.rpc).toHaveBeenCalledTimes(1)
    const [funcion, args] = m.rpc.mock.calls[0]
    expect(funcion).toBe("informe_tutor_registrar")
    expect(args).toMatchObject({ p_nino: NINO, p_correo: CORREO, p_datos: fotoEjemplo() })
    expect(args.p_token_hash).toMatch(/^[0-9a-f]{64}$/)

    const correo = m.sendMail.mock.calls[0][0]
    expect(correo.to).toBe(CORREO)
    expect(correo.subject).toBe("Informe de Martina en Lecxico")
    const token = /\/informe\/([A-Za-z0-9_-]{43})/.exec(correo.text)?.[1]
    expect(token).toBeDefined()
    expect(correo.text).toContain(`https://lecxico-three.vercel.app/informe/${token}`)
    expect(hashToken(token!)).toBe(args.p_token_hash)
    // Ni el token en la base ni en los logs; ningún resultado en el correo.
    expect(JSON.stringify(args)).not.toContain(token)
    expect(logueado()).not.toContain(token)
    expect(correo.text).not.toMatch(/Respondió|franja|Grado/)

    expect(m.createTransport).toHaveBeenCalledWith(
      expect.objectContaining({ host: "smtp.gmail.com", auth: { user: "proyecto@gmail.com", pass: "abcdefghijklmnop" } }),
    )
    const marca = actualizaciones.at(-1)!
    expect(marca.update).toHaveBeenCalledWith({ enviado_at: expect.any(String), error_envio: null })
    expect(marca.eq).toHaveBeenCalledWith("id", "inf-1")
  })

  it("si no se puede marcar enviado_at, igual avisa que se envió", async () => {
    m.from.mockImplementation(() => cadena({ data: null, error: { code: "XX000" } }))
    expect((await pedirInformeTutor({ password: "buena" })).ok).toBe(true)
    expect(logueado()).toContain("enviado_at")
  })

  it("límite de 3 por día: su mensaje y no envía", async () => {
    m.rpc.mockResolvedValue({ data: null, error: { code: "P0001", message: "Límite de pedidos del día alcanzado." } })
    expect(await pedirInformeTutor({ password: "buena" })).toEqual({ ok: false, error: MENSAJE_LIMITE_PEDIDOS })
    expect(m.sendMail).not.toHaveBeenCalled()
    expect(errores).not.toHaveBeenCalled()
  })

  it("otros errores del registro: genérico, logueado con el código", async () => {
    m.rpc.mockResolvedValue({ data: null, error: { code: "23505", message: "duplicate key" } })
    expect(await pedirInformeTutor({ password: "buena" })).toEqual({ ok: false, error: MENSAJE_ERROR_ACCION })
    expect(logueado()).toContain("23505")
  })

  it("si el correo falla: guarda error_envio y pide probar de nuevo", async () => {
    m.sendMail.mockRejectedValue(Object.assign(new Error("Invalid login"), { code: "EAUTH" }))
    expect(await pedirInformeTutor({ password: "buena" })).toEqual({ ok: false, error: MENSAJE_ENVIO_FALLIDO })
    const guardado = actualizaciones.at(-1)!
    expect(guardado.update).toHaveBeenCalledWith({ error_envio: "EAUTH · Invalid login" })
    expect(guardado.eq).toHaveBeenCalledWith("id", "inf-1")
  })

  it("si el correo falla y tampoco se puede guardar el error: igual el mismo mensaje", async () => {
    m.sendMail.mockRejectedValue(new Error("timeout"))
    m.from.mockImplementation(() => cadena({ data: null, error: { code: "XX000" } }))
    expect(await pedirInformeTutor({ password: "buena" })).toEqual({ ok: false, error: MENSAJE_ENVIO_FALLIDO })
    expect(logueado()).toContain("error_envio")
  })
})

describe("abrirInformeTutor", () => {
  const TOKEN = generarToken()
  const respuesta = { informe: "inf-1", pedido_at: "2026-11-29T15:00:00Z", vence_at: VENCE, datos: fotoEjemplo() }

  it("con la cuenta del niño devuelve la foto, buscando por el hash y el usuario de la sesión", async () => {
    m.rpc.mockResolvedValue({ data: respuesta, error: null })
    expect(await abrirInformeTutor(TOKEN)).toEqual({ ok: true, foto: respuesta.datos, pedidoAt: respuesta.pedido_at })
    expect(m.rpc).toHaveBeenCalledWith("informe_tutor_abrir", { p_token_hash: hashToken(TOKEN), p_usuario: NINO })
  })

  it("con otra cuenta o vencido (la base responde 'Enlace no válido.'): el mensaje genérico", async () => {
    sesion(OTRO)
    m.rpc.mockResolvedValue({ data: null, error: { code: "P0001", message: "Enlace no válido." } })
    expect(await abrirInformeTutor(TOKEN)).toEqual({ ok: false, error: MENSAJE_ENLACE_INVALIDO })
    expect(m.rpc.mock.calls[0][1].p_usuario).toBe(OTRO)
    expect(errores).not.toHaveBeenCalled()
  })

  it("sin sesión: el mensaje genérico, sin consultar", async () => {
    sesion(null)
    expect(await abrirInformeTutor(TOKEN)).toEqual({ ok: false, error: MENSAJE_ENLACE_INVALIDO })
    expect(m.rpc).not.toHaveBeenCalled()
  })

  it("un token con otra forma: el mensaje genérico, sin consultar", async () => {
    for (const t of ["", "corto", `${TOKEN}x`, null, 42]) {
      expect(await abrirInformeTutor(t)).toEqual({ ok: false, error: MENSAJE_ENLACE_INVALIDO })
    }
    expect(m.rpc).not.toHaveBeenCalled()
  })

  it("otro error de la base, una foto rara o una excepción: el mismo mensaje, logueado sin el token", async () => {
    m.rpc.mockResolvedValueOnce({ data: null, error: { code: "42501", message: "permission denied" } })
    expect(await abrirInformeTutor(TOKEN)).toEqual({ ok: false, error: MENSAJE_ENLACE_INVALIDO })
    m.rpc.mockResolvedValueOnce({ data: { ...respuesta, datos: { version: 99 } }, error: null })
    expect(await abrirInformeTutor(TOKEN)).toEqual({ ok: false, error: MENSAJE_ENLACE_INVALIDO })
    m.rpc.mockResolvedValueOnce({ data: { ...respuesta, pedido_at: null }, error: null })
    expect(await abrirInformeTutor(TOKEN)).toEqual({ ok: false, error: MENSAJE_ENLACE_INVALIDO })
    m.rpc.mockResolvedValueOnce({ data: null, error: null })
    expect(await abrirInformeTutor(TOKEN)).toEqual({ ok: false, error: MENSAJE_ENLACE_INVALIDO })
    m.rpc.mockRejectedValueOnce(new Error("fetch failed"))
    expect(await abrirInformeTutor(TOKEN)).toEqual({ ok: false, error: MENSAJE_ENLACE_INVALIDO })
    m.rpc.mockRejectedValueOnce("raro")
    expect(await abrirInformeTutor(TOKEN)).toEqual({ ok: false, error: MENSAJE_ENLACE_INVALIDO })
    expect(logueado()).toContain("42501")
    expect(logueado()).not.toContain(TOKEN)
  })
})

describe("ultimoInformeTutor", () => {
  it("la fecha del último pedido de la cuenta de la sesión", async () => {
    m.from.mockImplementation(() => cadena({ data: { pedido_at: "2026-11-29T15:00:00Z" }, error: null }))
    expect(await ultimoInformeTutor()).toBe("2026-11-29T15:00:00Z")
    m.from.mockImplementation(() => cadena({ data: null, error: null }))
    expect(await ultimoInformeTutor()).toBeNull()
  })

  it("sin sesión, con error o con una excepción: null", async () => {
    sesion(null)
    expect(await ultimoInformeTutor()).toBeNull()
    sesion(NINO)
    m.from.mockImplementation(() => cadena({ data: null, error: { code: "XX000" } }))
    expect(await ultimoInformeTutor()).toBeNull()
    m.from.mockImplementation(() => {
      throw new Error("sin clave")
    })
    expect(await ultimoInformeTutor()).toBeNull()
    m.from.mockImplementation(() => {
      throw "raro"
    })
    expect(await ultimoInformeTutor()).toBeNull()
  })
})
