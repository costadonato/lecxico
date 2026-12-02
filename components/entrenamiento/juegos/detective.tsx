"use client"

import { useMemo, useState } from "react"
import { motion, useAnimationControls } from "motion/react"
import { BotonEscuchar } from "@/components/entrenamiento/boton-escuchar"
import { BotonSeguir } from "@/components/entrenamiento/boton-seguir"
import { OpcionDibujo, type EstadoOpcion } from "@/components/entrenamiento/opcion-dibujo"
import type { PropsJuego } from "@/components/entrenamiento/juegos/tipos"
import { useRondas } from "@/components/entrenamiento/use-rondas"
import { mezclar, type ItemDetective } from "@/lib/entrenamiento/bancos"
import {
  MAX_ESCUCHAR_DETECTIVE,
  PAUSA_DETECTIVE_MS,
  esPar,
  paresCorrectos,
  type ItemDetectivePar,
} from "@/lib/entrenamiento/detective"

/**
 * Detective de sonidos (discriminación auditiva, inicial y primario).
 *
 * Una palabra (inicial y primario grado 1): un botón "Escuchar" y tres
 * dibujos, la palabra y sus dos distractores, en orden al azar. Las
 * opciones no tienen audio. Reintento según rondas.ts.
 *
 * Dos palabras (primario, grados 2 y 3; corrección del 26/11): "Escuchar"
 * dice las dos palabras seguidas y hay cuatro dibujos (las dos y un
 * distractor de cada una, en el orden fijo de lib/entrenamiento/detective.ts).
 * El niño toca dos dibujos en cualquier orden; antes de tocar el segundo
 * puede destocar el primero. Al tocar el segundo se corrige, con el
 * reintento de rondas.ts: si falla, se avisa sin mostrar la respuesta y se
 * borran las dos elecciones.
 */
export function Detective({ items, onRonda }: PropsJuego<ItemDetective | ItemDetectivePar>) {
  const r = useRondas(items, onRonda)
  // El orden de las opciones se fija una vez por partida (los pares ya lo traen).
  const opciones = useMemo(
    () => items.map((i) => (esPar(i) ? i.opciones : mezclar([i.palabra, ...i.distractores]))),
    [items],
  )
  if (!r.item) return null

  if (esPar(r.item)) {
    return <RondaDetectivePar key={r.estado.actual} item={r.item} ronda={r} />
  }
  return (
    <RondaDetective
      key={r.estado.actual}
      item={r.item}
      opciones={opciones[r.estado.actual]}
      ronda={r}
    />
  )
}

type Rondas = ReturnType<typeof useRondas<ItemDetective | ItemDetectivePar>>

function RondaDetective({
  item,
  opciones,
  ronda: r,
}: {
  item: ItemDetective
  opciones: string[]
  ronda: Rondas
}) {
  const [tocadas, setTocadas] = useState<string[]>([])

  const elegir = (palabra: string) => {
    if (!r.puedeResponder || tocadas.includes(palabra)) return
    setTocadas((t) => [...t, palabra])
    r.responder(palabra === item.palabra)
  }

  const estadoDe = (palabra: string): EstadoOpcion => {
    if (palabra === item.palabra && (tocadas.includes(palabra) || r.estado.fase === "respuesta")) return "correcto"
    if (tocadas.includes(palabra)) return "incorrecto"
    return "normal"
  }

  return (
    <div ref={r.refRonda} tabIndex={-1} className="flex flex-col items-center gap-6 outline-none sm:gap-8">
      <BotonEscuchar texto={item.palabra} max={MAX_ESCUCHAR_DETECTIVE} etiqueta="Escuchar" etiquetaAccesible="Escuchar la palabra" />
      <p className="text-center text-lg font-semibold text-muted-foreground sm:text-xl">¿Qué dibujo escuchaste?</p>
      <div className="grid w-full max-w-xl grid-cols-3 gap-3 sm:gap-5">
        {opciones.map((p) => (
          <OpcionDibujo
            key={p}
            palabra={p}
            estado={estadoDe(p)}
            onElegir={() => elegir(p)}
            deshabilitada={!r.puedeResponder || tocadas.includes(p)}
          />
        ))}
      </div>
      {r.resuelta && <BotonSeguir ultima={r.ultima} onClick={r.siguiente} />}
    </div>
  )
}

function RondaDetectivePar({ item, ronda: r }: { item: ItemDetectivePar; ronda: Rondas }) {
  const [elegidas, setElegidas] = useState<string[]>([])
  // Sacudida del panel al fallar el primer intento (sin remontar: el foco queda donde estaba).
  const panel = useAnimationControls()
  const fase = r.estado.fase
  const resuelta = r.resuelta

  const tocar = (palabra: string) => {
    if (!r.puedeResponder) return
    // Antes del segundo toque, tocar otra vez el primero lo destoca.
    if (elegidas.includes(palabra)) {
      setElegidas(elegidas.filter((p) => p !== palabra))
      return
    }
    const nuevas = [...elegidas, palabra]
    if (nuevas.length < 2) {
      setElegidas(nuevas)
      return
    }
    const correcta = paresCorrectos(item, nuevas)
    const primerIntento = fase === "esperando"
    r.responder(correcta)
    if (!correcta && primerIntento) {
      // Reintento: se borran las dos elecciones, sin mostrar cuáles eran.
      setElegidas([])
      void panel.start({ x: [0, -10, 10, -6, 6, 0], transition: { duration: 0.45, ease: "easeOut" } })
    } else {
      setElegidas(nuevas)
    }
  }

  const estadoDe = (palabra: string): EstadoOpcion => {
    const esPalabra = item.palabras.includes(palabra)
    const elegida = elegidas.includes(palabra)
    if (resuelta) {
      // Acierto: las dos elegidas. Respuesta: se muestran las dos palabras y lo elegido de más.
      if (esPalabra && (elegida || fase === "respuesta")) return "correcto"
      if (elegida) return "incorrecto"
      return "normal"
    }
    return elegida ? "elegido" : "normal"
  }

  const mensaje =
    fase === "reintento"
      ? "Casi. Escuchá otra vez y tocá los dos dibujos."
      : fase === "respuesta"
        ? "Estas eran las dos palabras."
        : fase === "acierto"
          ? "¡Las dos!"
          : `Tocá los dos dibujos que escuchaste (${elegidas.length} de 2).`

  return (
    <div ref={r.refRonda} tabIndex={-1} className="flex flex-col items-center gap-6 outline-none sm:gap-8">
      <BotonEscuchar
        texto={item.palabras.join(", ")}
        secuencia={item.palabras}
        pausaMs={PAUSA_DETECTIVE_MS}
        max={MAX_ESCUCHAR_DETECTIVE}
        etiqueta="Escuchar"
        etiquetaAccesible="Escuchar las dos palabras"
      />
      <p role="status" className="min-h-7 text-center text-lg font-semibold text-muted-foreground sm:text-xl">
        {mensaje}
      </p>
      <motion.div
        animate={panel}
        role="group"
        aria-label="Dibujos: elegí dos"
        className="grid w-full max-w-md grid-cols-2 gap-3 sm:max-w-3xl sm:grid-cols-4 sm:gap-5"
      >
        {item.opciones.map((p) => (
          <OpcionDibujo
            key={p}
            palabra={p}
            estado={estadoDe(p)}
            onElegir={() => tocar(p)}
            deshabilitada={!r.puedeResponder}
          />
        ))}
      </motion.div>
      {resuelta && <BotonSeguir ultima={r.ultima} onClick={r.siguiente} />}
    </div>
  )
}
