"use client"

import { useEffect, useState } from "react"
import Link from "next/link"
import { Gamepad2, ListPlus } from "lucide-react"
import { Badge } from "@/components/ui/badge"
import { Button } from "@/components/ui/button"
import { motivoSinRecomendacion } from "@/components/entrenamiento/vista-consulta"
import { ItemCascada, ListaCascada } from "@/components/motion/lista-cascada"
import { ChipFranja, LeyendasFranjas, estiloFranja } from "@/components/test/franja"
import { createClient } from "@/lib/supabase/client"
import type { FichaJuego, Nivel } from "@/lib/entrenamiento/juegos"
import { gradoDe, gradosHabilitados, type GradosHabilitados } from "@/lib/entrenamiento/partidas"
import { juegosPorBloque, rutaConsulta } from "@/lib/entrenamiento/presentacion"
import { rutaAsignarTarea } from "@/lib/tareas/tareas"
import { formatearFecha } from "@/lib/fechas"
import type { TestConBloques } from "@/lib/ninos/detalle"
import { BLOQUE_NOMBRES, NIVEL_LABEL, nivelParaEtapa, type EtapaEscolar } from "@/lib/test/bloques"
import { formatearTiempo } from "@/lib/test/denominacion"
import { franjasDeEvaluacion, gradoDeEvaluacion, recomendacion, tieneEtapaGuardada } from "@/lib/test/franjas"
import { cn } from "@/lib/utils"

/*
 * Contenido de "Franjas y recomendación" en /ninos/[id] (S11): la última
 * evaluación visible con la franja de cada bloque y los juegos para
 * practicar los que quedaron en "intermedio" o "a observar". Solo lo ve el
 * profesional.
 */

/** "correctas / total" o, en denominación rápida con tiempo, "Tiempo m:ss · Errores N". */
function ResultadoBloque({ bloque }: { bloque: TestConBloques["bloques"][number] }) {
  if (bloque.tiempo_ms != null && bloque.errores != null) {
    return (
      <span className="flex flex-wrap gap-x-3 font-semibold tabular-nums">
        <span>
          <span className="font-normal text-muted-foreground">Tiempo </span>
          {formatearTiempo(bloque.tiempo_ms)}
        </span>
        <span>
          <span className="font-normal text-muted-foreground">Errores </span>
          {bloque.errores}
        </span>
      </span>
    )
  }
  return (
    <span className="font-semibold tabular-nums">
      {bloque.correctas} / {bloque.total} <span className="font-normal text-muted-foreground">correctas</span>
    </span>
  )
}

/**
 * Todos los bloques de la última evaluación en el orden del test, con su
 * franja. Los que quedaron en "intermedio" o "a observar" (la recomendación)
 * se destacan y muestran los juegos vinculados a ese bloque y nivel. No se
 * comparan bloques entre sí: no hay orden por gravedad.
 *
 * S15a: si la evaluación es del nivel actual del niño, los juegos
 * principales del bloque tienen "Jugar en consulta" (en el grado
 * habilitado en casa) y "Asignar como tarea" (salvo los de solo consulta);
 * los complementarios siguen como texto. Si es de otro nivel, todo queda
 * como texto, con la aclaración.
 */
