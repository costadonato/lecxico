"use client"

import { useCallback, useMemo, useState } from "react"
import Link from "next/link"
import { motion } from "motion/react"
import { ArrowLeft, ArrowRight, Home, Play, RotateCcw, Star } from "lucide-react"
import { Button } from "@/components/ui/button"
import { BotonEscuchar } from "@/components/entrenamiento/boton-escuchar"
import { COLOR_BLOQUE } from "@/components/entrenamiento/colores-bloque"
import { Emoji } from "@/components/entrenamiento/dibujo"
import { COMPONENTES_JUEGO } from "@/components/entrenamiento/juegos"
import type { EventoRonda, ResultadoJuego } from "@/components/entrenamiento/juegos/tipos"
import { AreaLetra, ProveedorLetra, useLetra } from "@/components/entrenamiento/proveedor-letra"
import { SwitchLetra } from "@/components/entrenamiento/switch-letra"
import { FondoDecorado } from "@/components/fondo-decorado"
import { MensajeAlerta } from "@/components/mensaje-alerta"
import { BarraPorcentaje } from "@/components/motion/barra-porcentaje"
import { NumeroAnimado } from "@/components/motion/numero-animado"
import { RESORTE } from "@/components/motion/transiciones"
import { Personaje } from "@/components/personajes/personaje"
import { TestBandaNino } from "@/components/test-banda-nino"
import { createClient } from "@/lib/supabase/client"
import {
  JUEGOS,
  consignaDe,
  porcentaje,
  unidadProgresoDe,
  type CodigoJuego,
  type Grado,
  type Nivel,
  type Origen,
} from "@/lib/entrenamiento/juegos"
import { LIMITES_OJO_LINCE, LIMITE_OJO_LINCE_DEFECTO, limiteOjoLince, textoLimite } from "@/lib/entrenamiento/ojo-lince"
import { armarPartida, type ItemPartida } from "@/lib/entrenamiento/partida"
import { guardarPartida, type LetraEntrenamiento, type PartidaGuardada } from "@/lib/entrenamiento/partidas"
import {
  ORIGEN_LABEL,
  fraseDe,
  fraseFinal,
  juegoConPersonaje,
  textoProgreso,
  textoReintento,
  type FinalPartida,
  type Momento,
} from "@/lib/entrenamiento/presentacion"
import { estiloNivel } from "@/lib/niveles"
import { formatearTiempo } from "@/lib/test/denominacion"
import { useSalidaDelTest, type TextosSalida } from "@/lib/test/use-salida-test"
import { BLOQUE_NOMBRES, type EtapaEscolar } from "@/lib/test/bloques"
import { cn } from "@/lib/utils"

type Fase = "consigna" | "jugando" | "guardando" | "error" | "final"

const TEXTOS_SALIDA: TextosSalida = {
  titulo: "¿Salir de la partida?",
  descripcion: "La partida se descarta y no queda registrada.",
  confirmar: "Salir",
  cancelar: "Seguir jugando",
}

const POSE: Record<Momento, "explicando" | "pensando" | "festejando" | "alentando"> = {
  consigna: "explicando",
  lectura: "pensando",
  pensando: "pensando",
  acierto: "festejando",
  reintento: "alentando",
  respuesta: "alentando",
  final: "festejando",
}

export interface PropsMarcoJuego {
  juego: CodigoJuego
  nivel: Nivel
  grado: Grado
  origen: Origen
  nino: { id: string; nombre: string; apellido: string }
  letraInicial: LetraEntrenamiento
  /** Grado habilitado en casa antes de esta partida. */
  habilitado: Grado
  /** Solo con origen "tarea". */
  tareaId?: string | null
  /** Destino de "Salir" y de "Volver al entrenamiento". */
  volverA: string
  /** Quién tiene la sesión: el niño (con el tutor) o el profesional (en consulta). */
  modo: "nino" | "profesional"
  /**
   * Letra de la tarea (S15a): la partida se juega con esa letra, sin el
   * switch "A a" y sin cambiar la preferencia guardada del niño.
   */
  letraFija?: LetraEntrenamiento | null
  /** Texto del botón para volver en el final del niño (por defecto, "Volver al entrenamiento"). */
  etiquetaVolver?: string
  /**
   * El juego es un desafío de una misión de Lex y Lumo (S15b): la partida
   * se guarda con `id` como misión (no desbloquea), "Salir" llama a
   * `alSalir` (la misión pide su propia confirmación) y el final del niño
   * muestra un solo botón, `textoSeguir`, que llama a `alTerminar`.
   */
  mision?: { id: string; textoSeguir: string; alTerminar: () => void; alSalir: () => void } | null
  /** Avisa cuando cambia la letra con el switch "A a". */
  onCambiarLetra?: (letra: LetraEntrenamiento) => void
  /**
   * Modo prueba del profesional (sin niño, lib/prueba.ts): no se llama a
   * guardarPartida (el final se arma con el resultado calculado en el
   * cliente, sin desbloqueo ni avisos de grado), el switch "A a" no guarda
   * y la banda dice "Entrenamiento de prueba · <etapa>" con el chip gris.
   */
  prueba?: boolean
  /** Etapa elegida en el modo prueba, para la banda. */
  etapaPrueba?: EtapaEscolar | null
}

