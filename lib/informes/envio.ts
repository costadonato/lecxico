import "server-only"
import nodemailer from "nodemailer"
import type { CorreoInforme } from "@/lib/informes/correo"
import type { ConfiguracionCorreo } from "@/lib/informes/tutor"

/**
 * Envío del correo del informe del tutor (S17b) por el SMTP de Gmail, con
 * la cuenta del proyecto y una contraseña de aplicación (GMAIL_USER y
 * GMAIL_APP_PASSWORD, solo del servidor). Corre en el runtime de Node
 * (nodemailer no funciona en Edge). Lanza el error de nodemailer si falla:
 * lo atrapa pedirInformeTutor (lib/informes/acciones-tutor.ts).
 */
export async function enviarCorreoInforme(config: ConfiguracionCorreo, para: string, correo: CorreoInforme) {
  const transporte = nodemailer.createTransport({
    host: "smtp.gmail.com",
    port: 465,
    secure: true,
    auth: { user: config.usuario, pass: config.contrasena },
    // Que una conexión colgada no deje la acción esperando para siempre.
    connectionTimeout: 10_000,
    greetingTimeout: 10_000,
    socketTimeout: 20_000,
  })
  await transporte.sendMail({
    from: { name: "Lecxico", address: config.usuario },
    to: para,
    subject: correo.asunto,
    text: correo.texto,
    html: correo.html,
  })
}
