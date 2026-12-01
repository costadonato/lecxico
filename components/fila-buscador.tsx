"use client"

import type React from "react"
import { Search } from "lucide-react"
import { Input } from "@/components/ui/input"
import { cn } from "@/lib/utils"

/**
 * Fila del buscador de las tablas de niños (/test, /entrenar y el paso
 * "Niño" de /tareas/nueva): el campo de búsqueda a la izquierda y, si hay,
 * una acción a la derecha, justo arriba de la columna "Acción" de la tabla
 * (el botón "Probar…" del modo prueba). En el teléfono, la acción va debajo
 * del buscador, a todo el ancho. Sin `onBuscar` (no hay niños para buscar)
 * queda solo la acción.
 */
export function FilaBuscador({
  busqueda = "",
  onBuscar,
  accion,
}: {
  busqueda?: string
  onBuscar?: (valor: string) => void
  accion?: React.ReactNode
}) {
  if (!onBuscar && !accion) return null
  return (
    <div className={cn("flex flex-col gap-3 md:flex-row md:items-center", onBuscar ? "md:justify-between" : "md:justify-end")}>
      {onBuscar && (
        <div className="relative w-full md:max-w-md">
          <Search className="pointer-events-none absolute left-4 top-1/2 size-5 -translate-y-1/2 text-muted-foreground" />
          <Input
            value={busqueda}
            onChange={(e) => onBuscar(e.target.value)}
            placeholder="Buscar por nombre, apellido o usuario"
            className="h-12 rounded-full pl-12 shadow-suave"
            aria-label="Buscar niño"
          />
        </div>
      )}
      {accion}
    </div>
  )
}
