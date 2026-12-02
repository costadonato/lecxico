"use client"

import { useEffect, useRef, useState, type RefObject } from "react"
import { motion } from "motion/react"
import { Timer } from "lucide-react"
import { BotonEscuchar } from "@/components/entrenamiento/boton-escuchar"
import { BotonSeguir } from "@/components/entrenamiento/boton-seguir"
import { Dibujo, Emoji } from "@/components/entrenamiento/dibujo"
import {
  ANIMACION_SELECCION,
  AvisoRevisar,
  BotonFinalizar,
  ESTILO_TARJETA,
  InsigniaSeleccion,
  ResumenSeleccion,
  estadoSeleccion,
  type TextosResumen,
} from "@/components/entrenamiento/seleccion"
import type { PropsJuego } from "@/components/entrenamiento/juegos/tipos"
import { useRondas } from "@/components/entrenamiento/use-rondas"
import { useSeleccion } from "@/components/entrenamiento/use-seleccion"
import { RESORTE } from "@/components/motion/transiciones"
import {
  AVISO_OJO_LINCE_SEGUNDOS,
  LETRAS_ESPEJO,
  NOMBRE_LETRA,
  avisoCuentaRegresiva,
  conTiempoOjo,
  tiempoOjo,
  type CategoriaOjo,
  type ItemOjoLince,
  type TiempoOjo,
} from "@/lib/entrenamiento/ojo-lince"
import { segundosRestantes, textoReloj } from "@/lib/entrenamiento/reloj"
import { resultadoSeleccion, type RegistroSeleccion } from "@/lib/entrenamiento/seleccion"
import { COLORES_ESTIMULO, type ColorEstimulo } from "@/lib/test/denominacion-config"
import { cn } from "@/lib/utils"

const TEXTOS_RESUMEN: TextosResumen = {
  encontrados: ["encontrado", "encontrados"],
  omitidos: ["sin encontrar", "sin encontrar"],
  equivocados: ["era distinto", "eran distintos"],
}

/**
 * Ojo de lince (inicial: complementario de denominación rápida; primario:
 * de correspondencia sonido-letra). Arriba la muestra; abajo una
 * cuadrícula completa en la que el niño marca todos los iguales y toca
 * "Finalizar". Con segunda oportunidad (corrección del 26/11,
 * use-seleccion.ts); el puntaje suma los de selección del primer intento.
 *
 * Grado 3, en los dos niveles (corrección 5 del 26/11): cuenta regresiva
 * visible desde que se muestra la cuadrícula (60 s, o lo que eligió el
 * profesional en consulta). Al terminarse, se finaliza solo con lo marcado
 * hasta ese momento; si pasa en el primer intento, sin segunda
 * oportunidad. El lector de pantalla no la oye segundo a segundo: solo
 * "Quedan 10 segundos." y "Se terminó el tiempo.". El detalle suma
 * limiteSegundos, agotado y tiempoUsadoMs de cada cuadrícula.
 *
 * Primario: Lumo dice la letra ("Escuchar", sin límite); en el grado 1 la
 * letra también se ve. Las letras van siempre en minúscula (el switch "A a"
 * no las cambia: las letras espejo solo existen en minúscula), y d, p y q
 * se dibujan con la misma b reflejada, así son espejos reales en cualquier
 * tipografía.
 */
export function OjoLince({ items, onRonda, limiteSegundos = null }: PropsJuego<ItemOjoLince>) {
  const selecciones = useRef<RegistroSeleccion[]>([])
  const tiempos = useRef<(TiempoOjo | undefined)[]>([])
  const r = useRondas(items, onRonda, {
    completar: (res) => {
      const base = resultadoSeleccion(res, selecciones.current)
      return { ...base, detalle: conTiempoOjo(base.detalle, tiempos.current) }
    },
  })
  if (!r.item) return null
  const ronda = r.estado.actual
  return (
    <RondaOjo
      key={ronda}
      item={r.item}
      ronda={r}
      limiteSegundos={limiteSegundos}
      onIntento={(registro) => {
        selecciones.current[ronda] = registro
      }}
      onTiempo={(t) => {
        tiempos.current[ronda] = t
      }}
    />
  )
}

