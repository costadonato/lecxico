"use client"

import { useCallback, useEffect, useReducer, useRef, useState, type ReactNode } from "react"
import Link from "next/link"
import { useRouter } from "next/navigation"
import { motion } from "motion/react"
import { ArrowLeft, Check, Home, Loader2, Play } from "lucide-react"
import { Button } from "@/components/ui/button"
import { Emoji } from "@/components/entrenamiento/dibujo"
import { COMPONENTES_JUEGO } from "@/components/entrenamiento/juegos"
import { MarcoJuego } from "@/components/entrenamiento/marco-juego"
import { FondoDecorado } from "@/components/fondo-decorado"
import { MensajeAlerta } from "@/components/mensaje-alerta"
import { RESORTE } from "@/components/motion/transiciones"
import { Personaje } from "@/components/personajes/personaje"
import { JUEGOS, type Grado, type Nivel } from "@/lib/entrenamiento/juegos"
import type { LetraEntrenamiento } from "@/lib/entrenamiento/partidas"
import {
  desafioJugable,
  estadoInicialMision,
  proximoSinJugar,
  quedaOtroDesafio,
  reducirMision,
  type DesafioMision,
  type EscenaMision,
  type HistoriaMision,
} from "@/lib/entrenamiento/misiones"
import { useSalidaDelTest, type TextosSalida } from "@/lib/test/use-salida-test"
import { cn } from "@/lib/utils"

export interface PropsReproductorMision {
  titulo: string
  historia: HistoriaMision
  /** Los 3 desafíos en orden; en una misión propia, con `jugado` según tareas_del_nino. */
  desafios: DesafioMision[]
  /**
   * true mientras se cargan los grados habilitados (misión genérica): los
   * desafíos todavía no tienen su grado y "¡Vamos!" y "¡A jugar!" quedan
   * deshabilitados con "Preparando…".
   */
  preparando?: boolean
  nivel: Nivel
  nino: { id: string; nombre: string; apellido: string }
  /** Preferencia de letra del niño (genérica, con switch). */
  letraInicial: LetraEntrenamiento
  /** Letra de la tarea (propia): fija y sin switch. */
  letraFija?: LetraEntrenamiento | null
  /** Grado habilitado en casa de cada desafío (para el marco). */
  habilitado: (juego: DesafioMision["juego"]) => Grado
  origen: "practica" | "tarea"
  /** Solo en la propia: la tarea, que también es el id de la misión. */
  tareaId?: string | null
  volverA: string
  etiquetaVolver: string
  /** Texto de la confirmación al salir a mitad de camino. */
  textoSalida: string
}

/**
 * Una misión de Lex y Lumo (S15b): intro → puente → desafío (× 3) → final,
 * con el título y el camino de 3 pasos arriba durante toda la misión. El
 * recorrido es el reductor `reducirMision` (lib/entrenamiento/misiones.ts):
 * los desafíos se juegan acá adentro, con MarcoJuego embebido, sin navegar.
 * Solo salen de la misión el botón del final y la salida confirmada. Nada
 * suena solo: cada globo tiene su botón para escucharlo. Las partidas se
 * guardan con la misión (genérica: un uuid nuevo cada vez que se empieza;
 * propia: el id de la tarea) y no desbloquean grados. El final no muestra
 * aciertos.
 */
