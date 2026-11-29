"use client"

import { useEffect, useState } from "react"
import Link from "next/link"
import { ArrowRight, ListChecks } from "lucide-react"
import { CatalogoJuegos } from "@/components/entrenamiento/catalogo-juegos"
import { MisionesNino } from "@/components/entrenamiento/mision/misiones-nino"
import { AreaLetra, ProveedorLetra } from "@/components/entrenamiento/proveedor-letra"
import { SwitchLetra } from "@/components/entrenamiento/switch-letra"
import { Cargando } from "@/components/estados"
import { MensajeAlerta } from "@/components/mensaje-alerta"
import { PaginaApp } from "@/components/pagina-app"
import { Personaje } from "@/components/personajes/personaje"
import { createClient } from "@/lib/supabase/client"
import { usePerfilPagina } from "@/lib/auth/use-perfil-pagina"
import { gradosHabilitados, type GradosHabilitados } from "@/lib/entrenamiento/partidas"
import { rutaJugar } from "@/lib/entrenamiento/presentacion"
import { tareasDelNino } from "@/lib/tareas/datos"
import { textoAvisoTareas } from "@/lib/tareas/tareas"
import { nivelParaEtapa } from "@/lib/test/bloques"
import type { Nino } from "@/lib/types/database"

type Carga =
  | { estado: "cargando" }
  | { estado: "error"; mensaje: string }
  | { estado: "listo"; grados: GradosHabilitados; tareas: number }

/**
 * Área de entrenamiento del niño (con el tutor): bienvenida con Lex, un
 * aviso si tiene tareas para hoy (S15a: las tareas están en /mis-tareas) y
 * los juegos de su nivel.
 * Solo para el rol niño; un profesional va a /dashboard.
 */
export default function EntrenamientoPage() {
  const pagina = usePerfilPagina("nino")

  return (
    <PaginaApp pagina={pagina} titulo="Entrenamiento" ancho="max-w-6xl">
      {({ profile, nino }) =>
        nino ? (
          <AreaNino ninoId={profile.id} nombre={profile.nombre} nino={nino} />
        ) : (
          <MensajeAlerta tipo="error" texto="No se encontraron los datos del niño. Recargá la página." />
        )
      }
    </PaginaApp>
  )
}

function AreaNino({ ninoId, nombre, nino }: { ninoId: string; nombre: string; nino: Nino }) {
  const nivel = nivelParaEtapa(nino.etapa_escolar)
  const [carga, setCarga] = useState<Carga>({ estado: "cargando" })

  useEffect(() => {
    let cancelado = false
    const supabase = createClient()
    // Si fallan las tareas, el área sigue sin el aviso.
    const tareas = tareasDelNino(supabase).then(
      (t) => t.length,
      (e) => {
        console.error("tareas del niño:", e)
        return 0
      },
    )
    Promise.all([gradosHabilitados(supabase, ninoId), tareas])
      .then(([grados, n]) => !cancelado && setCarga({ estado: "listo", grados, tareas: n }))
      .catch((e: Error) => !cancelado && setCarga({ estado: "error", mensaje: e.message }))
    return () => {
      cancelado = true
    }
  }, [ninoId])

  return (
    <ProveedorLetra ninoId={ninoId} inicial={nino.letra_entrenamiento ?? "mayuscula"}>
      <AreaLetra className="space-y-10">
        {/* Bienvenida */}
        <section className="flex flex-col items-center justify-between gap-6 rounded-[2rem] border-2 border-white bg-card/80 px-5 py-6 shadow-media backdrop-blur-sm sm:flex-row sm:px-8">
          <Personaje
            personaje="lex"
            pose="volando"
            animacion="flotar"
            mensaje={`¡Hola, ${nombre}! Elegí un juego y jugamos.`}
            ladoGlobo="derecha"
            prioridad
            decorativo
            claseImagen="w-24 sm:w-32"
            claseGlobo="text-lg sm:text-xl max-w-[13rem] sm:max-w-sm"
          />
          <div className="flex items-center gap-3 rounded-full bg-lavanda-suave py-1.5 pl-4 pr-1.5">
            <span className="text-sm font-semibold normal-case text-lavanda-fuerte">Tipo de letra</span>
            <SwitchLetra />
          </div>
        </section>

        {carga.estado === "cargando" && <Cargando texto="Preparando los juegos…" />}
        {carga.estado === "error" && <MensajeAlerta tipo="error" texto={carga.mensaje} />}
        {carga.estado === "listo" && (
          <>
            {carga.tareas > 0 && <AvisoTareas cantidad={carga.tareas} />}
            <MisionesNino nivel={nivel} />
            <CatalogoJuegos
              nivel={nivel}
              modo="nino"
              grados={carga.grados}
              hrefGrado={(juego, grado) => rutaJugar(juego, grado)}
            />
          </>
        )}
      </AreaLetra>
    </ProveedorLetra>
  )
}

/** Aviso compacto: "Tenés N tareas de tu profesional" y "Ver mis tareas". */
function AvisoTareas({ cantidad }: { cantidad: number }) {
  return (
    <section
      aria-label="Tareas"
      className="flex flex-col items-start gap-3 rounded-[2rem] border-2 border-white bg-lavanda-suave px-5 py-4 shadow-media sm:flex-row sm:items-center sm:justify-between"
    >
      <p className="flex items-center gap-3 text-lg font-bold text-lavanda-fuerte">
        <span className="grid size-11 shrink-0 place-items-center rounded-2xl bg-white text-lavanda-fuerte">
          <ListChecks className="size-5" aria-hidden="true" />
        </span>
        {textoAvisoTareas(cantidad)}
      </p>
      <Link
        href="/mis-tareas"
        className="inline-flex min-h-12 items-center gap-2 rounded-full bg-lavanda-fuerte px-5 text-base font-bold text-white shadow-boton outline-none focus-visible:ring-4 focus-visible:ring-ring/50"
      >
        Ver mis tareas
        <ArrowRight className="size-4" aria-hidden="true" />
      </Link>
    </section>
  )
}