function RondaOjo({
  item,
  ronda: r,
  limiteSegundos,
  onIntento,
  onTiempo,
}: {
  item: ItemOjoLince
  ronda: ReturnType<typeof useRondas<ItemOjoLince>>
  limiteSegundos: number | null
  onIntento: (registro: RegistroSeleccion) => void
  onTiempo: (tiempo: TiempoOjo) => void
}) {
  const { marcados, puntaje, corregida, enRevision, alternar, finalizar } = useSeleccion(r, item.objetivos, onIntento)
  const esLetra = item.categoria === "letras"

  // Tiempo de la cuadrícula: desde que se muestra hasta el "Finalizar" definitivo (o el fin del tiempo).
  const inicio = useRef<number | null>(null)
  const ultimoIntento = useRef(0)
  const [agotado, setAgotado] = useState(false)
  useEffect(() => {
    inicio.current = performance.now()
  }, [])

  const terminar = (porTiempo: boolean) => {
    ultimoIntento.current = performance.now()
    if (porTiempo) setAgotado(true)
    finalizar({ agotado: porTiempo })
  }

  // Al resolverse la ronda, el tiempo usado va al detalle.
  const onTiempoRef = useRef(onTiempo)
  onTiempoRef.current = onTiempo
  useEffect(() => {
    if (!r.resuelta || limiteSegundos === null || inicio.current === null) return
    onTiempoRef.current(tiempoOjo(limiteSegundos, ultimoIntento.current - inicio.current, agotado))
  }, [r.resuelta, limiteSegundos, agotado])

  return (
    <div ref={r.refRonda} tabIndex={-1} className="flex flex-col items-center gap-5 outline-none sm:gap-6">
      {limiteSegundos !== null && (
        <CuentaRegresiva
          limiteSegundos={limiteSegundos}
          inicio={inicio}
          activa={r.puedeResponder}
          agotado={agotado}
          onTerminar={() => terminar(true)}
        />
      )}
      <Muestra item={item} />

      {/* Cuadrícula completa: las celdas se achican, pero cada una mide al menos 44 px. */}
      <motion.div
        initial={{ opacity: 0, scale: 0.96 }}
        animate={{ opacity: 1, scale: 1 }}
        transition={RESORTE}
        className={cn("@container w-full", esLetra && "-mx-3 w-[calc(100%+1.5rem)] sm:mx-0 sm:w-full")}
      >
        <div
          role="group"
          aria-label={`Cuadrícula de ${item.filas} filas y ${item.columnas} columnas`}
          className={cn("mx-auto grid justify-center", item.columnas >= 7 ? "gap-0.5 sm:gap-1.5" : "gap-1.5 sm:gap-3")}
          style={{
            gridTemplateColumns: `repeat(${item.columnas}, minmax(2.75rem, ${esLetra ? "4.5rem" : "6.5rem"}))`,
            fontSize: `min(${60 / item.columnas}cqw, ${esLetra ? "2.5rem" : "3rem"})`,
          }}
        >
          {item.celdas.map((valor, i) => {
            const estado = estadoSeleccion(item.objetivos.includes(i), marcados.includes(i), corregida)
            const nombre = nombreCelda(item.categoria, valor)
            const sufijo = estado === "encontrada" ? ", encontrado" : estado === "omitida" ? ", te faltó" : estado === "equivocada" ? ", era distinto" : ""
            return (
              <motion.button
                key={i}
                type="button"
                onClick={() => alternar(i)}
                disabled={!r.puedeResponder}
                aria-pressed={corregida ? undefined : marcados.includes(i)}
                aria-label={`${nombre}${sufijo}`}
                animate={ANIMACION_SELECCION[estado]}
                transition={{ duration: 0.3, ease: "easeOut" }}
                className={cn(
                  "relative grid aspect-square min-h-11 min-w-11 place-items-center rounded-2xl border-[3px] shadow-suave outline-none transition-[background-color,border-color,box-shadow] duration-200",
                  "disabled:cursor-default foco-visible",
                  ESTILO_TARJETA[estado],
                )}
              >
                <Contenido categoria={item.categoria} valor={valor} />
                <InsigniaSeleccion estado={estado} />
              </motion.button>
            )
          })}
        </div>
      </motion.div>

      {corregida && puntaje ? (
        <ResumenSeleccion puntaje={puntaje} textos={TEXTOS_RESUMEN} />
      ) : (
        <>
          {enRevision && <AvisoRevisar />}
          <p role="status" className="text-center text-lg font-semibold text-muted-foreground">
            {marcados.length === 0 ? "Tocá todos los iguales." : `Marcaste ${marcados.length}.`}
          </p>
        </>
      )}

      {r.puedeResponder && <BotonFinalizar onClick={() => terminar(false)} />}
      {r.resuelta && <BotonSeguir ultima={r.ultima} onClick={r.siguiente} />}
    </div>
  )
}

/**
 * Cuenta regresiva visible (m:ss), sin animación. Se actualiza sola, pero
 * no se anuncia segundo a segundo (role="timer" no es una región viva):
 * una región aparte dice "Quedan 10 segundos." una sola vez y "Se terminó
 * el tiempo." al final. Al llegar a 0, llama a `onTerminar` una vez.
 */
