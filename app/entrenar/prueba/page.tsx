"use client"

import { Suspense, useEffect } from "react"
import { useRouter, useSearchParams } from "next/navigation"
import { FlaskConical } from "lucide-react"
import { CatalogoJuegos } from "@/components/entrenamiento/catalogo-juegos"
import { Cargando } from "@/components/estados"
import { PaginaApp } from "@/components/pagina-app"
import { TestBandaNino } from "@/components/test-banda-nino"
import { usePerfilPagina } from "@/lib/auth/use-perfil-pagina"
import { GRADOS_PRUEBA, NINO_PRUEBA, leerEtapaPrueba, rutaPruebaEntrenamiento } from "@/lib/prueba"
import { nivelParaEtapa } from "@/lib/test/bloques"

/**
 * /entrenar/prueba?etapa=<etapa> (profesional): el catálogo del modo prueba.
 * Todos los juegos del nivel de la etapa, incluido Nombrá rápido, con los 3
 * grados libres. Sin niño no hay recomendación ni grados habilitados en
 * casa: no consulta la base. Una etapa inválida vuelve a /entrenar.
 */
export default function ProbarEntrenamientosPage() {
  return (
    <Suspense fallback={<Cargando pantallaCompleta />}>
      <ProbarEntrenamientos />
    </Suspense>
  )
}

function ProbarEntrenamientos() {
  const router = useRouter()
  const etapa = leerEtapaPrueba(useSearchParams().get("etapa"))
  const pagina = usePerfilPagina("profesional")

  useEffect(() => {
    if (!etapa) router.replace("/entrenar")
  }, [etapa, router])

  if (!etapa) return <Cargando pantallaCompleta />
  const nivel = nivelParaEtapa(etapa)

  return (
    <PaginaApp pagina={pagina} titulo="Probar entrenamientos" volverA="/entrenar" ancho="max-w-6xl">
      {() => (
        <div className="space-y-8">
          <div className="-mx-4 -mt-2">
            <TestBandaNino nino={NINO_PRUEBA} nivel={nivel} prefijo="Entrenamiento de prueba" prueba={etapa} />
          </div>
          <p className="flex items-start gap-3 rounded-3xl border border-border/80 bg-card px-5 py-4 text-base shadow-suave">
            <FlaskConical className="mt-0.5 size-5 shrink-0 text-muted-foreground" aria-hidden="true" />
            <span>
              Elegí un juego y un grado para probarlo como lo harías con un niño. Es solo para probar: las partidas no
              se guardan.
            </span>
          </p>
          <CatalogoJuegos
            nivel={nivel}
            modo="profesional"
            grados={GRADOS_PRUEBA}
            hrefGrado={(juego, grado) => rutaPruebaEntrenamiento(etapa, juego, grado)}
            prueba
          />
        </div>
      )}
    </PaginaApp>
  )
}
