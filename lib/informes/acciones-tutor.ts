"use server"

/**
 * Acciones del informe a pedido del tutor (S17b).
 *
 * - pedirInformeTutor: con la contraseña de la cuenta (conContrasenaTutor,
 *   como las demás acciones del tutor). El id del niño sale de la sesión.
 *   Arma la foto con service_role, registra el pedido con
 *   informe_tutor_registrar (0010: límite de 3 por día, vence a los 7
 *   días; se guarda solo el hash del token) y manda el enlace al correo
 *   verificado de la cuenta.
 * - abrirInformeTutor: con la sesión del niño. informe_tutor_abrir valida el
 *   enlace (que exista, que sea de esa cuenta y que no haya vencido),
 *   registra el acceso y devuelve la foto. Cualquier error, el mismo mensaje.
 * - ultimoInformeTutor: la fecha del último pedido, para /perfil.
 *
 * El token no se loguea ni se guarda en texto en ningún lado. Devuelven un
 * resultado en vez de lanzar (ver lib/tutor/errores.ts).
 */
import { armarCorreoInforme } from "@/lib/informes/correo"
import { enviarCorreoInforme } from "@/lib/informes/envio"
import { esFotoInforme, type FotoInformeTutor } from "@/lib/informes/foto"
import { cargarFotoTutor } from "@/lib/informes/foto-servidor"
import {
  MENSAJE_CORREO_SIN_VERIFICAR,
  MENSAJE_ENVIO_FALLIDO,
  MENSAJE_ENVIO_NO_CONFIGURADO,
  avisoEnviado,
  configuracionCorreo,
  enlaceInforme,
  esToken,
  generarToken,
  hashToken,
  mensajeErrorAbrir,
  mensajeErrorRegistrar,
  textoErrorEnvio,
} from "@/lib/informes/tutor"
import { createAdminClient } from "@/lib/supabase/admin"
import { createClient } from "@/lib/supabase/server"
import { MENSAJE_ERROR_ACCION } from "@/lib/tutor/errores"
import { conContrasenaTutor } from "@/lib/tutor/verificar-contrasena"

export type ResultadoPedidoInforme =
  | { ok: true; aviso: string; pedidoAt: string }
  | { ok: false; error: string }

export type ResultadoAperturaInforme =
  | { ok: true; foto: FotoInformeTutor; pedidoAt: string }
  | { ok: false; error: string }

