"use client"

import { useId, useState } from "react"
import Link from "next/link"
import { BookOpen, CalendarDays, ChevronDown, Clock, Sparkles, Type } from "lucide-react"
import { toast } from "sonner"
import { Badge } from "@/components/ui/badge"
import { Button } from "@/components/ui/button"
import { ConfirmarDialog, type Confirmacion } from "@/components/confirmar-dialog"
import { Emoji } from "@/components/entrenamiento/dibujo"
import { BarraPorcentaje } from "@/components/motion/barra-porcentaje"
import { ItemCascada, ListaCascada } from "@/components/motion/lista-cascada"
import { createClient } from "@/lib/supabase/client"
import { JUEGOS } from "@/lib/entrenamiento/juegos"
import { marcoParaTarea } from "@/lib/entrenamiento/misiones"
import { cancelarTarea, type TareaProfesional } from "@/lib/tareas/datos"
import {
  ESTILO_ESTADO_TAREA,
  avanceTarea,
  estadoTarea,
  nombreTarea,
  sePuedeCancelar,
  textoLetra,
  textoPeriodo,
  textoResultado,
  type EstadoTarea,
} from "@/lib/tareas/tareas"
import { cn } from "@/lib/utils"

/** Chip del estado de una tarea: siempre con texto, nunca solo color. */
export function ChipEstadoTarea({ estado, className }: { estado: EstadoTarea; className?: string }) {
  const estilo = ESTILO_ESTADO_TAREA[estado]
  return (
    <Badge variant={estilo.badge} className={cn("text-sm", className)}>
      {estilo.texto}
    </Badge>
  )
}

/**
 * Una tarea para el profesional (S15a): nombre, niño, estado, fechas,
 * letra, avance y la lista de juegos con su mejor resultado. En celular la
 * lista de juegos se pliega ("Ver juegos"). Se usa en /tareas y en
 * "Tareas para el hogar" de /ninos/[id].
 */