/** Datos de la misión dentro del marco. */
export type MisionEnMarco = NonNullable<PropsMarcoJuego["mision"]>

/**
 * Marco común de los juegos del entrenamiento: consigna → jugando → final.
 * Encabezado en píldora, barra de progreso, el personaje del juego que
 * responde a cada intento, el guardado de la partida y las pantallas
 * finales (el niño nunca ve aciertos ni porcentajes; el profesional, sí).
 * La mecánica de cada juego vive en components/entrenamiento/juegos/.
 */
export function MarcoJuego(props: PropsMarcoJuego) {
  return (
    <ProveedorLetra
      ninoId={props.nino.id}
      inicial={props.letraInicial}
      fija={props.letraFija}
      sinGuardar={props.prueba}
      alCambiar={props.onCambiarLetra}
    >
      <MarcoInterno {...props} />
    </ProveedorLetra>
  )
}

function MarcoInterno({
  juego,
  nivel,
  grado,
  origen,
  nino,
  habilitado: habilitadoInicial,
  tareaId,
  volverA,
  modo,
  letraFija,
  etiquetaVolver = "Volver al entrenamiento",
  mision,
  prueba = false,
  etapaPrueba,
}: PropsMarcoJuego) {
  const ficha = JUEGOS[juego]
  const nivelFicha = ficha.niveles[nivel]!
  const color = COLOR_BLOQUE[nivelFicha.bloque]
  const Juego = COMPONENTES_JUEGO[juego]
  const { letra } = useLetra()

  const [fase, setFase] = useState<Fase>("consigna")
  const [partida, setPartida] = useState<{ n: number; items: ItemPartida[] }>({ n: 0, items: [] })
  const [ronda, setRonda] = useState(0)
  const [momento, setMomento] = useState<Momento>("consigna")
  const [variacion, setVariacion] = useState(0)
  const [resultado, setResultado] = useState<ResultadoJuego | null>(null)
  const [guardada, setGuardada] = useState<PartidaGuardada | null>(null)
  const [habilitado, setHabilitado] = useState<Grado>(habilitadoInicial)
  const [desbloqueado, setDesbloqueado] = useState<Grado | null>(null)
  const [error, setError] = useState<string | null>(null)
  // Ojo de lince, grado 3: el límite que elige el profesional en consulta (en práctica y tareas, 60 s).
  const [limiteElegido, setLimiteElegido] = useState(LIMITE_OJO_LINCE_DEFECTO)
  const limiteSegundos = juego === "ojo_lince" ? limiteOjoLince(grado, origen, limiteElegido) : null

  const enCurso = fase === "jugando" || fase === "guardando" || fase === "error"
  // En una misión, la salida (y su confirmación) la maneja la misión.
  const { salir, dialogo } = useSalidaDelTest(enCurso && !mision, TEXTOS_SALIDA)

  // Sin contenido (banco vacío o generador que no pudo armar la partida) no se puede comenzar.
  const sinContenido = useMemo(() => !Juego || armarPartida(juego, nivel, grado).length === 0, [Juego, juego, nivel, grado])

  const empezar = useCallback(() => {
    const items = armarPartida(juego, nivel, grado)
    setPartida((p) => ({ n: p.n + 1, items }))
    setRonda(0)
    setMomento("pensando")
    setVariacion((v) => v + 1)
    setResultado(null)
    setGuardada(null)
    setDesbloqueado(null)
    setError(null)
    setFase("jugando")
  }, [juego, nivel, grado])

  const guardar = useCallback(
    async (res: ResultadoJuego) => {
      setError(null)
      // Modo prueba: no se guarda nada; el final usa el resultado del cliente, sin desbloqueo.
      if (prueba) {
        setDesbloqueado(null)
        setMomento("final")
        setFase("final")
        return
      }
      setFase("guardando")
      // La 0008 exige el tiempo y los errores juntos, o ninguno.
      const conTiempo = res.tiempoMs != null && res.errores != null
      try {
        const g = await guardarPartida(createClient(), {
          ninoId: nino.id,
          juego,
          grado,
          origen,
          correctas: res.correctas,
          total: res.total,
          detalle: res.detalle,
          tareaId,
          tiempoMs: conTiempo ? res.tiempoMs : null,
          errores: conTiempo ? res.errores : null,
          misionId: mision?.id ?? null,
        })
        setGuardada(g)
        // Una misión no desbloquea: no se muestra el premio.
        setDesbloqueado(!mision && g.gradoHabilitado > habilitado ? g.gradoHabilitado : null)
        setHabilitado((h) => (g.gradoHabilitado > h ? g.gradoHabilitado : h))
        setMomento("final")
        setFase("final")
      } catch (e) {
        setError(e instanceof Error ? e.message : "No se pudo guardar la partida. Probá de nuevo.")
        setFase("error")
      }
    },
    [nino.id, juego, grado, origen, tareaId, habilitado, mision, prueba],
  )

  const alEvento = useCallback(
    (e: EventoRonda) => {
      setVariacion((v) => v + 1)
      if (e.tipo === "respuesta") {
        setMomento(e.fase)
      } else if (e.tipo === "siguiente") {
        setRonda(e.ronda)
        setMomento("pensando")
      } else if (e.tipo === "momento") {
        setMomento(e.momento)
      } else {
        setResultado(e.resultado)
        void guardar(e.resultado)
      }
    },
    [guardar],
  )

  // Al terminar, la frase (y la pose del niño) dependen del porcentaje de la partida.
  const final = useMemo(() => (resultado ? fraseFinal(porcentaje(resultado.correctas, resultado.total)) : null), [resultado])
  const frase = momento === "final" ? (final?.frase ?? "") : fraseDe(momento, variacion)

  return (
    <div className="fondo-nino relative isolate flex min-h-screen flex-col">
      {fase === "final" && <FondoDecorado variante="nino" />}

      {/* Encabezado en píldora */}
      <header className="sticky top-0 z-30 shrink-0 px-3 pt-3 sm:px-4">
        <div className="mx-auto flex min-h-16 max-w-6xl items-center justify-between gap-2 rounded-full border border-border/70 bg-card/85 py-1.5 pl-2 pr-2 shadow-media backdrop-blur-md sm:gap-3">
          <div className="flex min-w-0 items-center gap-2 sm:gap-3">
            {/* A 320 px el nombre entra entero en dos líneas (1.4.10): letra más chica en pantallas
                angostas y, por debajo de 360 px, sin el ícono, que es decorativo. */}
            <span className={cn("grid size-12 shrink-0 place-items-center rounded-full max-[359px]:hidden", color.suave)}>
              <Emoji char={ficha.icono} className="size-8" />
            </span>
            <h1 className="min-w-0 line-clamp-2 text-sm font-bold leading-snug text-foreground sm:text-lg">{ficha.nombre}</h1>
            <div className="hidden items-center gap-1.5 md:flex">
              <Chips bloque={modo === "profesional" ? BLOQUE_NOMBRES[nivelFicha.bloque] : null} claseBloque={color.chip} grado={grado} origen={origen} enMision={Boolean(mision)} enPrueba={prueba} />
            </div>
          </div>
          <div className="flex shrink-0 items-center gap-1.5 sm:gap-2">
            {!letraFija && <SwitchLetra />}
            <button
              type="button"
              onClick={() => (mision ? mision.alSalir() : salir(volverA))}
              className="flex h-11 shrink-0 items-center gap-1.5 rounded-full px-3 text-sm font-semibold text-foreground outline-none transition-colors duration-200 hover:bg-muted sm:px-4 foco-visible"
            >
              <ArrowLeft className="size-4" aria-hidden="true" />
              Salir
            </button>
          </div>
        </div>
        <div className="mt-2 flex flex-wrap justify-center gap-1.5 md:hidden">
          <Chips bloque={modo === "profesional" ? BLOQUE_NOMBRES[nivelFicha.bloque] : null} claseBloque={color.chip} grado={grado} origen={origen} enMision={Boolean(mision)} enPrueba={prueba} />
        </div>
      </header>

      {modo === "profesional" && (
        <TestBandaNino
          nino={nino}
          nivel={nivel}
          prefijo={prueba ? "Entrenamiento de prueba" : "Entrenamiento de"}
          prueba={prueba ? etapaPrueba : null}
        />
      )}

      <AreaLetra as="main" className="container mx-auto flex w-full max-w-6xl flex-1 flex-col px-4 pb-12 pt-4 sm:pt-6">
        {/* El lector de pantalla escucha las frases del personaje (las imágenes son decorativas). */}
        <p className="sr-only" aria-live="polite">
          {(fase === "jugando" && juegoConPersonaje(juego)) || fase === "final" ? frase : ""}
        </p>

        {fase === "consigna" && (
          <Consigna
            juego={juego}
            nivel={nivel}
            grado={grado}
            origen={origen}
            modo={modo}
            frase={frase}
            sinItems={sinContenido}
            onComenzar={empezar}
            limiteSegundos={limiteSegundos}
            onCambiarLimite={modo === "profesional" && origen === "consulta" ? setLimiteElegido : undefined}
          />
        )}

        {fase === "jugando" && Juego && (
          <>
            <BarraProgresoJuego
              actual={ronda}
              total={partida.items.length}
              unidad={unidadProgresoDe(nivelFicha, grado)}
              claseColor={color.zona}
            />
            <div
              className={cn(
                "mx-auto grid w-full max-w-5xl gap-4",
                juegoConPersonaje(juego) && "lg:grid-cols-[15rem_1fr] lg:items-start lg:gap-8",
              )}
            >
              {/* Nombrá rápido va sin personaje: la cuadrícula no debe tener distracciones. */}
              {juegoConPersonaje(juego) && <PersonajeJuego personaje={ficha.personaje} momento={momento} frase={frase} />}
              <section
                aria-label={ficha.nombre}
                className="relative min-w-0 rounded-[2rem] border-2 border-white bg-card/90 p-4 shadow-media sm:p-8"
              >
                <Juego
                  key={partida.n}
                  nivel={nivel}
                  grado={grado}
                  items={partida.items}
                  onRonda={alEvento}
                  letra={letra}
                  origen={origen}
                  modo={modo}
                  limiteSegundos={limiteSegundos}
                />
              </section>
            </div>
          </>
        )}

        {(fase === "guardando" || fase === "error") && (
          <div className="flex flex-1 flex-col items-center justify-center gap-6 py-10 text-center">
            <div aria-hidden="true">
              <Personaje personaje={ficha.personaje} pose="pensando" animacion="respirar" claseImagen="w-28 sm:w-36" decorativo />
            </div>
            {fase === "guardando" ? (
              <p role="status" className="text-xl font-semibold text-muted-foreground">
                Guardando…
              </p>
            ) : (
              <div className="w-full max-w-md space-y-4">
                <MensajeAlerta tipo="error" texto={error ?? "No se pudo guardar la partida."} />
                <Button size="lg" onClick={() => resultado && guardar(resultado)} className="min-h-12">
                  <RotateCcw className="mr-2 size-5" aria-hidden="true" />
                  Reintentar
                </Button>
              </div>
            )}
          </div>
        )}

        {fase === "final" && (guardada || prueba) && resultado && final && (
          modo === "nino" ? (
            <FinalNino
              personaje={ficha.personaje}
              final={final}
              desbloqueado={desbloqueado}
              puedeRepetir={origen !== "tarea" && !mision}
              onOtraVez={empezar}
              volverA={volverA}
              etiquetaVolver={etiquetaVolver}
              seguir={mision ? { texto: mision.textoSeguir, onClick: mision.alTerminar } : null}
            />
          ) : (
            <FinalProfesional
              juego={juego}
              textoReintento={textoReintento(juego, origen)}
              resultado={resultado}
              habilitado={habilitado}
              desbloqueado={desbloqueado}
              soloConsulta={ficha.soloConsulta}
              prueba={prueba}
              onOtraVez={empezar}
              volverA={volverA}
            />
          )
        )}
      </AreaLetra>
      {dialogo}
    </div>
  )
}

