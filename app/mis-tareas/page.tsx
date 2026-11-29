"use client"

import { useEffect, useState } from "react"
import Link from "next/link"
import { CalendarDays, CheckCircle2, Gamepad2, Play, RotateCcw, Star } from "lucide-react"
import { Button } from "@/components/ui/button"
import { Emoji } from "@/components/entrenamiento/dibujo"
import { Cargando, EstadoVacio } from "@/components/estados"
import { MensajeAlerta } from "@/components/mensaje-alerta"
import { ItemCascada, ListaCascada } from "@/components/motion/lista-cascada"
import { PaginaApp } from "@/components/pagina-app"
import { Personaje } from "@/components/personajes/personaje"
import { usePerfilPagina } from "@/lib/auth/use-perfil-pagina"
import { createClient } from "@/lib/supabase/client"
import { JUEGOS, type Grado } from "@/lib/entrenamiento/juegos"
import { rutaJugar } from "@/lib/entrenamiento/presentacion"
import { tituloMisionPropia } from "@/lib/entrenamiento/misiones"
import { tareasDelNino } from "@/lib/tareas/datos"
import { textoAutorNino, textoFechaNino, type ItemTareaNino, type TareaDelNino } from "@/lib/tareas/tareas"
import { cn } from "@/lib/utils"

type Carga = { estado: "cargando" } | { estado: "error"; mensaje: string } | { estado: "listo"; tareas: TareaDelNino[] }

/**
 * /mis-tareas (niño, con el tutor; S15a): las tareas que el niño puede
 * hacer hoy, con sus juegos en orden y un tilde en los que ya jugó. Sin
 * porcentajes ni aciertos. Un profesional va a /dashboard.
 */
export default function MisTareasPage() {
  const pagina = usePerfilPagina("nino")
  return (
    <PaginaApp pagina={pagina} titulo="Mis tareas" ancho="max-w-5xl">
      {() => <Contenido />}
    </PaginaApp>
  )
}

function Contenido() {
  const [carga, setCarga] = useState<Carga>({ estado: "cargando" })

  useEffect(() => {
    let cancelado = false
    tareasDelNino(createClient())
      .then((tareas) => !cancelado && setCarga({ estado: "listo", tareas }))
      .catch((e: Error) => !cancelado && setCarga({ estado: "error", mensaje: e.message }))
    return () => {
      cancelado = true
    }
  }, [])

  if (carga.estado === "cargando") return <Cargando texto="Buscando tus tareas…" />
  if (carga.estado === "error") return <MensajeAlerta tipo="error" texto={carga.mensaje} />

  if (carga.tareas.length === 0) {
    return (
      <EstadoVacio
        personaje="lex"
        titulo="No tenés tareas por ahora."
        descripcion="¡Podés jugar en Entrenamiento!"
        accion={
          <Button asChild size="lg" className="min-h-12 rounded-full">
            <Link href="/entrenamiento">
              <Gamepad2 className="mr-2 size-5" aria-hidden="true" />
              Ir a Entrenamiento
            </Link>
          </Button>
        }
      />
    )
  }

  return (
    <div className="space-y-8">
      <section className="flex justify-center rounded-[2rem] border-2 border-white bg-card/80 px-5 py-6 shadow-media backdrop-blur-sm">
        <Personaje
          personaje="lumo"
          pose="festejando"
          animacion="flotar"
          mensaje="¡Estas son tus tareas!"
          conVoz
          ladoGlobo="derecha"
          prioridad
          decorativo
          claseImagen="w-24 sm:w-32"
          claseGlobo="text-lg sm:text-xl max-w-[13rem] sm:max-w-sm"
        />
      </section>
      <ListaCascada as="ul" className="space-y-6">
        {carga.tareas.map((t) => (
          <ItemCascada as="li" key={t.id}>
            <TarjetaTareaNino tarea={t} />
          </ItemCascada>
        ))}
      </ListaCascada>
    </div>
  )
}