export function TarjetaTarea({
  tarea,
  hoy,
  mostrarNino,
  esPropia,
  onCancelar,
}: {
  tarea: TareaProfesional
  hoy: string
  /** Enlace al niño (en /tareas). */
  mostrarNino: boolean
  /** Si la asignó el profesional actual: solo así se puede cancelar. */
  esPropia: boolean
  onCancelar: (tarea: TareaProfesional) => void
}) {
  const [abierta, setAbierta] = useState(false)
  const idTitulo = useId()
  const idJuegos = useId()
  const estado = estadoTarea(tarea, hoy)
  const avance = avanceTarea(tarea.items, tarea.partidas)
  const pct = avance.total > 0 ? Math.round((100 * avance.jugados) / avance.total) : 0
  const autor = tarea.autor ? `${tarea.autor.nombre} ${tarea.autor.apellido}` : "otro profesional"

  return (
    <article aria-labelledby={idTitulo} className="vidrio-fuerte flex h-full flex-col gap-4 rounded-3xl p-5 sm:p-6">
      <div className="flex flex-wrap items-start justify-between gap-3">
        <div className="min-w-0 space-y-1">
          <h3 id={idTitulo} className="text-lg font-bold leading-snug text-foreground">
            {nombreTarea(tarea.nombre)}
          </h3>
          {mostrarNino && tarea.nino && (
            <Link
              href={`/ninos/${tarea.nino_id}`}
              className="inline-block rounded-md font-semibold text-celeste-fuerte underline-offset-4 hover:underline focus-visible:outline-none focus-visible:ring-4 focus-visible:ring-ring/40"
            >
              {tarea.nino.nombre} {tarea.nino.apellido}
            </Link>
          )}
          {!esPropia && <p className="text-sm text-muted-foreground">Asignada por {autor}</p>}
        </div>
        <div className="flex flex-wrap gap-1.5">
          {tarea.es_mision && (
            <Badge variant="lavanda" className="text-sm">
              <Sparkles aria-hidden="true" />
              Misión
            </Badge>
          )}
          <ChipEstadoTarea estado={estado} />
        </div>
      </div>

      <ul className="flex flex-wrap gap-x-4 gap-y-1.5 text-sm text-muted-foreground">
        <li className="flex items-center gap-1.5">
          <CalendarDays className="size-4 shrink-0" aria-hidden="true" />
          {textoPeriodo(tarea.fecha_desde, tarea.fecha_limite)}
        </li>
        <li className="flex items-center gap-1.5">
          <Type className="size-4 shrink-0" aria-hidden="true" />
          Letra: <span className="font-semibold normal-case text-foreground">{textoLetra(tarea.letra)}</span>
        </li>
        {tarea.es_mision && (
          <li className="flex items-center gap-1.5">
            <BookOpen className="size-4 shrink-0" aria-hidden="true" />
            Historia: <span className="font-semibold text-foreground">{marcoParaTarea(tarea.id).titulo}</span>
          </li>
        )}
        {tarea.acepta_tardias && (
          <li className="flex items-center gap-1.5">
            <Clock className="size-4 shrink-0" aria-hidden="true" />
            Acepta entregas fuera de término
          </li>
        )}
      </ul>

      <div className="space-y-1.5">
        <p className="text-sm font-semibold text-foreground">{avance.texto}</p>
        <BarraPorcentaje valor={pct} claseRelleno="bg-lavanda" className="h-2" />
      </div>

      <div className="flex-1">
        <button
          type="button"
          aria-expanded={abierta}
          aria-controls={idJuegos}
          onClick={() => setAbierta((a) => !a)}
          className="flex min-h-11 items-center gap-1.5 rounded-full px-1 text-sm font-semibold text-foreground focus-visible:outline-none focus-visible:ring-4 focus-visible:ring-ring/40 md:hidden"
        >
          <ChevronDown className={cn("size-4 transition-transform motion-reduce:transition-none", abierta && "rotate-180")} aria-hidden="true" />
          {abierta ? "Ocultar juegos" : "Ver juegos"}
        </button>
        <ol id={idJuegos} aria-label={tarea.es_mision ? "Desafíos de la misión" : "Juegos de la tarea"} className={cn("space-y-2 max-md:mt-2", !abierta && "max-md:hidden")}>
          {avance.items.map((i) => {
            const ficha = JUEGOS[i.juego]
            return (
              <li key={i.orden} className="flex items-center gap-3 rounded-2xl bg-white/70 p-2 pr-3">
                <span className="grid size-10 shrink-0 place-items-center rounded-xl bg-white shadow-suave">
                  <Emoji char={ficha.icono} className="size-7" />
                </span>
                <span className="min-w-0 flex-1">
                  {tarea.es_mision && <span className="block text-xs font-semibold text-lavanda-fuerte">Desafío {i.orden}</span>}
                  <span className="block font-semibold leading-tight">{ficha.nombre}</span>
                  <span className="text-sm text-muted-foreground">Grado {i.grado}</span>
                </span>
                <span className={cn("shrink-0 text-right text-sm tabular-nums", i.mejor ? "font-semibold text-foreground" : "text-muted-foreground")}>
                  {i.mejor ? (
                    <>
                      <span className="sr-only">Mejor resultado: </span>
                      {textoResultado(i.mejor)}
                    </>
                  ) : (
                    "Sin jugar"
                  )}
                </span>
              </li>
            )
          })}
        </ol>
      </div>

      {esPropia && sePuedeCancelar(estado) && (
        <div className="flex justify-end">
          <Button variant="outline" size="sm" onClick={() => onCancelar(tarea)}>
            Cancelar tarea
          </Button>
        </div>
      )}
    </article>
  )
}

/**
 * Lista de tarjetas con la confirmación para cancelar. Al terminar avisa
 * con un toast y llama a `onCambio` para recargar.
 */
export function ListaTareas({
  tareas,
  hoy,
  profesionalId,
  mostrarNino,
  onCambio,
}: {
  tareas: TareaProfesional[]
  hoy: string
  profesionalId: string
  mostrarNino: boolean
  onCambio: () => void
}) {
  const [confirmacion, setConfirmacion] = useState<Confirmacion | null>(null)

  const pedirCancelar = (t: TareaProfesional) =>
    setConfirmacion({
      titulo: `¿Cancelar «${nombreTarea(t.nombre)}»?`,
      descripcion: "Se cancela la tarea. Las partidas que ya jugó quedan registradas.",
      textoConfirmar: "Cancelar tarea",
      textoCancelar: "Volver",
      accion: async () => {
        await cancelarTarea(createClient(), t.id)
        toast.success("Cancelaste la tarea.")
        onCambio()
      },
    })

  return (
    <>
      <ListaCascada as="ul" className="grid grid-cols-1 gap-4 lg:grid-cols-2">
        {tareas.map((t) => (
          <ItemCascada as="li" key={t.id} className="h-full">
            <TarjetaTarea
              tarea={t}
              hoy={hoy}
              mostrarNino={mostrarNino}
              esPropia={t.profesional_id === profesionalId}
              onCancelar={pedirCancelar}
            />
          </ItemCascada>
        ))}
      </ListaCascada>
      <ConfirmarDialog confirmacion={confirmacion} onCerrar={() => setConfirmacion(null)} />
    </>
  )
}