/* ------------------------------------------------------------------ */
/*  Piezas                                                              */
/* ------------------------------------------------------------------ */
/** Chips del encabezado. `bloque` es null cuando juega el niño: no ve nombres de bloque. */
function Chips({
  bloque,
  claseBloque,
  grado,
  origen,
  enMision = false,
  enPrueba = false,
}: {
  bloque: string | null
  claseBloque: string
  grado: Grado
  origen: Origen
  enMision?: boolean
  enPrueba?: boolean
}) {
  const chip = "inline-flex items-center rounded-full px-2.5 py-0.5 text-xs font-semibold whitespace-nowrap"
  return (
    <>
      {bloque && <span className={cn(chip, claseBloque)}>{bloque}</span>}
      <span className={cn(chip, "bg-sol-suave text-sol-fuerte")}>Grado {grado}</span>
      <span className={cn(chip, "bg-muted text-muted-foreground")}>{enPrueba ? "Prueba" : enMision ? "Misión" : ORIGEN_LABEL[origen]}</span>
    </>
  )
}

function BarraProgresoJuego({ actual, total, unidad, claseColor }: { actual: number; total: number; unidad: string; claseColor: string }) {
  const texto = textoProgreso(unidad, actual, total)
  return (
    <div className="mx-auto mb-4 w-full max-w-3xl sm:mb-6">
      <p className="mb-2 text-center text-base font-bold text-foreground sm:text-lg">{texto}</p>
      <div
        role="progressbar"
        aria-label="Progreso de la partida"
        aria-valuemin={1}
        aria-valuemax={total}
        aria-valuenow={Math.min(actual + 1, total)}
        aria-valuetext={texto}
        className="flex gap-1.5"
      >
        {Array.from({ length: total }, (_, i) => (
          <span key={i} className="relative h-3.5 flex-1 overflow-hidden rounded-full bg-border/70">
            <motion.span
              className={cn("absolute inset-0 rounded-full", i === actual ? "bg-sol" : claseColor)}
              initial={false}
              animate={{ opacity: i <= actual ? 1 : 0 }}
              transition={{ duration: 0.3 }}
            />
          </span>
        ))}
      </div>
    </div>
  )
}

