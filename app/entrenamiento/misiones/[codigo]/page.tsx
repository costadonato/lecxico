"use client"

import { useEffect, useState } from "react"
import { useParams, useRouter } from "next/navigation"
import { Cargando } from "@/components/estados"
import { ReproductorMision, type PropsReproductorMision } from "@/components/entrenamiento/mision/reproductor-mision"
import { MensajeAlerta } from "@/components/mensaje-alerta"
import { createClient } from "@/lib/supabase/client"
import { usePerfilPagina } from "@/lib/auth/use-perfil-pagina"
import { gradoDe, gradosHabilitados, type GradosHabilitados } from "@/lib/entrenamiento/partidas"
import { desafiosDeMisionGenerica, misionPorCodigo } from "@/lib/entrenamiento/misiones"
import { nivelParaEtapa } from "@/lib/test/bloques"

type Carga = { estado: "cargando" } | { estado: "error"; mensaje: string } | { estado: "listo"; props: PropsReproductorMision }

/**
 * /entrenamiento/misiones/[codigo] (niño, con el tutor; S15b): una misión
 * genérica de Lex y Lumo, como práctica en casa en el grado habilitado de
 * cada juego. Si el código no existe o no es del nivel del niño, vuelve a
 * /entrenamiento (es la única redirección: una vez adentro, la misión no
 * vuelve a validarse al cambiar de escena).
 */
export default function MisionGenericaPage() {
  const router = useRouter()
  const { codigo } = useParams<{ codigo: string }>()
  const pagina = usePerfilPagina("nino")
  const [carga, setCarga] = useState<Carga>({ estado: "cargando" })

  useEffect(() => {
    if (pagina.estado !== "listo") return
    const { profile, nino } = pagina.actual
    if (!nino) return setCarga({ estado: "error", mensaje: "No se encontraron los datos del niño. Recargá la página." })
    const nivel = nivelParaEtapa(nino.etapa_escolar)
    const mision = misionPorCodigo(codigo)
    if (!mision || mision.nivel !== nivel) {
      router.replace("/entrenamiento")
      return
    }
    const base = (grados: GradosHabilitados): PropsReproductorMision => ({
      titulo: mision.titulo,
      historia: mision,
      desafios: desafiosDeMisionGenerica(mision, grados),
      nivel,
      nino: { id: profile.id, nombre: profile.nombre, apellido: profile.apellido },
      letraInicial: nino.letra_entrenamiento ?? "mayuscula",
      habilitado: (juego) => gradoDe(grados, juego),
      origen: "practica",
      volverA: "/entrenamiento",
      etiquetaVolver: "Volver a Entrenamiento",
      textoSalida: "Lo que jugaste queda guardado. La próxima vez, la misión empieza de nuevo.",
    })
    // La misión se muestra enseguida; los botones esperan a los grados habilitados ("Preparando…").
    setCarga({ estado: "listo", props: { ...base({}), preparando: true } })
    let cancelado = false
    gradosHabilitados(createClient(), profile.id)
      .then((grados) => {
        if (!cancelado) setCarga({ estado: "listo", props: { ...base(grados), preparando: false } })
      })
      .catch((e: Error) => !cancelado && setCarga({ estado: "error", mensaje: e.message }))
    return () => {
      cancelado = true
    }
  }, [pagina, codigo, router])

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
