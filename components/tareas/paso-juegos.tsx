"use client"

import { useEffect, useRef, useState } from "react"
import { AnimatePresence, motion } from "motion/react"
import { ArrowDown, ArrowUp, Check, ChevronUp, Home, X } from "lucide-react"
import { CatalogoJuegos } from "@/components/entrenamiento/catalogo-juegos"
import { COLOR_BLOQUE } from "@/components/entrenamiento/colores-bloque"
import { Emoji } from "@/components/entrenamiento/dibujo"
import { JuegosPorFranja } from "@/components/entrenamiento/juegos-por-franja"
import { SwitchRecomendacion, useRecomendacionConsulta } from "@/components/entrenamiento/switch-recomendacion"
import { motivoSinRecomendacion } from "@/components/entrenamiento/vista-consulta"
import { MensajeAlerta } from "@/components/mensaje-alerta"
import { JUEGOS, type FichaJuego, type Grado, type Nivel } from "@/lib/entrenamiento/juegos"
import { gradoDe, type GradosHabilitados } from "@/lib/entrenamiento/partidas"
import { juegosPorFranja } from "@/lib/entrenamiento/presentacion"
import type { RecomendacionNino } from "@/lib/ninos/detalle"
import { avisoTope, puedeAgregar, topeJuegos, type JuegoElegido, type TipoTarea } from "@/lib/tareas/tareas"
import { BLOQUE_NOMBRES } from "@/lib/test/bloques"
import { cn } from "@/lib/utils"

const GRADOS: Grado[] = [1, 2, 3]

/**
 * Juegos del nivel del niño que se pueden asignar (sin los de solo
 * consulta), por bloque o según la recomendación (el switch de S11b, con
 * la misma preferencia guardada). Cada juego es una tarjeta seleccionable.
 */
export function PasoJuegos({
  nivel,
  grados,
  recomendacion,
  seleccion,
  tipo,
  onAlternar,
  onGrado,
}: {
  nivel: Nivel
  grados: GradosHabilitados
  recomendacion: RecomendacionNino
  seleccion: JuegoElegido[]
  /** Juegos sueltos (hasta 10) o misión de Lex y Lumo (exactamente 3, S15b). */
  tipo: TipoTarea
  onAlternar: (juego: FichaJuego) => void
  onGrado: (juego: FichaJuego, grado: Grado) => void
}) {
  const [prendida, setPrendida] = useRecomendacionConsulta()
  const [anuncio, setAnuncio] = useState("")
  const motivo = motivoSinRecomendacion(recomendacion)
  const porFranja = prendida && recomendacion.estado === "disponible" ? recomendacion : null
  const lleno = !puedeAgregar(seleccion, tipo)

  const cambiar = (valor: boolean) => {
    setPrendida(valor)
    setAnuncio(valor ? "Juegos ordenados según la recomendación." : "Juegos agrupados por bloque.")
  }

  const tarjeta = (juego: FichaJuego, mostrarBloque: boolean) => {
    const elegido = seleccion.find((s) => s.juego === juego.codigo)
    return (
      <TarjetaJuegoElegible
        juego={juego}
        nivel={nivel}
        habilitado={gradoDe(grados, juego.codigo)}
        grado={elegido?.grado ?? null}
        deshabilitado={!elegido && lleno}
        mostrarBloque={mostrarBloque}
        onAlternar={() => onAlternar(juego)}
        onGrado={(g) => onGrado(juego, g)}
      />
    )
  }

  return (
    <div className="space-y-6">
      <div className="flex flex-col gap-3 rounded-3xl border border-border/80 bg-card px-5 py-4 shadow-suave sm:flex-row sm:items-center sm:justify-between">
        <p className="text-base">Tocá los juegos que querés asignar y elegí el grado de cada uno.</p>
        <div className="grid shrink-0 grid-cols-[auto_auto] items-center gap-x-4 gap-y-2 sm:max-w-72">
          <label htmlFor="switch-recomendacion-tarea" className="text-sm font-semibold text-muted-foreground">
            Recomendación
          </label>
          <div className="flex h-11 items-center">
            <SwitchRecomendacion
              id="switch-recomendacion-tarea"
              prendida={prendida}
              onCambiar={cambiar}
              deshabilitado={motivo !== null}
              idMotivo={motivo ? "motivo-recomendacion-tarea" : undefined}
            />
          </div>
          {motivo && (
            <p id="motivo-recomendacion-tarea" className="col-span-2 text-sm text-muted-foreground">
              {motivo}
            </p>
          )}
        </div>
      </div>
      <p className="sr-only" aria-live="polite">
        {anuncio}
      </p>
      {lleno && <MensajeAlerta tipo="info" texto={avisoTope(tipo)} />}

      <AnimatePresence mode="wait" initial={false}>
        <motion.div
          key={porFranja ? "franja" : "bloque"}
          initial={{ opacity: 0 }}
          animate={{ opacity: 1 }}
          exit={{ opacity: 0 }}
          transition={{ duration: 0.18 }}
        >
          {porFranja ? (
            <JuegosPorFranja
              grupos={juegosPorFranja(nivel, porFranja.franjas, { incluirSoloConsulta: false })}
              fechaEvaluacion={porFranja.test.fecha}
              nivelTitulo="h3"
              renderJuego={(juego) => tarjeta(juego, true)}
            />
          ) : (
            <CatalogoJuegos
              nivel={nivel}
              modo="profesional"
              grados={grados}
              hrefGrado={() => ""}
              incluirSoloConsulta={false}
              renderJuego={(juego) => tarjeta(juego, false)}
            />
          )}
        </motion.div>
      </AnimatePresence>
    </div>
  )
}