/**
 * El personaje del juego con su globo. En celular va chico, arriba del
 * área de juego; en escritorio, al costado y más grande. Es decorativo: la
 * frase la lee el lector de pantalla por la región aria-live del marco.
 *
 * Cambia de pose en cada intento, y las imágenes tienen proporciones muy
 * distintas (Lumo pensando es angosto y alto; festejando, ancho y bajo).
 * Por eso se escala por la cara (`tamanoCara`, en la variable --cara) dentro
 * de una caja fija con los pies abajo: el personaje y el globo no saltan.
 * La caja entra la pose más ancha (2,5 caras) y la más alta (3,25 caras).
 */
function PersonajeJuego({ personaje, momento, frase }: { personaje: "lex" | "lumo"; momento: Momento; frase: string }) {
  const pose = POSE[momento]
  const animacion = momento === "acierto" || momento === "final" ? "saltar" : "flotarSuave"
  return (
    <div aria-hidden="true" className="lg:pt-6">
      <div className="lg:hidden">
        <Personaje
          key={`chico-${pose}`}
          personaje={personaje}
          pose={pose}
          animacion={animacion}
          mensaje={frase}
          ladoGlobo="derecha"
          decorativo
          sombra={false}
          tamanoCara="var(--cara)"
          claseImagen="h-20 w-16 [--cara:1.5rem] sm:h-28 sm:w-20 sm:[--cara:2rem]"
          claseGlobo="px-4 py-2.5 text-base max-w-[15rem]"
        />
      </div>
      <div className="sticky top-28 hidden lg:block">
        <Personaje
          key={`grande-${pose}`}
          personaje={personaje}
          pose={pose}
          animacion={animacion}
          mensaje={frase}
          ladoGlobo="arriba"
          decorativo
          tamanoCara="var(--cara)"
          claseImagen="h-64 w-48 [--cara:4.75rem]"
          claseGlobo="text-lg"
        />
      </div>
    </div>
  )
}