/** Pedir el informe: lo confirma el tutor con la contraseña de la cuenta. */
export async function pedirInformeTutor(datos: { password: string }): Promise<ResultadoPedidoInforme> {
  return conContrasenaTutor<ResultadoPedidoInforme>(
    datos?.password,
    async (ninoId) => {
      // 1. Configuración del envío (antes de registrar: un pedido que no se
      //    puede mandar no tiene que contar para el límite del día).
      const conf = configuracionCorreo(process.env)
      if (!conf.ok) {
        console.error("pedirInformeTutor: faltan variables de entorno:", conf.faltan.join(", "))
        return { ok: false, error: MENSAJE_ENVIO_NO_CONFIGURADO }
      }

      // 2. El correo de la cuenta, y que esté verificado.
      const admin = createAdminClient()
      const { data: cuenta, error: errorCuenta } = await admin.auth.admin.getUserById(ninoId)
      if (errorCuenta || !cuenta?.user) {
        console.error("pedirInformeTutor: getUserById", errorCuenta?.status, errorCuenta?.code)
        return { ok: false, error: MENSAJE_ERROR_ACCION }
      }
      const correo = cuenta.user.email
      if (!correo || !cuenta.user.email_confirmed_at) return { ok: false, error: MENSAJE_CORREO_SIN_VERIFICAR }

      // 3. La foto de los datos en este momento (sin franjas ni recomendación).
      const foto = await cargarFotoTutor(admin, ninoId)

      // 4. El enlace: en la base va solo el hash del token.
      const token = generarToken()
      const { data: registro, error: errorRegistro } = await admin.rpc("informe_tutor_registrar", {
        p_nino: ninoId,
        p_token_hash: hashToken(token),
        p_correo: correo,
        p_datos: foto,
      })
      if (errorRegistro) {
        if (errorRegistro.code !== "P0001") console.error("pedirInformeTutor: informe_tutor_registrar", errorRegistro.code)
        return { ok: false, error: mensajeErrorRegistrar(errorRegistro) }
      }
      const { informe, vence_at: venceAt } = registro as { informe: string; vence_at: string }

      // 5. El correo, solo con el nombre y el enlace.
      const mensaje = armarCorreoInforme({
        nombre: foto.nino.nombre,
        enlace: enlaceInforme(conf.config.urlApp, token),
        venceAt,
      })
      try {
        await enviarCorreoInforme(conf.config, correo, mensaje)
      } catch (e) {
        const texto = textoErrorEnvio(e)
        console.error("pedirInformeTutor: no se pudo enviar el correo:", texto)
        const { error } = await admin.from("informe_tutor").update({ error_envio: texto }).eq("id", informe)
        if (error) console.error("pedirInformeTutor: no se pudo guardar error_envio", error.code)
        return { ok: false, error: MENSAJE_ENVIO_FALLIDO }
      }

      const enviadoAt = new Date().toISOString()
      const { error: errorMarca } = await admin
        .from("informe_tutor")
        .update({ enviado_at: enviadoAt, error_envio: null })
        .eq("id", informe)
      // El correo ya salió: si no se pudo marcar, se avisa en el servidor y sigue.
      if (errorMarca) console.error("pedirInformeTutor: no se pudo guardar enviado_at", errorMarca.code)

      return { ok: true, aviso: avisoEnviado(correo, venceAt), pedidoAt: enviadoAt }
    },
    "pedirInformeTutor",
  )
}

/** Abrir el enlace con la sesión del niño: registra el acceso y devuelve la foto. */
export async function abrirInformeTutor(token: unknown): Promise<ResultadoAperturaInforme> {
  const invalido = { ok: false as const, error: mensajeErrorAbrir() }
  try {
    if (!esToken(token)) return invalido
    const {
      data: { user },
    } = await (await createClient()).auth.getUser()
    if (!user) return invalido

    const { data, error } = await createAdminClient().rpc("informe_tutor_abrir", {
      p_token_hash: hashToken(token),
      p_usuario: user.id,
    })
    if (error) {
      // "Enlace no válido." (P0001) es lo esperable; lo demás se loguea.
      if (error.code !== "P0001") console.error("abrirInformeTutor: informe_tutor_abrir", error.code)
      return invalido
    }
    const respuesta = data as { pedido_at?: string; datos?: unknown } | null
    if (!esFotoInforme(respuesta?.datos) || typeof respuesta?.pedido_at !== "string") {
      console.error("abrirInformeTutor: la foto no tiene el formato esperado")
      return invalido
    }
    return { ok: true, foto: respuesta.datos, pedidoAt: respuesta.pedido_at }
  } catch (e) {
    console.error("abrirInformeTutor:", e instanceof Error ? e.message : e)
    return invalido
  }
}

/** Fecha (ISO) del último pedido de informe de la cuenta de la sesión, o null. */
export async function ultimoInformeTutor(): Promise<string | null> {
  try {
    const {
      data: { user },
    } = await (await createClient()).auth.getUser()
    if (!user) return null
    const { data, error } = await createAdminClient()
      .from("informe_tutor")
      .select("pedido_at")
      .eq("nino_id", user.id)
      .order("pedido_at", { ascending: false })
      .limit(1)
      .maybeSingle<{ pedido_at: string }>()
    if (error) {
      console.error("ultimoInformeTutor:", error.code)
      return null
    }
    return data?.pedido_at ?? null
  } catch (e) {
    console.error("ultimoInformeTutor:", e instanceof Error ? e.message : e)
    return null
  }
}