function CuentaRegresiva({
  limiteSegundos,
  inicio,
  activa,
  agotado,
  onTerminar,
}: {
  limiteSegundos: number
  inicio: RefObject<number | null>
  activa: boolean
  agotado: boolean
  onTerminar: () => void
}) {
  const [restantes, setRestantes] = useState(limiteSegundos)
  const onTerminarRef = useRef(onTerminar)
  onTerminarRef.current = onTerminar
  const terminado = useRef(false)

  useEffect(() => {
    if (!activa) return
    const tic = () => {
      const desde = inicio.current
      const quedan = segundosRestantes(limiteSegundos, desde === null ? 0 : performance.now() - desde)
      setRestantes(quedan)
      if (quedan === 0 && !terminado.current) {
        terminado.current = true
        onTerminarRef.current()
      }
    }
    tic()
    const id = setInterval(tic, 200)
    return () => clearInterval(id)
  }, [activa, limiteSegundos, inicio])

  const poco = restantes <= AVISO_OJO_LINCE_SEGUNDOS
  const aviso = agotado ? "Se terminó el tiempo." : activa ? avisoCuentaRegresiva(restantes) : null

  return (
    <div className="flex flex-col items-center gap-2">
      <p
        className={cn(
          "inline-flex items-center gap-2 rounded-full border-2 px-5 py-2 text-xl font-bold tabular-nums shadow-suave",
          poco ? "border-rojo/60 bg-rojo-suave text-rojo-fuerte" : "border-celeste-fuerte/30 bg-white text-foreground",
        )}
      >
        <Timer className="size-6 shrink-0" aria-hidden="true" />
        <span className="sr-only">Tiempo que queda: </span>
        <span role="timer" aria-live="off">
          {textoReloj(restantes * 1000)}
        </span>
      </p>
      {/* Visible; el lector de pantalla lo oye por la región de abajo (no se lee dos veces). */}
      {agotado && (
        <p aria-hidden="true" className="text-lg font-bold text-rojo-fuerte">
          Se terminó el tiempo
        </p>
      )}
      {/* Lo único que se anuncia: el aviso de los 10 segundos y el final. */}
      <p className="sr-only" aria-live="assertive">
        {aviso ?? ""}
      </p>
    </div>
  )
}

function nombreCelda(categoria: CategoriaOjo, valor: string): string {
  if (categoria === "letras") return `letra ${NOMBRE_LETRA[valor]}`
  if (categoria === "vocales") return `letra ${valor.toLowerCase()}`
  return valor
}

/** La muestra: en inicial, el elemento grande; en primario, el audio (y en el grado 1, la letra). */
function Muestra({ item }: { item: ItemOjoLince }) {
  const esLetra = item.categoria === "letras"
  return (
    <div className="flex flex-col items-center gap-3 rounded-[2rem] border-[3px] border-white bg-gradient-to-b from-celeste-suave to-white px-6 py-4 text-center shadow-media sm:flex-row sm:gap-5 sm:px-8">
      <span aria-hidden="true" className="hidden sm:block">
        <Emoji char="🔍" className="size-12" />
      </span>
      <div className="flex flex-col items-center gap-2">
        <p className="text-lg font-bold text-foreground sm:text-xl">
          {esLetra ? "¿Qué letra dice Lumo?" : "Buscá todos los que son así"}
        </p>
        <div className="flex items-center gap-3">
          {item.muestraVisible && (
            <motion.span
              initial={{ scale: 0.6, opacity: 0 }}
              animate={{ scale: 1, opacity: 1 }}
              transition={RESORTE}
              className="grid size-20 place-items-center rounded-2xl border-[3px] border-celeste-fuerte/40 bg-white text-5xl font-bold shadow-suave sm:size-24 sm:text-6xl"
            >
              <span className="sr-only">La muestra: {nombreCelda(item.categoria, item.objetivo)}</span>
              <span aria-hidden="true" className="grid size-full place-items-center p-2">
                <Contenido categoria={item.categoria} valor={item.objetivo} />
              </span>
            </motion.span>
          )}
          {esLetra && (
            <BotonEscuchar
              texto={item.nombre}
              tamano={item.muestraVisible ? "chico" : "grande"}
              velocidad={0.8}
              etiquetaAccesible="Escuchar la letra"
            />
          )}
        </div>
      </div>
    </div>
  )
}

/**
 * d, p y q son la b reflejada: espejos reales en cualquier tipografía. El
 * reflejo vertical gira alrededor de la mitad de la altura de la x (no del
 * renglón), así la panza de las cuatro queda a la misma altura, como en un
 * texto: la b sube y la p baja.
 */
const REFLEJO: Record<string, string> = { d: "scaleX(-1)", p: "scaleY(-1)", q: "scale(-1, -1)" }
const EJE_X = "50% 0.55em"

function Contenido({ categoria, valor }: { categoria: CategoriaOjo; valor: string }) {
  if (categoria === "colores") {
    return (
      <span
        aria-hidden="true"
        className="block size-3/4 rounded-full border-[3px] border-white shadow-media"
        style={{ backgroundColor: COLORES_ESTIMULO[valor as ColorEstimulo] }}
      />
    )
  }
  if (categoria === "dibujos") return <Dibujo palabra={valor} decorativo className="size-4/5" />
  if (categoria === "vocales") {
    return (
      <span aria-hidden="true" className="font-bold leading-none text-foreground">
        {valor}
      </span>
    )
  }
  return (
    <span
      aria-hidden="true"
      // Siempre en minúscula: el switch "A a" no cambia las letras de este juego.
      className="inline-block font-bold normal-case leading-none text-foreground"
      style={{ transform: REFLEJO[valor], transformOrigin: EJE_X }}
    >
      {LETRAS_ESPEJO.includes(valor) ? "b" : valor}
    </span>
  )
}
