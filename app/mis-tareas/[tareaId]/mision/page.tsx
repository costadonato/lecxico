"use client"

import { useEffect, useState } from "react"
import { useParams, useRouter } from "next/navigation"
import { Cargando } from "@/components/estados"
import { ReproductorMision, type PropsReproductorMision } from "@/components/entrenamiento/mision/reproductor-mision"
import { MensajeAlerta } from "@/components/mensaje-alerta"
import { createClient } from "@/lib/supabase/client"
import { usePerfilPagina } from "@/lib/auth/use-perfil-pagina"
import { gradoDe, gradosHabilitados } from "@/lib/entrenamiento/partidas"
import { marcoParaTarea, siguienteDesafio, tituloMisionPropia } from "@/lib/entrenamiento/misiones"
import { tareasDelNino } from "@/lib/tareas/datos"
import { nivelParaEtapa } from "@/lib/test/bloques"

type Carga = { estado: "cargando" } | { estado: "error"; mensaje: string } | { estado: "listo"; props: PropsReproductorMision }

/**
 * /mis-tareas/[tareaId]/mision (niño, con el tutor; S15b): la misión propia
 * que armó el profesional (una tarea con es_mision). Se valida con
 * tareas_del_nino que esté disponible hoy y sea una misión; si no, vuelve a
 * /mis-tareas. Arranca en el primer desafío sin jugar. La historia es la del
 * marco que toca a la tarea (marcoParaTarea) y la letra, la de la tarea.
 */
export default function MisionPropiaPage() {
  const router = useRouter()
  const { tareaId } = useParams<{ tareaId: string }>()
  const pagina = usePerfilPagina("nino")
  const [carga, setCarga] = useState<Carga>({ estado: "cargando" })

  useEffect(() => {
    if (pagina.estado !== "listo") return
    const { profile, nino } = pagina.actual
    if (!nino) return setCarga({ estado: "error", mensaje: "No se encontraron los datos del niño. Recargá la página." })
    const nivel = nivelParaEtapa(nino.etapa_escolar)
    let cancelado = false
    const supabase = createClient()
    Promise.all([tareasDelNino(supabase), gradosHabilitados(supabase, profile.id)])
      .then(([tareas, grados]) => {
        if (cancelado) return
        const tarea = tareas.find((t) => t.id === tareaId)
        if (!tarea || !tarea.esMision || tarea.items.length === 0 || !siguienteDesafio(tarea.items)) {
          router.replace("/mis-tareas")
          return
        }
        setCarga({
          estado: "listo",
          props: {
            titulo: tituloMisionPropia(tarea),
            historia: marcoParaTarea(tarea.id),
            desafios: tarea.items,
            nivel,
            nino: { id: profile.id, nombre: profile.nombre, apellido: profile.apellido },
            letraInicial: nino.letra_entrenamiento ?? "mayuscula",
            letraFija: tarea.letra,
            habilitado: (juego) => gradoDe(grados, juego),
            origen: "tarea",
            tareaId: tarea.id,
            volverA: "/mis-tareas",
            etiquetaVolver: "Volver a mis tareas",
            textoSalida: "Lo que jugaste queda guardado. La próxima vez seguís desde el desafío que falta.",
          },
        })
      })
      .catch((e: Error) => !cancelado && setCarga({ estado: "error", mensaje: e.message }))
    return () => {
      cancelado = true
    }
  }, [pagina, tareaId, router])

  if (pagina.estado === "error" || carga.estado === "error") {
    return (
      <div className="fondo-nino flex min-h-screen items-center justify-center px-4">
        <div className="w-full max-w-md">
          <MensajeAlerta tipo="error" texto={pagina.estado === "error" ? pagina.mensaje : carga.estado === "error" ? carga.mensaje : ""} />
        </div>
      </div>
    )
  }
  if (carga.estado === "cargando") return <Cargando pantallaCompleta texto="Preparando la misión…" />
  return <ReproductorMision {...carga.props} />
}