/**
 * Un juego para elegir: el botón (aria-pressed) con el dibujo, el nombre y
 * un tilde al elegirlo; debajo, el grado habilitado en casa como
 * referencia y, si está elegido, el grado de la tarea (1, 2 o 3, libre).
 */
function TarjetaJuegoElegible({
  juego,
  nivel,
  habilitado,
  grado,
  deshabilitado,
  mostrarBloque,
  onAlternar,
  onGrado,
}: {
  juego: FichaJuego
  nivel: Nivel
  habilitado: Grado
  grado: Grado | null
  deshabilitado: boolean
  mostrarBloque: boolean
  onAlternar: () => void
  onGrado: (g: Grado) => void
}) {
  const ficha = juego.niveles[nivel]
  if (!ficha) return null
  const color = COLOR_BLOQUE[ficha.bloque]
  const elegido = grado !== null

  return (
    <article
      aria-label={juego.nombre}
      className={cn(
        "flex h-full flex-col overflow-hidden rounded-[1.75rem] border-2 bg-card shadow-media transition-[border-color,box-shadow]",
        elegido ? "border-menta-fuerte ring-4 ring-menta/30" : "border-white",
      )}
    >
      <button
        type="button"
        aria-pressed={elegido}
        aria-disabled={deshabilitado || undefined}
        aria-describedby={deshabilitado ? "aviso-tope-tarea" : undefined}
        onClick={() => !deshabilitado && onAlternar()}
        className={cn(
          "flex w-full items-center gap-3 p-4 text-left outline-none foco-visible-adentro",
          deshabilitado ? "cursor-not-allowed opacity-60" : "hover:bg-muted/40",
        )}
      >
        <span className={cn("grid size-14 shrink-0 place-items-center rounded-2xl", color.suave)}>
          <Emoji char={juego.icono} className="size-10" />
        </span>
        <span className="min-w-0 flex-1 space-y-1">
          {mostrarBloque && (
            <span className={cn("block w-fit rounded-full px-2.5 py-0.5 text-xs font-semibold", color.chip)}>
              {BLOQUE_NOMBRES[ficha.bloque]}
            </span>
          )}
          <span className="block text-lg font-bold leading-snug text-foreground">{juego.nombre}</span>
        </span>
        <span
          aria-hidden="true"
          className={cn(
            "grid size-8 shrink-0 place-items-center rounded-full border-2",
            elegido ? "border-menta-fuerte bg-menta-fuerte text-white" : "border-border bg-white",
          )}
        >
          {elegido && <Check className="size-5" strokeWidth={3} />}
        </span>
      </button>
      <div className="mt-auto space-y-2 px-4 pb-4">
        <p className="flex items-center gap-1.5 text-sm text-muted-foreground">
          <Home className="size-4 shrink-0" aria-hidden="true" />
          Habilitado en casa: grado {habilitado}
        </p>
        {elegido && (
          <div role="group" aria-label={`Grado de ${juego.nombre} en la tarea`} className="grid grid-cols-3 gap-2">
            {GRADOS.map((g) => (
              <button
                key={g}
                type="button"
                aria-pressed={grado === g}
                aria-label={`Grado ${g}`}
                onClick={() => onGrado(g)}
                className={cn(
                  "min-h-11 rounded-2xl border-2 text-base font-bold outline-none transition-colors foco-visible",
                  grado === g ? "border-menta-fuerte bg-menta-fuerte text-white" : cn(color.borde, "bg-white", color.texto),
                )}
              >
                {g}
              </button>
            ))}
          </div>
        )}
      </div>
    </article>
  )
}

