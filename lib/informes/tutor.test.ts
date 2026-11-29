import { describe, expect, it } from "vitest"
import { MENSAJE_ERROR_ACCION } from "@/lib/tutor/errores"
import {
  MENSAJE_ENLACE_INVALIDO,
  MENSAJE_LIMITE_PEDIDOS,
  avisoEnviado,
  configuracionCorreo,
  enlaceInforme,
  enmascararCorreo,
  esToken,
  fechaVencimiento,
  generarToken,
  hashToken,
  mensajeErrorAbrir,
  mensajeErrorRegistrar,
  textoErrorEnvio,
} from "./tutor"

describe("token y hash", () => {
  it("el token son 32 bytes en base64url (43 caracteres) y cambia cada vez", () => {
    const a = generarToken()
    const b = generarToken()
    expect(a).toMatch(/^[A-Za-z0-9_-]{43}$/)
    expect(Buffer.from(a, "base64url")).toHaveLength(32)
    expect(a).not.toBe(b)
    expect(esToken(a)).toBe(true)
  })

  it("el hash es SHA-256 en hex, estable, y no contiene el token", () => {
    const token = generarToken()
    const hash = hashToken(token)
    expect(hash).toMatch(/^[0-9a-f]{64}$/)
    expect(hashToken(token)).toBe(hash)
    expect(hash).not.toContain(token)
    expect(hashToken(generarToken())).not.toBe(hash)
    // Valor conocido de SHA-256("abc").
    expect(hashToken("abc")).toBe("ba7816bf8f01cfea414140de5dae2223b00361a396177a9cb410ff61f20015ad")
  })

  it("esToken rechaza otras formas y otros tipos", () => {
    expect(esToken("corto")).toBe(false)
    expect(esToken(`${"a".repeat(42)}=`)).toBe(false)
    expect(esToken(`${"a".repeat(42)}/`)).toBe(false)
    expect(esToken("a".repeat(44))).toBe(false)
    expect(esToken(undefined)).toBe(false)
    expect(esToken(123)).toBe(false)
  })

  it("el enlace lleva solo el token, sin barra doble", () => {
    expect(enlaceInforme("https://lecxico-three.vercel.app", "TOKEN")).toBe("https://lecxico-three.vercel.app/informe/TOKEN")
    expect(enlaceInforme(" http://localhost:3000// ", "TOKEN")).toBe("http://localhost:3000/informe/TOKEN")
  })
})

describe("vencimiento", () => {
  it("dd/mm/aaaa en hora de Argentina", () => {
    expect(fechaVencimiento("2026-12-06T15:00:00Z")).toBe("06/12/2026")
    // 02:00 UTC del 7 es todavía el 6 en Argentina.
    expect(fechaVencimiento("2026-12-07T02:00:00Z")).toBe("06/12/2026")
    expect(fechaVencimiento(new Date("2026-12-06T12:00:00-03:00"))).toBe("06/12/2026")
  })

  it("una fecha inválida da un guion", () => {
    expect(fechaVencimiento("no es fecha")).toBe("—")
  })
})

describe("enmascararCorreo", () => {
  it("deja la primera letra y el dominio", () => {
    expect(enmascararCorreo("donato@gmail.com")).toBe("d•••@gmail.com")
    expect(enmascararCorreo("a@b.com")).toBe("a•••@b.com")
  })

  it("sin usuario o sin arroba no muestra nada", () => {
    expect(enmascararCorreo("@gmail.com")).toBe("•••")
    expect(enmascararCorreo("sin-arroba")).toBe("•••")
  })

  it("el aviso de envío lleva el correo enmascarado y el vencimiento", () => {
    expect(avisoEnviado("donato@gmail.com", "2026-12-06T15:00:00Z")).toBe(
      "Te enviamos el informe a d•••@gmail.com. El enlace vence el 06/12/2026.",
    )
  })
})

describe("configuracionCorreo", () => {
  const completo = { GMAIL_USER: " proyecto@gmail.com ", GMAIL_APP_PASSWORD: "abcd efgh ijkl mnop", URL_APP: "http://localhost:3000" }

  it("con las tres variables arma la configuración (sin los espacios de la contraseña de aplicación)", () => {
    expect(configuracionCorreo(completo)).toEqual({
      ok: true,
      config: { usuario: "proyecto@gmail.com", contrasena: "abcdefghijklmnop", urlApp: "http://localhost:3000" },
    })
  })

  it("si falta alguna devuelve solo los nombres, nunca los valores", () => {
    const r = configuracionCorreo({ ...completo, GMAIL_APP_PASSWORD: "  ", URL_APP: undefined })
    expect(r).toEqual({ ok: false, faltan: ["GMAIL_APP_PASSWORD", "URL_APP"] })
    expect(JSON.stringify(r)).not.toContain("proyecto@gmail.com")
    expect(configuracionCorreo({})).toEqual({ ok: false, faltan: ["GMAIL_USER", "GMAIL_APP_PASSWORD", "URL_APP"] })
  })
})

describe("traducción de errores", () => {
  it("el límite diario de informe_tutor_registrar tiene su mensaje", () => {
    expect(mensajeErrorRegistrar({ code: "P0001", message: "Límite de pedidos del día alcanzado." })).toBe(MENSAJE_LIMITE_PEDIDOS)
    expect(MENSAJE_LIMITE_PEDIDOS).toBe("Ya pediste 3 informes hoy. Probá mañana.")
  })

  it("el resto de los errores de registrar → genérico (no revela si el niño existe)", () => {
    expect(mensajeErrorRegistrar({ code: "P0001", message: "El niño no existe." })).toBe(MENSAJE_ERROR_ACCION)
    expect(mensajeErrorRegistrar({ code: "23505", message: "duplicate key value violates unique constraint" })).toBe(MENSAJE_ERROR_ACCION)
    expect(mensajeErrorRegistrar({ code: "23514", message: "violates check constraint" })).toBe(MENSAJE_ERROR_ACCION)
    expect(mensajeErrorRegistrar({ message: "Límite de pedidos del día alcanzado." })).toBe(MENSAJE_ERROR_ACCION)
    expect(mensajeErrorRegistrar(null)).toBe(MENSAJE_ERROR_ACCION)
  })

  it("abrir el enlace: siempre el mismo mensaje", () => {
    expect(mensajeErrorAbrir()).toBe(MENSAJE_ENLACE_INVALIDO)
    expect(MENSAJE_ENLACE_INVALIDO).toBe("Este enlace ya no es válido. Pedí un informe nuevo desde el perfil.")
  })

  it("el error de envío se guarda corto, con su código si lo tiene", () => {
    expect(textoErrorEnvio(Object.assign(new Error("Invalid login"), { code: "EAUTH", responseCode: 535 }))).toBe(
      "EAUTH · 535 · Invalid login",
    )
    expect(textoErrorEnvio("se cortó")).toBe("se cortó")
    expect(textoErrorEnvio(null)).toBe("null")
    expect(textoErrorEnvio(new Error("x".repeat(500)))).toHaveLength(300)
  })
})