function Consigna({
  juego,
  nivel,
  grado,
  origen,
  modo,
  frase,
  sinItems,
  onComenzar,
  limiteSegundos,
  onCambiarLimite,
}: {
  juego: CodigoJuego
  nivel: Nivel
  grado: Grado
  origen: Origen
  modo: "nino" | "profesional"
  frase: string
  sinItems: boolean
  onComenzar: () => void
  /** Ojo de lince, grado 3: límite de cada cuadrícula, en segundos (null si no tiene). */
  limiteSegundos: number | null
  /** Solo en consulta: el profesional elige el límite. */
  onCambiarLimite?: (segundos: number) => void
}) {
  const ficha = JUEGOS[juego]
  const nivelFicha = ficha.niveles[nivel]!
  const color = COLOR_BLOQUE[nivelFicha.bloque]
  const consignaBase = consignaDe(nivelFicha, origen, grado)
  const consigna = limiteSegundos ? `${consignaBase} Tenés ${textoLimite(limiteSegundos)} en cada cuadrícula.` : consignaBase

  return (
    // m-auto en el main (flex en columna): personaje y tarjeta juntos y centrados en los dos ejes.
    <section
      aria-labelledby="titulo-consigna"
      className="m-auto flex w-full max-w-[56rem] flex-col items-center gap-5 py-4 md:flex-row md:gap-8"
    >
      <div aria-hidden="true" className="flex shrink-0 justify-center">
        <Personaje
          personaje={ficha.personaje}
          pose="explicando"
          animacion="flotar"
          mensaje={frase}
          ladoGlobo="derecha"
          decorativo
          prioridad
          claseImagen="w-24 sm:w-32 md:w-44"
          claseGlobo="text-base sm:text-lg max-w-[14rem] md:hidden"
        />
      </div>
      <motion.div
        initial={{ opacity: 0, y: 16 }}
        animate={{ opacity: 1, y: 0 }}
        transition={RESORTE}
        className="relative w-full min-w-0 overflow-hidden rounded-[2rem] border-2 border-white bg-card shadow-elevada md:flex-1"
      >
        <div className={cn("flex items-center gap-4 px-6 py-5 sm:px-8", color.suave)}>
          <span className="grid size-16 shrink-0 place-items-center rounded-2xl bg-white shadow-suave sm:size-20">
            <Emoji char={ficha.icono} className="size-12 sm:size-14" />
          </span>
          <h2 id="titulo-consigna" className={cn("text-2xl font-bold sm:text-3xl", color.texto)}>
            ¿Cómo se juega?
          </h2>
        </div>
        <div className="space-y-6 px-6 py-6 sm:px-8 sm:py-8">
          <p className="text-xl font-medium leading-relaxed text-foreground sm:text-2xl">{consigna}</p>
          <BotonEscuchar texto={consigna} etiqueta="Escuchar la consigna" tamano="chico" velocidad={0.9} />
          {modo === "profesional" && (
            <p className="rounded-2xl border border-border/80 bg-muted/60 px-4 py-3 text-base normal-case">
              <span className="font-bold">En el grado {grado}: </span>
              {nivelFicha.grados[grado]}.
              {nivelFicha.notaProfesional && <span className="mt-1 block text-sm text-muted-foreground">{nivelFicha.notaProfesional}</span>}
            </p>
          )}
          {limiteSegundos !== null && onCambiarLimite && (
            <SelectorLimite valor={limiteSegundos} onCambiar={onCambiarLimite} />
          )}
          {sinItems ? (
            <MensajeAlerta tipo="info" texto="Este grado todavía no tiene contenido para jugar." />
          ) : (
            <motion.button
              type="button"
              onClick={onComenzar}
              whileHover={{ scale: 1.03 }}
              whileTap={{ scale: 0.97 }}
              className="flex min-h-16 w-full items-center justify-center gap-3 rounded-full bg-primary px-8 text-xl font-bold text-primary-foreground shadow-boton outline-none sm:w-auto foco-visible"
            >
              <Play className="size-6 fill-current" aria-hidden="true" />
              Comenzar
            </motion.button>
          )}
        </div>
      </motion.div>
    </section>
  )
}

