import type { Metadata } from "next"
import { DescargaInformeTutor } from "@/components/informes/descarga-tutor"
import { MarcoPagina } from "@/components/pagina-app"
import { obtenerPerfilActual } from "@/lib/auth/perfil"
import { createClient } from "@/lib/supabase/server"

/*
 * Enlace del informe a pedido del tutor (S17b). Ruta protegida
 * (RUTAS_PROTEGIDAS): sin sesión, el middleware lleva al login y vuelve.
 * La página no valida el enlace: lo hace abrirInformeTutor al tocar
 * "Descargar informe (PDF)", que además registra cada acceso.
 *
 * - Sin referrer: el token está en la URL y no tiene que viajar a otros sitios.
 * - Sin indexar. Runtime de Node (las acciones usan node:crypto).
 */
export const runtime = "nodejs"
export const dynamic = "force-dynamic"

export const metadata: Metadata = {
  title: "Informe para el tutor - Lecxico",
  referrer: "no-referrer",
  robots: { index: false, follow: false },
}

export default async function InformeTutorPage({ params }: { params: Promise<{ token: string }> }) {
  const { token } = await params
  const actual = await obtenerPerfilActual(await createClient()).catch((e) => {
    console.error("informe del tutor: perfil", e instanceof Error ? e.message : e)
    return null
  })
  const profile = actual?.profile ?? null
  // El nombre solo con la cuenta de un niño (la propia sesión): no depende del enlace.
  const nombre = profile?.rol === "nino" ? `${profile.nombre} ${profile.apellido}`.trim() : null

  return (
    <MarcoPagina
      profile={profile ? { nombre: profile.nombre, rol: profile.rol } : null}
      titulo="Informe para el tutor"
      volverA="/perfil"
      etiquetaVolver="Volver al perfil"
      ancho="max-w-2xl"
    >
      <DescargaInformeTutor token={token} nombre={nombre} />
    </MarcoPagina>
  )
}