export function ReproductorMision(props: PropsReproductorMision) {
  const { titulo, historia, nivel, nino, origen, tareaId, volverA, etiquetaVolver, preparando = false } = props
  const router = useRouter()
  const [estado, despachar] = useReducer(reducirMision, props.desafios, estadoInicialMision)
  const { etapa, hechos } = estado
  // Al entrar, el primer desafío sin jugar (en una propia que se retoma, el que falta).
  const [inicio] = useState(() => proximoSinJugar(props.desafios.map((d) => d.jugado)))
  const retoma = props.desafios.some((d) => d.jugado)
  const [misionId, setMisionId] = useState<string | null>(tareaId ?? null)
  const [letra, setLetra] = useState<LetraEntrenamiento>(props.letraInicial)

  const textos: TextosSalida = {
    titulo: "¿Salir de la misión?",
    descripcion: props.textoSalida,
    confirmar: "Salir",
    cancelar: "Seguir la misión",
  }
  const empezo = etapa.tipo !== "intro"
  const { salir, dialogo } = useSalidaDelTest(empezo && etapa.tipo !== "final", textos)
  const salirDeLaMision = useCallback(() => salir(volverA), [salir, volverA])

  const vamos = () => {
    if (preparando) return
    // Genérica: una misión nueva cada vez que se empieza (agrupa sus 3 partidas).
    if (!tareaId) setMisionId(crypto.randomUUID())
    despachar(retoma && inicio !== null ? { tipo: "retomar", desde: inicio } : { tipo: "empezar" })
  }

  // Al cambiar de escena, el foco va a su título y la región aria-live la anuncia.
  const titulo_ = useRef<HTMLHeadingElement>(null)
  useEffect(() => {
    if (etapa.tipo !== "jugando") titulo_.current?.focus()
  }, [etapa])

  const anuncio =
    etapa.tipo === "intro"
      ? titulo
      : etapa.tipo === "puente"
        ? `Desafío ${etapa.n + 1} de 3. ${historia.puentes[etapa.n].texto}`
        : etapa.tipo === "jugando"
          ? `Desafío ${etapa.n + 1} de 3: ${JUEGOS[props.desafios[etapa.n].juego]?.nombre ?? ""}`
          : `¡Misión cumplida! ${historia.cierre.texto}`

  const camino = (
    <CaminoMision
      titulo={titulo}
      desafios={props.desafios}
      hechos={hechos}
      actual={etapa.tipo === "puente" || etapa.tipo === "jugando" ? etapa.n : null}
    />
  )

  const desafio = etapa.tipo === "jugando" ? props.desafios[etapa.n] : null
  const jugable = !!desafio && desafioJugable(desafio, nivel) && !!COMPONENTES_JUEGO[desafio.juego]

  if (etapa.tipo === "jugando" && desafio && jugable && misionId) {
    return (
      <>
        <p className="sr-only" aria-live="polite">
          {anuncio}
        </p>
        <div className="fondo-nino px-3 pt-3 sm:px-4">{camino}</div>
        <MarcoJuego
          key={`${misionId}-${etapa.n}`}
          juego={desafio.juego}
          nivel={nivel}
          grado={desafio.grado}
          origen={origen}
          tareaId={tareaId}
          nino={nino}
          letraInicial={letra}
          letraFija={props.letraFija}
          onCambiarLetra={setLetra}
          habilitado={props.habilitado(desafio.juego)}
          volverA={volverA}
          modo="nino"
          mision={{
            id: misionId,
            textoSeguir: quedaOtroDesafio(estado) ? "Seguir la misión" : "Ver el final",
            alTerminar: () => despachar({ tipo: "terminoDesafio" }),
            alSalir: salirDeLaMision,
          }}
        />
        {dialogo}
      </>
    )
  }

  const botonPreparando = (
    <>
      <Loader2 className="size-6 animate-spin motion-reduce:animate-none" aria-hidden="true" />
      Preparando…
    </>
  )

  return (
    <div className="fondo-nino relative isolate flex min-h-screen flex-col">
      {etapa.tipo === "final" && <FondoDecorado variante="nino" />}
      <header className="sticky top-0 z-30 space-y-2 px-3 pt-3 sm:px-4">
        <div className="mx-auto flex min-h-14 max-w-5xl items-center justify-between gap-2 rounded-full border border-border/70 bg-card/85 py-1.5 pl-4 pr-2 shadow-media backdrop-blur-md">
          <span className="min-w-0 truncate text-base font-bold sm:text-lg">Misión de Lex y Lumo</span>
          {etapa.tipo !== "final" && (
            <button
              type="button"
              onClick={() => (empezo ? salirDeLaMision() : router.push(volverA))}
              className="flex h-11 shrink-0 items-center gap-1.5 rounded-full px-4 text-sm font-semibold text-foreground outline-none transition-colors hover:bg-muted focus-visible:ring-4 focus-visible:ring-ring/40"
            >
              <ArrowLeft className="size-4" aria-hidden="true" />
              Salir
            </button>
          )}
        </div>
        {camino}
      </header>

      <p className="sr-only" aria-live="polite">
        {anuncio}
      </p>

      <main className="container mx-auto flex w-full max-w-4xl flex-1 flex-col items-center justify-center gap-6 px-4 py-8 text-center">
        {etapa.tipo === "intro" && (
          <>
            <h1 ref={titulo_} tabIndex={-1} className="text-3xl font-bold text-foreground outline-none sm:text-4xl">
              {titulo}
            </h1>
            <Escena
              escena={
                retoma && inicio !== null ? { ...historia.intro, texto: `¡Seguimos con el desafío ${inicio + 1}!` } : historia.intro
              }
              acompanante
            />
            <BotonGrande onClick={vamos} deshabilitado={preparando} icono={<Play className="size-6 fill-current" aria-hidden="true" />}>
              {preparando ? botonPreparando : "¡Vamos!"}
            </BotonGrande>
          </>
        )}

        {etapa.tipo === "puente" && (
          <>
            <h1 ref={titulo_} tabIndex={-1} className="text-2xl font-bold text-foreground outline-none sm:text-3xl">
              Desafío {etapa.n + 1} de 3
            </h1>
            <Escena key={etapa.n} escena={historia.puentes[etapa.n]} />
            <BotonGrande
              onClick={() => !preparando && despachar({ tipo: "aJugar" })}
              deshabilitado={preparando}
              icono={preparando ? null : <Emoji char={JUEGOS[props.desafios[etapa.n].juego]?.icono ?? "🎮"} className="size-7" />}
            >
              {preparando ? botonPreparando : "¡A jugar!"}
            </BotonGrande>
          </>
        )}

        {/* Un desafío que no se puede abrir: aviso dentro de la misión, sin redirigir en silencio. */}
        {etapa.tipo === "jugando" && !(desafio && jugable && misionId) && (
          <>
            <h1 ref={titulo_} tabIndex={-1} className="text-2xl font-bold text-foreground outline-none sm:text-3xl">
              Desafío {etapa.n + 1} de 3
            </h1>
            <div className="w-full max-w-md space-y-4">
              <MensajeAlerta tipo="error" texto="No pudimos abrir este desafío." />
              <Button size="lg" variant="outline" onClick={salirDeLaMision} className="min-h-12 rounded-full px-8">
                <ArrowLeft className="mr-2 size-5" aria-hidden="true" />
                Volver
              </Button>
            </div>
          </>
        )}

        {etapa.tipo === "final" && (
          <>
            <h1 ref={titulo_} tabIndex={-1} className="text-3xl font-bold text-foreground outline-none sm:text-4xl">
              ¡Misión cumplida!
            </h1>
            <div className="flex flex-col items-center gap-4 sm:flex-row sm:items-end">
              <Escena escena={historia.cierre} animacion="saltar" />
              <div aria-hidden="true">
                {historia.cierre.personaje === "lex" ? (
                  <Personaje personaje="lumo" pose="festejando" animacion="saltar" decorativo retraso={0.2} claseImagen="w-24 sm:w-32" />
                ) : (
                  <Personaje personaje="lex" pose="festejando" animacion="saltar" decorativo retraso={0.2} claseImagen="w-24 sm:w-32" />
                )}
              </div>
            </div>
            <Button asChild size="lg" className="min-h-14 rounded-full px-8 text-lg">
              <Link href={volverA}>
                <Home className="mr-2 size-5" aria-hidden="true" />
                {etiquetaVolver}
              </Link>
            </Button>
          </>
        )}
      </main>
      {dialogo}
    </div>
  )
}