/**
 * Ojo de lince, grado 3, en consulta: el profesional elige el límite de
 * cada cuadrícula (30, 45, 60, 90 o 120 segundos; 60 por defecto). Son
 * botones de radio nativos dentro de un fieldset: se manejan con Tab y
 * las flechas, y el lector de pantalla lee la leyenda y la opción.
 */
function SelectorLimite({ valor, onCambiar }: { valor: number; onCambiar: (segundos: number) => void }) {
  return (
    <fieldset className="rounded-2xl border border-border/80 bg-muted/60 px-4 py-3 normal-case">
      <legend className="px-1 text-base font-bold text-foreground">Tiempo para cada cuadrícula</legend>
      <div className="mt-1 flex flex-wrap gap-2">
        {LIMITES_OJO_LINCE.map((s) => (
          <label
            key={s}
            className={cn(
              "relative inline-flex min-h-11 cursor-pointer items-center rounded-full border-2 px-4 text-base font-semibold transition-colors duration-200 foco-contenido",
              s === valor ? "border-celeste-fuerte bg-celeste-fuerte text-white" : "border-border bg-card text-foreground hover:bg-celeste-suave",
            )}
          >
            <input
              type="radio"
              name="limite-ojo-lince"
              value={s}
              checked={s === valor}
              onChange={() => onCambiar(s)}
              aria-label={`${s} segundos`}
              className="sr-only"
            />
            {s} s
          </label>
        ))}
      </div>
      <p className="mt-2 text-sm text-muted-foreground">En práctica en casa y en tareas, el límite es de 60 segundos.</p>
    </fieldset>
  )
}

/**
 * Pantalla final del niño: el personaje con la frase según el resultado
 * (fraseFinal), sin números, y el premio si desbloqueó un grado.
 */
