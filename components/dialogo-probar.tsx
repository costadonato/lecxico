"use client"

import { useId, useState } from "react"
import { useRouter } from "next/navigation"
import { FlaskConical, Play } from "lucide-react"
import { Button } from "@/components/ui/button"
import {
  Dialog,
  DialogContent,
  DialogDescription,
  DialogFooter,
  DialogHeader,
  DialogTitle,
} from "@/components/ui/dialog"
import { Label } from "@/components/ui/label"
import { RadioGroup, RadioGroupItem } from "@/components/ui/radio-group"
import { useDevolverFoco } from "@/components/use-devolver-foco"
import { ETAPAS_POR_NIVEL, etiquetaEtapa, leerEtapaPrueba, rutaPruebaEntrenamiento, rutaPruebaTest } from "@/lib/prueba"
import type { EtapaEscolar } from "@/lib/test/bloques"
import { cn } from "@/lib/utils"

const TITULO = { entrenamiento: "Probar entrenamientos", evaluacion: "Probar evaluaciones" } as const

/**
 * Botón gris "Probar entrenamientos" (/entrenar) o "Probar evaluaciones"
 * (/test) y su diálogo: el profesional elige una etapa escolar y juega o
 * toma la evaluación como lo haría con un niño, sin guardar nada (modo
 * prueba, lib/prueba.ts). Va en la fila del buscador, a la derecha; en el
 * teléfono, debajo del buscador y a todo el ancho.
 */
export function BotonProbar({ tipo, className }: { tipo: "entrenamiento" | "evaluacion"; className?: string }) {
  const router = useRouter()
  const [abierto, setAbierto] = useState(false)
  const [etapa, setEtapa] = useState<EtapaEscolar | null>(null)
  const alCerrar = useDevolverFoco(abierto)
  const idGrupo = useId()
  const titulo = TITULO[tipo]

  const cambiarAbierto = (valor: boolean) => {
    setAbierto(valor)
    if (!valor) setEtapa(null)
  }

  const empezar = () => {
    if (!etapa) return
    router.push(tipo === "entrenamiento" ? rutaPruebaEntrenamiento(etapa) : rutaPruebaTest(etapa))
  }

  return (
    <>
      <Button variant="gris" onClick={() => setAbierto(true)} className={cn("max-md:w-full", className)}>
        <FlaskConical aria-hidden="true" />
        {titulo}
      </Button>
      <Dialog open={abierto} onOpenChange={cambiarAbierto}>
        {/* En un teléfono bajo, las 5 etapas no entran: el diálogo se desplaza. */}
        <DialogContent onCloseAutoFocus={alCerrar} className="max-h-[calc(100dvh-2rem)] overflow-y-auto">
          <form
            className="space-y-5"
            onSubmit={(e) => {
              e.preventDefault()
              empezar()
            }}
          >
            <DialogHeader>
              <span className="mb-1 grid size-14 place-items-center rounded-2xl bg-stone-200 text-stone-700">
                <FlaskConical className="size-7" aria-hidden="true" />
              </span>
              <DialogTitle>{titulo}</DialogTitle>
              <DialogDescription>Elegí la etapa escolar. Es solo para probar: no se guarda nada.</DialogDescription>
            </DialogHeader>

            <RadioGroup
              value={etapa ?? ""}
              onValueChange={(v) => setEtapa(leerEtapaPrueba(v))}
              aria-label="Etapa escolar"
              className="gap-4"
            >
              {ETAPAS_POR_NIVEL.map((grupo) => (
                <div key={grupo.nivel} role="group" aria-labelledby={`${idGrupo}-${grupo.nivel}`} className="space-y-2">
                  <p id={`${idGrupo}-${grupo.nivel}`} className="text-sm font-semibold text-muted-foreground">
                    {grupo.titulo}
                  </p>
                  <div className="grid gap-2 sm:grid-cols-2">
                    {grupo.etapas.map((e) => {
                      const id = `${idGrupo}-${e}`
                      return (
                        <Label
                          key={e}
                          htmlFor={id}
                          className={cn(
                            "flex min-h-11 cursor-pointer items-center gap-3 rounded-xl border-[1.5px] px-3 py-2 text-base font-medium transition-colors",
                            etapa === e ? "border-primary bg-rojo-suave/60" : "border-border bg-card hover:bg-muted",
                          )}
                        >
                          <RadioGroupItem value={e} id={id} className="size-5" />
                          {etiquetaEtapa(e)}
                        </Label>
                      )
                    })}
                  </div>
                </div>
              ))}
            </RadioGroup>

            <DialogFooter>
              <Button type="button" variant="outline" onClick={() => cambiarAbierto(false)}>
                Cancelar
              </Button>
              <Button type="submit" disabled={!etapa}>
                <Play className="fill-current" aria-hidden="true" />
                Empezar
              </Button>
            </DialogFooter>
          </form>
        </DialogContent>
      </Dialog>
    </>
  )
}
