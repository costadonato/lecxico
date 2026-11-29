"use client"

import { useCallback, useEffect, useMemo, useState } from "react"
import Link from "next/link"
import { ListChecks, RotateCcw } from "lucide-react"
import { Button } from "@/components/ui/button"
import { Skeleton } from "@/components/ui/skeleton"
import { EstadoVacio } from "@/components/estados"
import { MensajeAlerta } from "@/components/mensaje-alerta"
import { Seccion } from "@/components/seccion"
import { ListaTareas } from "@/components/tareas/tarjeta-tarea"
import { createClient } from "@/lib/supabase/client"
import { hoyAr } from "@/lib/fechas"
import { cargarTareasDeNino, type TareaProfesional } from "@/lib/tareas/datos"
import { estadosDeFiltro, filtrarTareas, ordenarTareas, rutaAsignarTarea, textoCantidad } from "@/lib/tareas/tareas"
import { cn } from "@/lib/utils"

type Carga = { estado: "cargando" } | { estado: "error" } | { estado: "listo"; tareas: TareaProfesional[] }

/**
 * "Tareas para el hogar" en /ninos/[id] (S15a): todas las tareas que el
 * profesional puede ver del niño (las suyas y, si el tutor compartió el
 * historial, las de los demás, con "Asignada por …"). Solo cancela las
 * propias. Filtro simple: Activas o Todas.
 */
export function SeccionTareasNino({ ninoId, profesionalId }: { ninoId: string; profesionalId: string }) {
  const [carga, setCarga] = useState<Carga>({ estado: "cargando" })
  const [soloActivas, setSoloActivas] = useState(true)
  const hoy = hoyAr()

  const cargar = useCallback(async () => {
    try {
      setCarga({ estado: "listo", tareas: await cargarTareasDeNino(createClient(), ninoId) })
    } catch (e) {
      console.error("tareas del niño:", e)
      setCarga({ estado: "error" })
    }
  }, [ninoId])

  useEffect(() => {
    void cargar()
  }, [cargar])

  const visibles = useMemo(() => {
    if (carga.estado !== "listo") return []
    const filtradas = filtrarTareas(carga.tareas, { ninoId: null, estados: estadosDeFiltro(soloActivas ? "activas" : "todas") }, hoy)
    return ordenarTareas(filtradas, "limite")
  }, [carga, soloActivas, hoy])

  return (
    <Seccion
      icono={<ListChecks />}
      tono="lavanda"
      titulo="Tareas para el hogar"
      acciones={
        <Button asChild variant="outline" size="sm">
          <Link href={rutaAsignarTarea(ninoId)}>Asignar tarea</Link>
        </Button>
      }
    >
      {carga.estado === "cargando" ? (
        <div role="status" aria-live="polite">
          <span className="sr-only">Cargando las tareas…</span>
          <Skeleton className="h-40 w-full rounded-3xl" />
        </div>
      ) : carga.estado === "error" ? (
        <div className="space-y-3">
          <MensajeAlerta tipo="error" texto="No se pudieron cargar las tareas." />
          <Button
            variant="outline"
            onClick={() => {
              setCarga({ estado: "cargando" })
              void cargar()
            }}
          >
            <RotateCcw className="mr-2 size-4" aria-hidden="true" />
            Reintentar
          </Button>
        </div>
      ) : carga.tareas.length === 0 ? (
        <EstadoVacio
          compacto
          descripcion="Este niño no tiene tareas."
          accion={
            <Button asChild>
              <Link href={rutaAsignarTarea(ninoId)}>Asignar tarea</Link>
            </Button>
          }
        />
      ) : (
        <div className="space-y-4">
          <div className="flex flex-wrap items-center gap-3">
            <div role="group" aria-label="Qué tareas mostrar" className="flex gap-2">
              {[
                { valor: true, texto: "Activas" },
                { valor: false, texto: "Todas" },
              ].map((f) => (
                <button
                  key={f.texto}
                  type="button"
                  aria-pressed={soloActivas === f.valor}
                  onClick={() => setSoloActivas(f.valor)}
                  className={cn(
                    "min-h-11 rounded-full border px-4 text-sm font-semibold transition-colors focus-visible:outline-none focus-visible:ring-4 focus-visible:ring-ring/40",
                    soloActivas === f.valor
                      ? "border-lavanda-fuerte bg-lavanda-fuerte text-white"
                      : "border-border bg-white/80 text-foreground hover:border-lavanda hover:bg-lavanda-suave",
                  )}
                >
                  {f.texto}
                </button>
              ))}
            </div>
            <p role="status" aria-live="polite" className="text-sm text-muted-foreground">
              {visibles.length === 1 ? "Se muestra 1 tarea." : `Se muestran ${textoCantidad(visibles.length)}.`}
            </p>
          </div>
          {visibles.length === 0 ? (
            <p className="text-base text-muted-foreground">No tiene tareas activas.</p>
          ) : (
            <ListaTareas tareas={visibles} hoy={hoy} profesionalId={profesionalId} mostrarNino={false} onCambio={cargar} />
          )}
        </div>
      )}
    </Seccion>
  )
}
