"use client"

import { Suspense, useCallback, useEffect, useMemo, useState } from "react"
import Link from "next/link"
import { usePathname, useRouter, useSearchParams } from "next/navigation"
import { ListPlus, RotateCcw } from "lucide-react"
import { Button } from "@/components/ui/button"
import { Label } from "@/components/ui/label"
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from "@/components/ui/select"
import { Skeleton } from "@/components/ui/skeleton"
import { Cargando, EstadoVacio } from "@/components/estados"
import { MensajeAlerta } from "@/components/mensaje-alerta"
import { PaginaApp } from "@/components/pagina-app"
import { ListaTareas } from "@/components/tareas/tarjeta-tarea"
import { usePerfilPagina } from "@/lib/auth/use-perfil-pagina"
import { createClient } from "@/lib/supabase/client"
import { hoyAr } from "@/lib/fechas"
import { cargarTareasDelProfesional, type TareaProfesional } from "@/lib/tareas/datos"
import {
  FILTROS_ESTADO,
  FILTROS_POR_DEFECTO,
  ORDENES,
  consultaFiltros,
  estadosDeFiltro,
  filtrarTareas,
  leerFiltros,
  ordenarTareas,
  textoCantidad,
  type FiltrosListado,
} from "@/lib/tareas/tareas"
import { ninosParaTest } from "@/lib/test/ninos-para-test"
import type { NinoParaTest } from "@/lib/types/database"
import { cn } from "@/lib/utils"

const TODOS = "todos"

/**
 * /tareas — Mis tareas (profesional, S15a): las tareas que asignó el
 * profesional a sus niños con vínculo activo, con filtros por niño, estado
 * y orden que viven en la URL (?nino=&estado=&orden=).
 */
export default function TareasPage() {
  const pagina = usePerfilPagina("profesional")
  return (
    <PaginaApp
      pagina={pagina}
      titulo="Mis tareas"
      ancho="max-w-6xl"
      acciones={
        <Button asChild>
          <Link href="/tareas/nueva">
            <ListPlus className="mr-2 size-4" aria-hidden="true" />
            Asignar tarea para el hogar
          </Link>
        </Button>
      }
    >
      {({ profile }) => (
        <Suspense fallback={<Cargando />}>
          <Listado profesionalId={profile.id} />
        </Suspense>
      )}
    </PaginaApp>
  )
}

type Carga =
  | { estado: "cargando" }
  | { estado: "error" }
  | { estado: "listo"; tareas: TareaProfesional[]; ninos: NinoParaTest[] }

function Listado({ profesionalId }: { profesionalId: string }) {
  const router = useRouter()
  const ruta = usePathname()
  const params = useSearchParams()
  const filtros = leerFiltros(params)
  const [carga, setCarga] = useState<Carga>({ estado: "cargando" })
  const hoy = hoyAr()

  const cargar = useCallback(async () => {
    try {
      const [tareas, ninos] = await Promise.all([
        cargarTareasDelProfesional(createClient(), { profesionalId }),
        ninosParaTest(),
      ])
      // Solo las de niños con vínculo activo (las de otros profesionales están en el detalle de cada niño).
      const activos = new Set(ninos.map((n) => n.nino_id))
      setCarga({ estado: "listo", tareas: tareas.filter((t) => activos.has(t.nino_id)), ninos })
    } catch (e) {
      console.error("tareas:", e)
      setCarga({ estado: "error" })
    }
  }, [profesionalId])

  useEffect(() => {
    void cargar()
  }, [cargar])

  const cambiar = (cambios: Partial<FiltrosListado>) =>
    router.replace(`${ruta}${consultaFiltros({ ...filtros, ...cambios })}`, { scroll: false })

  const visibles = useMemo(() => {
    if (carga.estado !== "listo") return []
    const filtradas = filtrarTareas(carga.tareas, { ninoId: filtros.nino, estados: estadosDeFiltro(filtros.estado) }, hoy)
    return ordenarTareas(filtradas, filtros.orden)
  }, [carga, filtros.nino, filtros.estado, filtros.orden, hoy])

  if (carga.estado === "cargando") return <EsqueletoTareas />
  if (carga.estado === "error") {
    return (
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
    )
  }

  if (carga.tareas.length === 0) {
    return (
      <EstadoVacio
        titulo="Todavía no asignaste tareas."
        descripcion="Elegí juegos para que el niño practique en casa con su tutor."
        accion={
          <Button asChild>
            <Link href="/tareas/nueva">Asignar tarea para el hogar</Link>
          </Button>
        }
      />
    )
  }

  return (
    <div className="space-y-5">
      <Filtros filtros={filtros} ninos={carga.ninos} onCambiar={cambiar} />
      <p role="status" aria-live="polite" className="text-sm font-semibold text-muted-foreground">
        {visibles.length === 1 ? "Se muestra 1 tarea." : `Se muestran ${textoCantidad(visibles.length)}.`}
      </p>
      {visibles.length === 0 ? (
        <EstadoVacio
          titulo="No hay tareas con estos filtros."
          accion={
            <Button variant="outline" onClick={() => cambiar({ ...FILTROS_POR_DEFECTO, estado: "todas" })}>
              Ver todas
            </Button>
          }
        />
      ) : (
        <ListaTareas tareas={visibles} hoy={hoy} profesionalId={profesionalId} mostrarNino onCambio={cargar} />
      )}
    </div>
  )
}

