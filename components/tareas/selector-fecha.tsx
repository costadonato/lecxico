"use client"

import { useState } from "react"
import { es } from "date-fns/locale"
import { CalendarDays } from "lucide-react"
import { Button } from "@/components/ui/button"
import { Calendar } from "@/components/ui/calendar"
import { Label } from "@/components/ui/label"
import { Popover, PopoverContent, PopoverTrigger } from "@/components/ui/popover"
import { formatearFecha } from "@/lib/fechas"
import { cn } from "@/lib/utils"

const dos = (n: number) => String(n).padStart(2, "0")

/** "aaaa-mm-dd" → Date local (medianoche), como la usa react-day-picker. */
function aDate(fecha: string | null): Date | undefined {
  if (!fecha) return undefined
  const [a, m, d] = fecha.split("-").map(Number)
  return new Date(a, m - 1, d)
}

/** Date local → "aaaa-mm-dd". */
function deDate(d: Date): string {
  return `${d.getFullYear()}-${dos(d.getMonth() + 1)}-${dos(d.getDate())}`
}

/**
 * Campo de fecha (S15a): un botón que muestra dd/mm/aaaa y abre el
 * calendario de shadcn en un Popover, en español y con la semana desde el
 * lunes. Los días fuera de [min, max] quedan deshabilitados. El calendario
 * se maneja con el teclado (flechas, Inicio/Fin, Re Pág/Av Pág) y Escape
 * lo cierra. El error va debajo, unido con aria-describedby.
 */
export function SelectorFecha({
  id,
  etiqueta,
  valor,
  onCambiar,
  min,
  max,
  ayuda,
  error,
}: {
  id: string
  etiqueta: string
  valor: string | null
  onCambiar: (fecha: string) => void
  min: string
  max?: string | null
  ayuda?: string
  error?: string
}) {
  const [abierto, setAbierto] = useState(false)
  const seleccionada = aDate(valor)
  const idAyuda = `${id}-ayuda`
  const idError = `${id}-error`
  const describe = [ayuda ? idAyuda : null, error ? idError : null].filter(Boolean).join(" ") || undefined
  const minimo = aDate(min)!
  const maximo = aDate(max ?? null)

  return (
    <div className="space-y-1.5">
      <Label htmlFor={id} className="text-base">
        {etiqueta}
      </Label>
      <Popover open={abierto} onOpenChange={setAbierto}>
        <PopoverTrigger asChild>
          <Button
            id={id}
            type="button"
            variant="outline"
            aria-describedby={describe}
            aria-invalid={error ? true : undefined}
            className={cn(
              "h-12 w-full justify-start gap-2 bg-white/90 text-base font-semibold tabular-nums sm:w-64",
              !valor && "text-muted-foreground",
              error && "border-destructive",
            )}
          >
            <CalendarDays className="size-5" aria-hidden="true" />
            {valor ? formatearFecha(valor) : "Elegí una fecha"}
          </Button>
        </PopoverTrigger>
        <PopoverContent className="w-auto p-0" align="start">
          <Calendar
            mode="single"
            locale={es}
            weekStartsOn={1}
            selected={seleccionada}
            defaultMonth={seleccionada ?? minimo}
            onSelect={(d) => {
              if (!d) return
              onCambiar(deDate(d))
              setAbierto(false)
            }}
            disabled={maximo ? [{ before: minimo }, { after: maximo }] : { before: minimo }}
            startMonth={minimo}
            endMonth={maximo}
            autoFocus
            className="rounded-2xl [--cell-size:2.75rem]"
          />
        </PopoverContent>
      </Popover>
      {ayuda && (
        <p id={idAyuda} className="text-sm text-muted-foreground">
          {ayuda}
        </p>
      )}
      {error && (
        <p id={idError} className="text-sm font-semibold text-destructive">
          {error}
        </p>
      )}
    </div>
  )
}
