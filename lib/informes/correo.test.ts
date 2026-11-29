import { describe, expect, it } from "vitest"
import { armarCorreoInforme } from "./correo"

const ENLACE = "https://lecxico-three.vercel.app/informe/AbCdEfGhIjKlMnOpQrStUvWxYz0123456789_-abcde"
const correo = armarCorreoInforme({ nombre: "Martina", enlace: ENLACE, venceAt: "2026-12-06T15:00:00Z" })

describe("armarCorreoInforme", () => {
  it("asunto con el nombre del niño", () => {
    expect(correo.asunto).toBe("Informe de Martina en Lecxico")
  })

  it("texto plano con saludo, enlace, vencimiento, inicio de sesión y avisos", () => {
    expect(correo.texto).toContain("¡Hola!")
    expect(correo.texto).toContain(`Ver el informe: ${ENLACE}`)
    expect(correo.texto).toContain("El enlace vence el 06/12/2026 (dura 7 días).")
    expect(correo.texto).toContain("Para abrirlo vas a tener que iniciar sesión con la cuenta de Martina.")
    expect(correo.texto).toContain("Si no pediste este informe, cambiá la contraseña de la cuenta.")
    expect(correo.texto).toContain("No respondas este correo")
  })

  it("HTML con el botón 'Ver el informe', el enlace y los mismos textos", () => {
    expect(correo.html).toContain(`<a href="${ENLACE}"`)
    expect(correo.html).toContain(">Ver el informe</a>")
    expect(correo.html).toContain("06/12/2026")
    expect(correo.html).toContain("iniciar sesión con la cuenta de Martina")
    expect(correo.html).toContain("No respondas este correo")
    expect(correo.html).toContain('lang="es"')
    expect(correo.html).not.toMatch(/<style|<script/i)
  })

  it("nada de resultados: ni franjas, ni aciertos, ni la palabra 'test'", () => {
    for (const t of [correo.asunto, correo.texto, correo.html]) {
      expect(t).not.toMatch(/franja|recomendaci|respondió|aciertos|porcentaje|%|\btest\b|diagn/i)
    }
  })

  it("escapa el nombre en el HTML", () => {
    const raro = armarCorreoInforme({ nombre: `<b>"Ana" & 'Lu'</b>`, enlace: ENLACE, venceAt: "2026-12-06T15:00:00Z" })
    expect(raro.html).toContain("&lt;b&gt;&quot;Ana&quot; &amp; &#39;Lu&#39;&lt;/b&gt;")
    expect(raro.html).not.toContain("<b>")
  })

  it("sin nombre, 'el niño'", () => {
    expect(armarCorreoInforme({ nombre: "  ", enlace: ENLACE, venceAt: "2026-12-06T15:00:00Z" }).asunto).toBe(
      "Informe de el niño en Lecxico",
    )
  })
})