/**
 * Lista de lo elegido, en orden, con su grado y "Quitar". En una misión
 * (S15b) cada uno es "Desafío N" y se reordena con "Subir" y "Bajar".
 */
function ListaElegidos({
  seleccion,
  tipo,
  onQuitar,
  onMover,
}: {
  seleccion: JuegoElegido[]
  tipo: TipoTarea
  onQuitar: (j: JuegoElegido) => void
  onMover: (j: JuegoElegido, paso: -1 | 1) => void
}) {
  if (seleccion.length === 0) {
    return <p className="text-sm text-muted-foreground">Todavía no elegiste juegos.</p>
  }
  const mision = tipo === "mision"
  const boton =
    "flex min-h-11 min-w-11 items-center justify-center gap-1 rounded-full px-2 text-sm font-semibold text-foreground hover:bg-white disabled:opacity-40 disabled:hover:bg-transparent foco-visible"
  return (
    <ol className="space-y-2">
      {seleccion.map((s, i) => {
        const ficha = JUEGOS[s.juego]
        return (
          <li key={s.juego} className={cn("rounded-2xl bg-muted/60 p-2", mision ? "space-y-1" : "flex items-center gap-2")}>
            <div className="flex min-w-0 flex-1 items-center gap-2">
              <span className={cn("shrink-0 text-center text-sm font-bold text-muted-foreground", mision ? "w-auto" : "w-5")}>
                {mision ? `Desafío ${i + 1}` : i + 1}
              </span>
              <Emoji char={ficha.icono} className="size-7 shrink-0" />
              <span className="min-w-0 flex-1">
                <span className="block truncate text-sm font-semibold">{ficha.nombre}</span>
                <span className="text-xs text-muted-foreground">Grado {s.grado}</span>
              </span>
            </div>
            <div className={cn("flex shrink-0 items-center", mision && "justify-end")}>
              {mision && (
                <>
                  <button type="button" onClick={() => onMover(s, -1)} disabled={i === 0} aria-label={`Subir ${ficha.nombre}`} className={boton}>
                    <ArrowUp className="size-4" aria-hidden="true" />
                    Subir
                  </button>
                  <button
                    type="button"
                    onClick={() => onMover(s, 1)}
                    disabled={i === seleccion.length - 1}
                    aria-label={`Bajar ${ficha.nombre}`}
                    className={boton}
                  >
                    <ArrowDown className="size-4" aria-hidden="true" />
                    Bajar
                  </button>
                </>
              )}
              <button type="button" onClick={() => onQuitar(s)} aria-label={`Quitar ${ficha.nombre}`} className={cn(boton, "px-3")}>
                <X className="size-4" aria-hidden="true" />
                Quitar
              </button>
            </div>
          </li>
        )
      })}
    </ol>
  )
}

