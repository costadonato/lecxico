"use client"

import { Check, Home, Loader2, RotateCcw, Users } from "lucide-react"
import { Badge } from "@/components/ui/badge"
import { Button } from "@/components/ui/button"
import { MensajeAlerta } from "@/components/mensaje-alerta"
import { EntradaPagina } from "@/components/motion/entrada-pagina"
import { ChipFranja, estiloFranja } from "@/components/test/franja"
import { ResultadosEvaluacion, type BloqueConMedicion } from "@/components/test/resultados-evaluacion"
import { recomendacionPrueba } from "@/lib/prueba"
import { BLOQUE_NOMBRES, type EtapaEscolar, type Nivel } from "@/lib/test/bloques"
import { cn } from "@/lib/utils"

/**
 * Pantalla final de la evaluación: resultados, estado del guardado (con
 * "Reintentar" si falló) y botones para seguir. Solo presentación: guardar,
 * repetir y navegar son callbacks de la página.
 *
 * Con `prueba` (modo prueba del profesional, sin niño): no hay guardado; un
 * aviso dice que no se guardó, se suma la recomendación de juegos (en una
 * evaluación real está en /ninos/[id]) y los botones son "Repetir
 * evaluación" y "Terminar" (`onVolverInicio`, que la página manda a /test).
 */
export function FinalEvaluacion({
  nivel,
  porcentajeTotal,
  bloques,
  etapaEscolar,
  guardando,
  guardado,
  errorGuardado,
  onReintentar,
  onRepetir,
  onEvaluarOtro,
  onVolverInicio,
  prueba = false,
}: {
  nivel: Nivel
  porcentajeTotal: number
  bloques: BloqueConMedicion[]
  /**
   * Etapa escolar del niño al tomar la evaluación (grado de las franjas). Es
   * la misma que la base guarda con la evaluación (0011), que la lee de
   * `ninos` en el mismo momento. En modo prueba, la etapa elegida.
   */
  etapaEscolar: EtapaEscolar
  guardando: boolean
  guardado: boolean
  errorGuardado: string | null
  onReintentar: () => void
  onRepetir: () => void
  onEvaluarOtro: () => void
  onVolverInicio: () => void
  prueba?: boolean
}) {
  return (
    <main className="mx-auto w-full max-w-3xl px-4 py-8 sm:py-10">
      <EntradaPagina className="space-y-6">
        <h2 className="text-balance text-center text-2xl font-bold text-foreground sm:text-3xl">
          Resultados de la evaluación de indicadores de dislexia
        </h2>

        {prueba && <MensajeAlerta tipo="info" texto="Esta evaluación fue de prueba: no se guardó." />}

        <ResultadosEvaluacion
          nivel={nivel}
          porcentajeTotal={porcentajeTotal}
          bloques={bloques}
          etapaEvaluacion={etapaEscolar}
          etapaActual={etapaEscolar}
        />

        {prueba && <RecomendacionPrueba nivel={nivel} bloques={bloques} etapa={etapaEscolar} />}

        {/* Estado del guardado */}
        {!prueba && guardando && (
          <p role="status" className="flex items-center justify-center gap-2 text-base font-medium text-muted-foreground">
            <Loader2 className="size-4 animate-spin" />
            Guardando resultados...
          </p>
        )}
        {!prueba && guardado && !guardando && <MensajeAlerta tipo="ok" texto="Resultados guardados" />}
        {!prueba && errorGuardado && !guardando && (
          <div className="space-y-3">
            <MensajeAlerta tipo="error" texto={`No se pudieron guardar los resultados: ${errorGuardado}`} />
            <div className="flex justify-center">
              <Button variant="outline" onClick={onReintentar}>
                <RotateCcw /> Reintentar
              </Button>
            </div>
          </div>
        )}

        {/* Acciones */}
        <div className="flex flex-col gap-3 pb-6 sm:flex-row">
          <Button variant="outline" className="flex-1" onClick={onRepetir}>
            <RotateCcw /> Repetir evaluación
          </Button>
          {!prueba && guardado && (
            <Button className="flex-1" onClick={onEvaluarOtro}>
              <Users /> Evaluar a otro niño
            </Button>
          )}
          {prueba ? (
            <Button className="flex-1" onClick={onVolverInicio}>
              <Check /> Terminar
            </Button>
          ) : (
            <Button variant="outline" className="flex-1" onClick={onVolverInicio}>
              <Home /> Volver al inicio
            </Button>
          )}
        </div>
      </EntradaPagina>
    </main>
  )
}

/**
 * Recomendación de la evaluación de prueba: los bloques en "intermedio" o
 * "a observar" con sus juegos, como texto (sin enlaces: no hay un niño con
 * quien jugar ni a quien asignar una tarea).
 */
function RecomendacionPrueba({ nivel, bloques, etapa }: { nivel: Nivel; bloques: BloqueConMedicion[]; etapa: EtapaEscolar }) {
  const recomendados = recomendacionPrueba(nivel, bloques, etapa)
  return (
    <section aria-labelledby="titulo-recomendacion-prueba" className="space-y-3 rounded-3xl border border-border/80 bg-card p-5 shadow-suave sm:p-6">
      <h3 id="titulo-recomendacion-prueba" className="text-xl font-bold text-foreground">
        Recomendación
      </h3>
      {recomendados.length === 0 ? (
        <p className="text-base text-muted-foreground">
          Todos los bloques con franja quedaron en «Correcto». No hay una recomendación específica.
        </p>
      ) : (
        <ul className="space-y-3">
          {recomendados.map((b) => (
            <li key={b.bloque} className={cn("rounded-2xl border p-4", estiloFranja(b.franja).destacado)}>
              <span className="flex flex-wrap items-center gap-2 font-semibold">
                {BLOQUE_NOMBRES[b.bloque]}
                <ChipFranja franja={b.franja} className="text-sm" />
              </span>
              <div className="mt-3 flex flex-wrap items-center gap-2">
                <span className="text-sm font-semibold text-muted-foreground">Juegos para practicar</span>
                <ul className="flex flex-wrap gap-2" aria-label={`Juegos para practicar ${BLOQUE_NOMBRES[b.bloque]}`}>
                  {b.juegos.map((j) => (
                    <li key={j.codigo}>
                      <Badge variant="outline" className="text-sm font-medium">
                        {j.nombre}
                      </Badge>
                    </li>
                  ))}
                </ul>
              </div>
            </li>
          ))}
        </ul>
      )}
      <p className="text-sm text-muted-foreground">Es una orientación: vos decidís qué trabajar con el niño.</p>
    </section>
  )
}