/** El personaje de una escena con su globo y el botón para escucharlo. Con `acompanante`, el otro personaje al lado. */
function Escena({
  escena,
  acompanante = false,
  animacion = "flotar",
}: {
  escena: EscenaMision
  acompanante?: boolean
  animacion?: "flotar" | "saltar"
}) {
  const comun = {
    animacion,
    mensaje: escena.texto,
    ladoGlobo: "derecha" as const,
    conVoz: true,
    prioridad: true,
    claseImagen: "w-28 sm:w-40",
    claseGlobo: "text-lg sm:text-xl max-w-[15rem] sm:max-w-md",
  }
  return (
    <motion.div
      initial={{ opacity: 0, y: 12 }}
      animate={{ opacity: 1, y: 0 }}
      transition={RESORTE}
      className="flex w-full flex-col items-center gap-4 rounded-[2rem] border-2 border-white bg-card/85 px-4 py-6 shadow-media sm:flex-row sm:justify-center sm:px-8"
    >
      {acompanante && (
        <div aria-hidden="true" className="order-last sm:order-first">
          {escena.personaje === "lex" ? (
            <Personaje personaje="lumo" pose="holograma" animacion="flotarSuave" decorativo claseImagen="w-20 sm:w-28" />
          ) : (
            <Personaje personaje="lex" pose="volando" animacion="flotarSuave" decorativo claseImagen="w-20 sm:w-28" />
          )}
        </div>
      )}
      {escena.personaje === "lex" ? (
        <Personaje personaje="lex" pose={escena.pose} {...comun} />
      ) : (
        <Personaje personaje="lumo" pose={escena.pose} {...comun} />
      )}
    </motion.div>
  )
}