export function FranjasRecomendacion({ test, etapa, ninoId }: { test: TestConBloques; etapa: EtapaEscolar; ninoId: string }) {
  const grados = useGradosHabilitados(ninoId)
  const nivelNino = nivelParaEtapa(etapa)
  const enlazar = test.nivel === nivelNino
  // El grado de ESTA evaluación (el guardado con ella o, si es anterior a la 0011, el actual).
  const grado = gradoDeEvaluacion(test, etapa)
  const bloques = franjasDeEvaluacion(test.nivel, test.bloques, grado)
  const { recomendados } = recomendacion(test.nivel, test.bloques, grado)
  // El principal primero, e incluye los de solo consulta (Nombrá rápido).
  const juegos = new Map(juegosPorBloque(test.nivel, { incluirSoloConsulta: true }).map((g) => [g.bloque, g.juegos]))

  return (
    <div className="space-y-4">
      <p className="text-base text-muted-foreground">
        Según la evaluación del {formatearFecha(test.fecha)} (Nivel {NIVEL_LABEL[test.nivel]}).
      </p>
      <ListaCascada as="ul" className="space-y-3">
        {bloques.map((b) => {
          const destacado = b.franja === "intermedio" || b.franja === "a_observar"
          const juegosBloque = destacado ? (juegos.get(b.bloque_codigo) ?? []) : []
          return (
            <ItemCascada
              as="li"
              key={b.bloque_codigo}
              className={cn(
                "rounded-2xl border p-4",
                destacado ? estiloFranja(b.franja).destacado : "border-border/80 bg-background/60",
              )}
            >
              <div className="flex flex-wrap items-center justify-between gap-x-4 gap-y-2">
                <span className="flex flex-wrap items-center gap-2 font-semibold">
                  {BLOQUE_NOMBRES[b.bloque_codigo]}
                  <ChipFranja franja={b.franja} className="text-sm" />
                </span>
                <ResultadoBloque bloque={b} />
              </div>
              {juegosBloque.length > 0 && enlazar && (
                <JuegosEnlazados
                  ninoId={ninoId}
                  nivel={test.nivel}
                  juegos={juegosBloque}
                  grados={grados}
                  nombreBloque={BLOQUE_NOMBRES[b.bloque_codigo]}
                />
              )}
              {juegosBloque.length > 0 && !enlazar && (
                <div className="mt-3 flex flex-wrap items-center gap-2">
                  <span className="text-sm font-semibold text-muted-foreground">Juegos para practicar</span>
                  <ul className="flex flex-wrap gap-2" aria-label={`Juegos para practicar ${BLOQUE_NOMBRES[b.bloque_codigo]}`}>
                    {juegosBloque.map((j) => (
                      <li key={j.codigo}>
                        <Badge variant="outline" className="text-sm font-medium">
                          {j.nombre}
                        </Badge>
                      </li>
                    ))}
                  </ul>
                </div>
              )}
            </ItemCascada>
          )
        })}
      </ListaCascada>
      {!enlazar && recomendados.length > 0 && (
        <p className="text-sm text-muted-foreground">
          {motivoSinRecomendacion({ estado: "otro_nivel", nivelEvaluacion: test.nivel, nivelNino })}
        </p>
      )}
      {recomendados.length === 0 && (
        <p className="text-base text-muted-foreground">
          En esa evaluación todos los bloques con franja quedaron en «Correcto». No hay una recomendación específica.
        </p>
      )}
      <LeyendasFranjas nivel={test.nivel} bloques={bloques} grado={grado} gradoGuardado={tieneEtapaGuardada(test)} />
      <p className="text-sm text-muted-foreground">
        Es una orientación a partir de la última evaluación: vos decidís qué trabajar con el niño.
      </p>
    </div>
  )
}

/** Grado habilitado en casa por juego (para "Jugar en consulta"). Si no se puede leer, grado 1. */
function useGradosHabilitados(ninoId: string): GradosHabilitados {
  const [grados, setGrados] = useState<GradosHabilitados>({})
  useEffect(() => {
    let cancelado = false
    gradosHabilitados(createClient(), ninoId)
      .then((g) => !cancelado && setGrados(g))
      .catch((e) => console.error("grados habilitados:", e))
    return () => {
      cancelado = true
    }
  }, [ninoId])
  return grados
}

/**
 * Juegos de un bloque recomendado: los principales con sus dos accesos
 * (botones de 44 px con el nombre del juego en el aria-label) y los
 * complementarios como texto ("También: …").
 */
function JuegosEnlazados({
  ninoId,
  nivel,
  juegos,
  grados,
  nombreBloque,
}: {
  ninoId: string
  nivel: Nivel
  juegos: FichaJuego[]
  grados: GradosHabilitados
  nombreBloque: string
}) {
  const principales = juegos.filter((j) => j.niveles[nivel]?.rol === "principal")
  const complementarios = juegos.filter((j) => j.niveles[nivel]?.rol !== "principal")
  return (
    <div className="mt-3 space-y-2">
      <p className="text-sm font-semibold text-muted-foreground">Juegos para practicar</p>
      <ul className="space-y-2" aria-label={`Juegos para practicar ${nombreBloque}`}>
        {principales.map((j) => (
          <li key={j.codigo} className="flex flex-wrap items-center gap-2 rounded-xl bg-white/70 px-3 py-2">
            <span className="mr-auto font-semibold">{j.nombre}</span>
            <Button asChild variant="outline" size="sm" className="min-h-11">
              <Link href={rutaConsulta(ninoId, j.codigo, gradoDe(grados, j.codigo))} aria-label={`Jugar ${j.nombre} en consulta`}>
                <Gamepad2 className="mr-1.5 size-4" aria-hidden="true" />
                Jugar en consulta
              </Link>
            </Button>
            {!j.soloConsulta && (
              <Button asChild variant="outline" size="sm" className="min-h-11">
                <Link href={rutaAsignarTarea(ninoId, j.codigo)} aria-label={`Asignar ${j.nombre} como tarea`}>
                  <ListPlus className="mr-1.5 size-4" aria-hidden="true" />
                  Asignar como tarea
                </Link>
              </Button>
            )}
          </li>
        ))}
      </ul>
      {complementarios.length > 0 && (
        <p className="text-sm text-muted-foreground">
          También: {complementarios.map((j) => j.nombre).join(", ")}
        </p>
      )}
    </div>
  )
}
