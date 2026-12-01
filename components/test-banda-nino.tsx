import { Badge } from "@/components/ui/badge"
import { CaraPersonaje } from "@/components/personajes/personaje"
import { TEXTO_CHIP_PRUEBA, etiquetaEtapa } from "@/lib/prueba"
import { NIVEL_LABEL, type EtapaEscolar, type Nivel } from "@/lib/test/bloques"

/**
 * Píldora bajo el header con el niño y el nivel: "Evaluación de Juan Pérez"
 * durante la evaluación, "Entrenamiento de Juan Pérez" en el modo en consulta.
 * Con `prueba` (modo prueba del profesional, sin niño), "<prefijo> · <etapa>"
 * ("Evaluación de prueba · 2do grado · 7 años") y un chip gris
 * "Modo prueba · no se guarda".
 */
export function TestBandaNino({
  nino,
  nivel,
  prefijo = "Evaluación de",
  prueba,
}: {
  nino: { nombre: string; apellido: string }
  nivel: Nivel
  prefijo?: string
  /** Etapa elegida en el modo prueba. */
  prueba?: EtapaEscolar | null
}) {
  const nombre = `${nino.nombre} ${nino.apellido}`.trim()
  return (
    <div className="shrink-0 px-4 pt-3">
      <p className="mx-auto flex w-fit max-w-full flex-wrap items-center justify-center gap-2 rounded-3xl border border-border/70 bg-card/80 py-1 pl-1 pr-3 text-sm font-semibold text-foreground shadow-suave backdrop-blur-md sm:text-base">
        <CaraPersonaje personaje="lex" tamano={32} className="bg-rojo-suave ring-2 ring-card" />
        <span className="min-w-0 leading-tight">
          {prueba ? `${prefijo} · ${etiquetaEtapa(prueba)}` : `${prefijo} ${nombre || "el niño"}`}
        </span>
        <Badge variant="celeste">Nivel {NIVEL_LABEL[nivel]}</Badge>
        {prueba && <Badge className="border-transparent bg-stone-200 text-stone-800">{TEXTO_CHIP_PRUEBA}</Badge>}
      </p>
    </div>
  )
}