function TarjetaTareaNino({ tarea }: { tarea: TareaDelNino }) {
  const idTitulo = `tarea-${tarea.id}`
  const mision = tarea.esMision
  const empezada = tarea.items.some((i) => i.jugado)
  return (
    <article
      aria-labelledby={idTitulo}
      className={cn(
        "rounded-[2rem] border-2 bg-card p-5 shadow-media sm:p-6",
        mision ? "border-lavanda/60 ring-4 ring-lavanda-suave" : "border-white",
      )}
    >
      <div className="mb-4 space-y-1.5">
        <h2 id={idTitulo} className="text-2xl font-bold text-foreground">
          {mision ? tituloMisionPropia(tarea) : (tarea.nombre ?? "Tarea")}
        </h2>
        <p className="text-base text-muted-foreground">{textoAutorNino(tarea.profesional)}</p>
        <p
          className={cn(
            "inline-flex items-center gap-2 rounded-full px-3 py-1 text-base font-semibold",
            tarea.atrasada ? "bg-mandarina-suave text-mandarina-fuerte" : "bg-lavanda-suave text-lavanda-fuerte",
          )}
        >
          <CalendarDays className="size-5 shrink-0" aria-hidden="true" />
          {textoFechaNino(tarea)}
        </p>
      </div>
      <ol className="space-y-3" aria-label={mision ? "Desafíos de la misión" : "Juegos de la tarea"}>
        {tarea.items.map((i) => (
          <JuegoDeTarea key={i.orden} item={i} tareaId={tarea.id} desafio={mision ? i.orden : null} />
        ))}
      </ol>
      {mision && (
        // Una misión se juega entera, en orden: un solo botón (S15b).
        <Link
          href={`/mis-tareas/${encodeURIComponent(tarea.id)}/mision`}
          className="mt-4 inline-flex min-h-14 w-full items-center justify-center gap-2 rounded-full bg-primary px-6 text-lg font-bold text-primary-foreground shadow-boton outline-none focus-visible:ring-4 focus-visible:ring-ring/50 sm:w-auto"
        >
          <Play className="size-5 fill-current" aria-hidden="true" />
          {empezada ? "Seguir la misión" : "Empezar la misión"}
        </Link>
      )}
    </article>
  )
}

/** Un juego de la tarea; en una misión (`desafio`), numerado y sin botón propio. */
function JuegoDeTarea({ item, tareaId, desafio }: { item: ItemTareaNino; tareaId: string; desafio: number | null }) {
  const ficha = JUEGOS[item.juego]
  return (
    <li
      className={cn(
        "flex flex-wrap items-center gap-3 rounded-3xl border-2 p-3 sm:flex-nowrap",
        item.jugado ? "border-menta/50 bg-menta-suave/60" : "border-transparent bg-muted/60",
      )}
    >
      {desafio !== null && (
        <span className="grid size-9 shrink-0 place-items-center rounded-full bg-lavanda-fuerte text-base font-bold text-white">
          <span className="sr-only">Desafío </span>
          {desafio}
        </span>
      )}
      <span className="grid size-16 shrink-0 place-items-center rounded-2xl bg-white shadow-suave">
        <Emoji char={ficha.icono} className="size-12" />
      </span>
      <span className="min-w-0 flex-1 space-y-1">
        <span className="block text-lg font-bold leading-tight">{ficha.nombre}</span>
        <EstrellasGrado grado={item.grado} />
      </span>
      {item.jugado && (
        <span className="inline-flex items-center gap-1.5 rounded-full bg-white px-3 py-1 text-base font-bold text-menta-fuerte">
          <CheckCircle2 className="size-5" aria-hidden="true" />
          ¡Hecho!
        </span>
      )}
      {desafio === null && (
      <Link
        href={rutaJugar(item.juego, item.grado, tareaId)}
        aria-label={`${item.jugado ? "Jugar otra vez" : "Jugar"} ${ficha.nombre}, grado ${item.grado}`}
        className={cn(
          "inline-flex min-h-12 items-center gap-2 rounded-full px-5 text-base font-bold shadow-boton outline-none focus-visible:ring-4 focus-visible:ring-ring/50 max-sm:w-full max-sm:justify-center",
          item.jugado ? "border-2 border-border bg-white text-foreground" : "bg-primary text-primary-foreground",
        )}
      >
        {item.jugado ? <RotateCcw className="size-4" aria-hidden="true" /> : <Play className="size-4 fill-current" aria-hidden="true" />}
        {item.jugado ? "Jugar otra vez" : "Jugar"}
      </Link>
      )}
    </li>
  )
}

/** El grado de la tarea en estrellas, como en /entrenamiento. */
function EstrellasGrado({ grado }: { grado: Grado }) {
  return (
    <span className="flex items-center gap-1" role="img" aria-label={`Grado ${grado}`}>
      {([1, 2, 3] as const).map((g) => (
        <Star
          key={g}
          aria-hidden="true"
          className={cn("size-5", g <= grado ? "fill-sol text-sol-fuerte" : "fill-muted text-border")}
          strokeWidth={1.8}
        />
      ))}
    </span>
  )
}