/**
 * Panel "Tu tarea": a la derecha y fijo en escritorio; en celular, una
 * barra abajo que se despliega. Dice "N de 10" (o "N de 3" en una misión).
 */
export function PanelTarea({
  seleccion,
  tipo,
  onQuitar,
  onMover,
}: {
  seleccion: JuegoElegido[]
  tipo: TipoTarea
  onQuitar: (j: JuegoElegido) => void
  onMover: (j: JuegoElegido, paso: -1 | 1) => void
}) {
  const [abierto, setAbierto] = useState(false)
  const barra = useRef<HTMLDivElement>(null)
  const lleno = !puedeAgregar(seleccion, tipo)

  // La barra fija de abajo no tapa lo que recibe el foco (WCAG 2.4.11): mientras se
  // ve, la página reserva su alto (más un margen) con scroll-padding-bottom. En
  // escritorio está oculta (alto 0) y no se reserva nada.
  useEffect(() => {
    const el = barra.current
    if (!el) return
    const raiz = document.documentElement
    const ajustar = () => {
      const alto = el.offsetHeight
      raiz.style.scrollPaddingBottom = alto > 0 ? `${alto + 16}px` : ""
    }
    ajustar()
    const observador = new ResizeObserver(ajustar)
    observador.observe(el)
    return () => {
      observador.disconnect()
      raiz.style.scrollPaddingBottom = ""
    }
  }, [])
  const contador = `${seleccion.length} de ${topeJuegos(tipo)}`
  const titulo = tipo === "mision" ? "Tu misión" : "Tu tarea"
  const lista = <ListaElegidos seleccion={seleccion} tipo={tipo} onQuitar={onQuitar} onMover={onMover} />

  return (
    <>
      {/* Escritorio */}
      <aside aria-labelledby="titulo-tu-tarea" className="hidden lg:block">
        <div className="vidrio-fuerte sticky top-24 space-y-3 rounded-3xl p-4">
          <div className="flex items-baseline justify-between gap-2">
            <h3 id="titulo-tu-tarea" className="text-lg font-bold">
              {titulo}
            </h3>
            <span className="text-sm font-semibold text-muted-foreground" aria-live="polite">
              {contador}
            </span>
          </div>
          {lleno && (
            <p id="aviso-tope-tarea" className="text-sm font-semibold text-foreground">
              {avisoTope(tipo)}
            </p>
          )}
          {lista}
        </div>
      </aside>

      {/* Celular y tableta */}
      <div ref={barra} className="fixed inset-x-0 bottom-0 z-40 px-3 pb-3 lg:hidden">
        <div className="mx-auto max-w-xl rounded-3xl border border-border/80 bg-card shadow-elevada">
          <button
            type="button"
            aria-expanded={abierto}
            aria-controls="lista-tu-tarea"
            onClick={() => setAbierto((a) => !a)}
            className="flex min-h-14 w-full items-center justify-between gap-3 rounded-3xl px-5 text-left foco-visible"
          >
            <span className="font-bold">
              {titulo} <span className="font-semibold text-muted-foreground">· {contador}</span>
            </span>
            <ChevronUp className={cn("size-5 transition-transform motion-reduce:transition-none", !abierto && "rotate-180")} aria-hidden="true" />
          </button>
          <div id="lista-tu-tarea" hidden={!abierto} className="max-h-[50vh] space-y-2 overflow-y-auto px-4 pb-4">
            {lleno && <p className="text-sm font-semibold">{avisoTope(tipo)}</p>}
            {lista}
          </div>
        </div>
      </div>
    </>
  )
}
