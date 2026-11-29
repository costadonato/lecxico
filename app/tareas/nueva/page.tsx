"use client"

import { Suspense } from "react"
import { useSearchParams } from "next/navigation"
import { Cargando } from "@/components/estados"
import { AsistenteTarea } from "@/components/tareas/asistente-tarea"
import { rutaSegura } from "@/lib/auth/rutas"
import { usePerfilPagina } from "@/lib/auth/use-perfil-pagina"

/**
 * /tareas/nueva — Asignar una tarea para el hogar (profesional, S15a).
 * Parámetros: ?nino=<id> (saltea el paso 1), ?juego=<codigo> (llega con
 * ese juego elegido) y ?volver=<ruta> (a dónde volver al cancelar o al
 * terminar; solo rutas del mismo sitio, por defecto /tareas).
 */
export default function TareaNuevaPage() {
  return (
    <Suspense fallback={<Cargando pantallaCompleta />}>
      <TareaNueva />
    </Suspense>
  )
}

function TareaNueva() {
  const params = useSearchParams()
  const pagina = usePerfilPagina("profesional")
  return (
    <AsistenteTarea
      pagina={pagina}
      ninoInicial={params.get("nino") || null}
      juegoInicial={params.get("juego") || null}
      volver={rutaSegura(params.get("volver"), "/tareas")}
    />
  )
}