function BotonGrande({
  onClick,
  icono,
  deshabilitado = false,
  children,
}: {
  onClick: () => void
  icono: ReactNode
  deshabilitado?: boolean
  children: ReactNode
}) {
  return (
    <motion.button
      type="button"
      onClick={onClick}
      disabled={deshabilitado}
      aria-busy={deshabilitado || undefined}
      whileHover={deshabilitado ? undefined : { scale: 1.03 }}
      whileTap={deshabilitado ? undefined : { scale: 0.97 }}
      className="flex min-h-16 disabled:cursor-wait disabled:opacity-70 w-full max-w-sm items-center justify-center gap-3 rounded-full bg-primary px-8 text-xl font-bold text-primary-foreground shadow-boton outline-none focus-visible:ring-4 focus-visible:ring-ring/50 sm:w-auto"
    >
      {icono}
      {children}
    </motion.button>
  )
}

/** El título y el camino de 3 pasos: el actual con aria-current="step" y los hechos con tilde. */
export function CaminoMision({
  titulo,
  desafios,
  hechos,
  actual,
}: {
  titulo: string
  desafios: DesafioMision[]
  hechos: boolean[]
  actual: number | null
}) {
  return (
    <nav aria-label={`Camino de la misión: ${titulo}`} className="mx-auto w-full max-w-5xl">
      <p className="sr-only">{titulo}</p>
      <ol className="flex items-center justify-center gap-1.5 sm:gap-3">
        {desafios.map((d, i) => {
          const hecho = hechos[i]
          const esActual = actual === i
          return (
            <li key={d.orden} aria-current={esActual ? "step" : undefined} className="flex items-center gap-1.5 sm:gap-3">
              {i > 0 && <span aria-hidden="true" className={cn("h-1 w-4 rounded-full sm:w-10", hechos[i - 1] ? "bg-menta" : "bg-border")} />}
              <span
                className={cn(
                  "flex items-center gap-2 rounded-full border-2 bg-card py-1 pl-1 pr-3 text-sm font-semibold shadow-suave",
                  esActual ? "border-lavanda-fuerte text-lavanda-fuerte" : hecho ? "border-menta text-menta-fuerte" : "border-white text-muted-foreground",
                )}
              >
                <span className="relative grid size-9 place-items-center rounded-full bg-white">
                  <Emoji char={JUEGOS[d.juego].icono} className="size-7" />
                  {hecho && (
                    <span aria-hidden="true" className="absolute -bottom-1 -right-1 grid size-5 place-items-center rounded-full bg-menta-fuerte text-white">
                      <Check className="size-3.5" strokeWidth={3} />
                    </span>
                  )}
                </span>
                <span>
                  <span className="max-sm:sr-only">Desafío </span>
                  {d.orden}
                  <span className="sr-only">
                    : {JUEGOS[d.juego].nombre}
                    {hecho ? " (hecho)" : ""}
                  </span>
                </span>
              </span>
            </li>
          )
        })}
      </ol>
    </nav>
  )
}