function FinalNino({
  personaje,
  final,
  desbloqueado,
  puedeRepetir,
  onOtraVez,
  volverA,
  etiquetaVolver,
  seguir,
}: {
  personaje: "lex" | "lumo"
  final: FinalPartida
  desbloqueado: Grado | null
  puedeRepetir: boolean
  onOtraVez: () => void
  volverA: string
  etiquetaVolver: string
  /** En una misión: "Seguir la misión" o "Ver el final", en lugar de volver. */
  seguir?: { texto: string; onClick: () => void } | null
}) {
  return (
    <section aria-labelledby="titulo-final" className="relative flex flex-1 flex-col items-center justify-center gap-8 py-8 text-center">
      <h2 id="titulo-final" className="sr-only">
        ¡Terminaste!
      </h2>
      <div aria-hidden="true">
        <Personaje
          personaje={personaje}
          pose={final.pose}
          animacion={final.animacion}
          mensaje={final.frase}
          ladoGlobo="derecha"
          decorativo
          prioridad
          claseImagen="w-32 sm:w-44"
          claseGlobo="text-lg sm:text-2xl sm:px-7 sm:py-5 max-w-[14rem] sm:max-w-sm"
        />
      </div>
      {desbloqueado && <Premio grado={desbloqueado} />}
      <div className="flex w-full max-w-md flex-col gap-3 sm:w-auto sm:max-w-none sm:flex-row">
        {puedeRepetir && (
          <Button size="lg" onClick={onOtraVez} className="min-h-14 rounded-full px-8 text-lg">
            <RotateCcw className="mr-2 size-5" aria-hidden="true" />
            Jugar otra vez
          </Button>
        )}
        {seguir ? (
          <Button size="lg" onClick={seguir.onClick} className="min-h-14 rounded-full px-8 text-lg">
            {seguir.texto}
            <ArrowRight className="ml-2 size-5" aria-hidden="true" />
          </Button>
        ) : (
          <Button asChild size="lg" variant="outline" className="min-h-14 rounded-full px-8 text-lg">
            <Link href={volverA}>
              <Home className="mr-2 size-5" aria-hidden="true" />
              {etiquetaVolver}
            </Link>
          </Button>
        )}
      </div>
    </section>
  )
}

/** "¡Desbloqueaste el grado N!" con una estrella que entra girando y destellos que salen. */
function Premio({ grado }: { grado: Grado }) {
  const destellos = useMemo(() => Array.from({ length: 10 }, (_, i) => (i / 10) * Math.PI * 2), [])
  return (
    <motion.div
      role="status"
      initial={{ opacity: 0, scale: 0.6 }}
      animate={{ opacity: 1, scale: 1 }}
      transition={{ ...RESORTE, delay: 0.4 }}
      className="relative flex flex-col items-center gap-3 rounded-[2rem] border-4 border-white bg-sol-suave px-8 py-6 shadow-elevada"
    >
      <div className="relative grid size-24 place-items-center">
        {destellos.map((angulo, i) => (
          <motion.span
            key={i}
            aria-hidden="true"
            className={cn("absolute size-3 rounded-full", i % 2 ? "bg-celeste" : "bg-rojo")}
            initial={{ x: 0, y: 0, opacity: 0 }}
            animate={{ x: Math.cos(angulo) * 80, y: Math.sin(angulo) * 80, opacity: [0, 1, 0] }}
            transition={{ duration: 1.1, delay: 0.6, ease: "easeOut" }}
          />
        ))}
        <motion.span
          aria-hidden="true"
          initial={{ rotate: -180, scale: 0 }}
          animate={{ rotate: 0, scale: 1 }}
          transition={{ ...RESORTE, delay: 0.5 }}
          className="grid place-items-center"
        >
          <Emoji char="🌟" className="size-24" />
        </motion.span>
      </div>
      <p className="text-2xl font-bold text-sol-fuerte sm:text-3xl">¡Desbloqueaste el grado {grado}!</p>
      <p className="flex gap-1" aria-hidden="true">
        {[1, 2, 3].map((g) => (
          <Star key={g} className={cn("size-7", g <= grado ? "fill-sol text-sol-fuerte" : "fill-muted text-border")} />
        ))}
      </p>
    </motion.div>
  )
}