/** Niño y orden en selectores; estado en chips de selección única. En 375 px, dos filas. */
function Filtros({
  filtros,
  ninos,
  onCambiar,
}: {
  filtros: FiltrosListado
  ninos: NinoParaTest[]
  onCambiar: (cambios: Partial<FiltrosListado>) => void
}) {
  const ninoValido = filtros.nino && ninos.some((n) => n.nino_id === filtros.nino) ? filtros.nino : TODOS
  return (
    <div className="vidrio-fuerte space-y-4 rounded-3xl p-4 sm:p-5">
      <div className="grid grid-cols-2 gap-3 md:flex md:flex-wrap md:items-end">
        <div className="min-w-0 space-y-1.5 md:w-64">
          <Label htmlFor="filtro-nino">Niño</Label>
          <Select value={ninoValido} onValueChange={(v) => onCambiar({ nino: v === TODOS ? null : v })}>
            <SelectTrigger id="filtro-nino" className="h-11 w-full bg-white/80">
              <SelectValue />
            </SelectTrigger>
            <SelectContent>
              <SelectItem value={TODOS}>Todos</SelectItem>
              {ninos.map((n) => (
                <SelectItem key={n.nino_id} value={n.nino_id}>
                  {n.nombre} {n.apellido}
                </SelectItem>
              ))}
            </SelectContent>
          </Select>
        </div>
        <div className="min-w-0 space-y-1.5 md:ml-auto md:w-64">
          <Label htmlFor="filtro-orden">Orden</Label>
          <Select value={filtros.orden} onValueChange={(v) => onCambiar({ orden: v as FiltrosListado["orden"] })}>
            <SelectTrigger id="filtro-orden" className="h-11 w-full bg-white/80">
              <SelectValue />
            </SelectTrigger>
            <SelectContent>
              {ORDENES.map((o) => (
                <SelectItem key={o.valor} value={o.valor}>
                  {o.texto}
                </SelectItem>
              ))}
            </SelectContent>
          </Select>
        </div>
      </div>
      <fieldset>
        <legend className="mb-2 text-sm font-medium">Estado</legend>
        <div className="flex flex-wrap gap-2">
          {FILTROS_ESTADO.map((f) => {
            const activo = filtros.estado === f.valor
            return (
              <button
                key={f.valor}
                type="button"
                aria-pressed={activo}
                onClick={() => onCambiar({ estado: f.valor })}
                className={cn(
                  "min-h-11 rounded-full border px-4 text-sm font-semibold transition-colors focus-visible:outline-none focus-visible:ring-4 focus-visible:ring-ring/40",
                  activo
                    ? "border-lavanda-fuerte bg-lavanda-fuerte text-white"
                    : "border-border bg-white/80 text-foreground hover:border-lavanda hover:bg-lavanda-suave",
                )}
              >
                {f.texto}
              </button>
            )
          })}
        </div>
      </fieldset>
    </div>
  )
}

function EsqueletoTareas() {
  return (
    <div role="status" aria-live="polite" className="space-y-4">
      <span className="sr-only">Cargando las tareas…</span>
      <Skeleton className="h-36 w-full rounded-3xl" />
      <div className="grid grid-cols-1 gap-4 lg:grid-cols-2">
        <Skeleton className="h-72 rounded-3xl" />
        <Skeleton className="h-72 rounded-3xl" />
      </div>
    </div>
  )
}
