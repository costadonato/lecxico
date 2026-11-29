/**
 * El correo del informe a pedido del tutor (S17b). Función pura: se prueba
 * en correo.test.ts. Lo envía lib/informes/envio.ts.
 *
 * Solo lleva el nombre del niño y el enlace: NINGÚN resultado. El enlace
 * pide iniciar sesión con la cuenta del niño y vence a los 7 días.
 * HTML simple con estilos en línea (los clientes de correo ignoran las
 * hojas de estilo) y su versión de texto plano.
 */
import { DIAS_VENCIMIENTO, fechaVencimiento } from "@/lib/informes/tutor"

export interface CorreoInforme {
  asunto: string
  texto: string
  html: string
}

/** Escapa lo que va dentro del HTML (el nombre lo escribió el tutor). */
function escapar(texto: string): string {
  return texto
    .replace(/&/g, "&amp;")
    .replace(/</g, "&lt;")
    .replace(/>/g, "&gt;")
    .replace(/"/g, "&quot;")
    .replace(/'/g, "&#39;")
}

const ROJO = "#c8313a"
const TEXTO = "#2b2d42"
const ATENUADO = "#5c5f73"

export function armarCorreoInforme({
  nombre,
  enlace,
  venceAt,
}: {
  /** Nombre del niño (sin apellido). */
  nombre: string
  enlace: string
  venceAt: string
}): CorreoInforme {
  const nombreLimpio = nombre.trim() || "el niño"
  const vence = fechaVencimiento(venceAt)
  const asunto = `Informe de ${nombreLimpio} en Lecxico`

  const parrafos = [
    "¡Hola!",
    `Pediste el informe de ${nombreLimpio} en Lecxico. Tiene sus evaluaciones y su entrenamiento.`,
    `Para abrirlo vas a tener que iniciar sesión con la cuenta de ${nombreLimpio}.`,
    `El enlace vence el ${vence} (dura ${DIAS_VENCIMIENTO} días).`,
  ]
  const avisos = [
    "Si no pediste este informe, cambiá la contraseña de la cuenta.",
    "No respondas este correo: nadie lo lee.",
  ]

  const texto = [
    ...parrafos.slice(0, 2),
    "",
    `Ver el informe: ${enlace}`,
    "",
    ...parrafos.slice(2),
    "",
    ...avisos,
    "",
    "Lecxico",
  ].join("\n")

  const p = (t: string, color = TEXTO) =>
    `<p style="margin:0 0 16px;font-size:16px;line-height:1.6;color:${color};">${escapar(t)}</p>`
  const enlaceSeguro = escapar(enlace)

  const html = `<!doctype html>
<html lang="es">
<head><meta charset="utf-8"><meta name="viewport" content="width=device-width, initial-scale=1"><title>${escapar(asunto)}</title></head>
<body style="margin:0;padding:0;background:#fdf6f0;font-family:Lexend,Verdana,Arial,sans-serif;">
<div style="max-width:560px;margin:0 auto;padding:32px 24px;background:#ffffff;">
<p style="margin:0 0 24px;font-size:22px;font-weight:bold;color:${ROJO};">Lecxico</p>
${parrafos.slice(0, 2).map((t) => p(t)).join("\n")}
<p style="margin:24px 0;"><a href="${enlaceSeguro}" style="display:inline-block;padding:14px 28px;border-radius:999px;background:${ROJO};color:#ffffff;font-size:16px;font-weight:bold;text-decoration:none;">Ver el informe</a></p>
${parrafos.slice(2).map((t) => p(t)).join("\n")}
<p style="margin:0 0 24px;font-size:14px;line-height:1.6;color:${ATENUADO};">Si el botón no funciona, copiá este enlace en el navegador:<br><a href="${enlaceSeguro}" style="color:${ROJO};word-break:break-all;">${enlaceSeguro}</a></p>
${avisos.map((t) => p(t, ATENUADO)).join("\n")}
</div>
</body>
</html>`

  return { asunto, texto, html }
}