function FinalProfesional({
  juego,
  textoReintento,
  resultado,
  habilitado,
  desbloqueado,
  soloConsulta,
  prueba = false,
  onOtraVez,
  volverA,
}: {
  juego: CodigoJuego
  /** Aclaración del reintento, o null si la partida no tiene (textoReintento de presentacion.ts). */
  textoReintento: string | null
  resultado: ResultadoJuego
  habilitado: Grado
  desbloqueado: Grado | null
  soloConsulta: boolean
  /** Modo prueba: sin la línea del grado habilitado en casa (no hay niño ni desbloqueo). */
  prueba?: boolean
  onOtraVez: () => void
  volverA: string
}) {
  const pct = Math.round((100 * resultado.correctas) / resultado.total)
  const estilo = estiloNivel(pct)
  return (
    <section
      aria-labelledby="titulo-resultado"
      className="mx-auto flex w-full max-w-xl flex-1 flex-col justify-center gap-6 py-8 normal-case [&_a]:normal-case [&_button]:normal-case"
    >
      <div className="rounded-[2rem] border-2 border-white bg-card p-6 shadow-elevada sm:p-8">
        <h2 id="titulo-resultado" className="text-2xl font-bold text-foreground">
          Resultado de la partida
        </h2>
        <dl className="mt-5 grid grid-cols-2 gap-3">
          <div className="rounded-2xl bg-celeste-suave px-4 py-3 text-celeste-fuerte">
            <dt className="text-sm font-semibold">Correctas</dt>
            <dd className="text-3xl font-bold tabular-nums">
              {resultado.correctas} / {resultado.total}
            </dd>
          </div>
          <div className={cn("rounded-2xl px-4 py-3", estilo.suave, estilo.texto)}>
            <dt className="text-sm font-semibold">Porcentaje</dt>
            <dd className="text-3xl font-bold">
              <NumeroAnimado valor={pct} sufijo="%" />
            </dd>
          </div>
        </dl>
        {resultado.tiempoMs != null && resultado.errores != null && (
          <TiempoYErrores juego={juego} tiempoMs={resultado.tiempoMs} errores={resultado.errores} />
        )}
        <BarraPorcentaje valor={pct} className="mt-4 h-3" />
        {textoReintento && <p className="mt-3 text-sm text-muted-foreground">{textoReintento}</p>}
        {juego === "tocalo" && (
          <p className="mt-3 text-sm text-muted-foreground">
            El tiempo es el promedio de los toques correctos, desde que Lumo terminó de nombrar el estímulo.
          </p>
        )}
        {juego === "nombra" && (
          <p className="mt-3 text-sm text-muted-foreground">El tiempo no cuenta para desbloquear grados.</p>
        )}
        {prueba && <p className="mt-4 text-base text-muted-foreground">Partida de prueba: no se guardó.</p>}
        {!soloConsulta && !prueba && (
          <p className="mt-4 flex items-start gap-2 rounded-2xl border border-border/80 bg-muted/50 px-4 py-3 text-base">
            <Home className="mt-0.5 size-5 shrink-0 text-lavanda-fuerte" aria-hidden="true" />
            <span>
              En casa tiene habilitado hasta el grado {habilitado}.
              {desbloqueado && <strong className="font-bold"> Se desbloqueó con esta partida.</strong>}
            </span>
          </p>
        )}
      </div>
      <div className="flex flex-col gap-3 sm:flex-row">
        <Button size="lg" onClick={onOtraVez} className="min-h-12">
          <RotateCcw className="mr-2 size-5" aria-hidden="true" />
          Jugar otra vez
        </Button>
        <Button asChild size="lg" variant="outline" className="min-h-12">
          <Link href={volverA}>Volver a los juegos</Link>
        </Button>
      </div>
    </section>
  )
}

/**
 * Tiempo y errores de los juegos que los miden. En Nombrá rápido, el tiempo
 * total de las dos cuadrículas (m:ss); en ¡Rápido, tocalo!, el promedio por
 * toque correcto, en segundos con un decimal (en m:ss saldría siempre 0:01 o 0:02).
 */
function TiempoYErrores({ juego, tiempoMs, errores }: { juego: CodigoJuego; tiempoMs: number; errores: number }) {
  const promedio = juego === "tocalo"
  const tiempo = promedio
    ? `${(tiempoMs / 1000).toLocaleString("es-AR", { minimumFractionDigits: 1, maximumFractionDigits: 1 })} s`
    : formatearTiempo(tiempoMs)
  return (
    <dl className="mt-3 grid grid-cols-2 gap-3">
      <div className="rounded-2xl bg-sol-suave px-4 py-3 text-sol-fuerte">
        <dt className="text-sm font-semibold">{promedio ? "Tiempo promedio" : "Tiempo"}</dt>
        <dd className="text-3xl font-bold tabular-nums">{tiempo}</dd>
      </div>
      <div className="rounded-2xl bg-muted px-4 py-3 text-foreground">
        <dt className="text-sm font-semibold">Errores</dt>
        <dd className="text-3xl font-bold tabular-nums">{errores}</dd>
      </div>
    </dl>
  )
}
