"use client"

import { Suspense, useEffect } from "react"
import { useParams, useRouter, useSearchParams } from "next/navigation"
import { Cargando } from "@/components/estados"
import { MarcoJuego } from "@/components/entrenamiento/marco-juego"
import { MensajeAlerta } from "@/components/mensaje-alerta"
import { usePerfilPagina } from "@/lib/auth/use-perfil-pagina"
import type { CodigoJuego } from "@/lib/entrenamiento/juegos"
import { jugadaValida, leerGrado } from "@/lib/entrenamiento/presentacion"
import { ID_NINO_PRUEBA, NINO_PRUEBA, leerEtapaPrueba, rutaPruebaEntrenamiento } from "@/lib/prueba"
import { nivelParaEtapa } from "@/lib/test/bloques"

/**
 * /entrenar/prueba/[juego]?etapa=<etapa>&grado=N (profesional): una partida
 * del modo prueba. El marco de juego con origen consulta (solo para los
 * textos) y `prueba`: no guarda la partida ni la letra. Una etapa inválida
 * vuelve a /entrenar; un juego o grado inválido para el nivel, al catálogo
 * de prueba.
 */
export default function ProbarJuegoPage() {
  return (
    <Suspense fallback={<Cargando pantallaCompleta />}>
      <ProbarJuego />
    </Suspense>
  )
}

function ProbarJuego() {
  const router = useRouter()
  const { juego } = useParams<{ juego: string }>()
  const params = useSearchParams()
  const etapa = leerEtapaPrueba(params.get("etapa"))
  const grado = leerGrado(params.get("grado"))
  const pagina = usePerfilPagina("profesional")
  const nivel = etapa ? nivelParaEtapa(etapa) : null
  const valida = nivel !== null && jugadaValida({ juego, nivel, grado, modo: "profesional" })

  useEffect(() => {
    if (!etapa) router.replace("/entrenar")
    else if (!valida) router.replace(rutaPruebaEntrenamiento(etapa))
  }, [etapa, valida, router])

  if (pagina.estado === "error") {
    return (
      <div className="fondo-profesional flex min-h-screen items-center justify-center px-4">
        <div className="w-full max-w-md">
          <MensajeAlerta tipo="error" texto={pagina.mensaje} />
        </div>
      </div>
    )
  }
  if (pagina.estado === "cargando" || !etapa || !nivel || !valida || !grado) {
    return <Cargando pantallaCompleta texto="Preparando el juego…" />
  }

  return (
    <MarcoJuego
      // Al cambiar de juego o de grado, el marco arranca de cero.
      key={`${juego}-${grado}`}
      juego={juego as CodigoJuego}
      nivel={nivel}
      grado={grado}
      origen="consulta"
      nino={{ id: ID_NINO_PRUEBA, ...NINO_PRUEBA }}
      letraInicial="mayuscula"
      habilitado={3}
      volverA={rutaPruebaEntrenamiento(etapa)}
      modo="profesional"
      prueba
      etapaPrueba={etapa}
    />
  )
}
