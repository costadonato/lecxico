"use client"

import { useRef, useState } from "react"
import { Download, Loader2 } from "lucide-react"
import { toast } from "sonner"
import { Button } from "@/components/ui/button"
import { Card, CardContent } from "@/components/ui/card"
import { MensajeAlerta } from "@/components/mensaje-alerta"
import { Personaje } from "@/components/personajes/personaje"
import { abrirInformeTutor } from "@/lib/informes/acciones-tutor"
import { construirInforme } from "@/lib/informes/modelo"

const NO_SE_PUDO_GENERAR = "No se pudo generar el informe. Probá de nuevo."

/**
 * Pantalla del enlace del informe del tutor (/informe/[token], S17b): Lex,
 * el nombre del niño y "Descargar informe (PDF)". Cada toque llama a
 * abrirInformeTutor, que valida el enlace en la base y registra el acceso;
 * el PDF se arma en el navegador con la foto del pedido (variante "tutor",
 * mismo generador de S17a, cargado con import() al tocar el botón).
 */
export function DescargaInformeTutor({ token, nombre }: { token: string; nombre: string | null }) {
  const [descargando, setDescargando] = useState(false)
  const [error, setError] = useState<string | null>(null)
  const enCurso = useRef(false)

  const descargar = async () => {
    if (enCurso.current) return
    enCurso.current = true
    setDescargando(true)
    setError(null)
    try {
      const r = await abrirInformeTutor(token)
      if (!r.ok) {
        setError(r.error)
        return
      }
      const modelo = construirInforme(r.foto, null, "tutor", new Date(r.pedidoAt))
      const { descargarInforme } = await import("@/components/informes/pdf/generar")
      await descargarInforme(modelo)
      toast.success("Informe descargado")
    } catch (e) {
      console.error("descargar informe del tutor:", e instanceof Error ? e.message : e)
      setError(NO_SE_PUDO_GENERAR)
    } finally {
      enCurso.current = false
      setDescargando(false)
    }
  }

  return (
    <Card>
      <CardContent className="flex flex-col items-center gap-6 py-8 text-center sm:flex-row sm:items-center sm:text-left">
        <Personaje personaje="lex" pose="alentando" claseImagen="w-28 sm:w-32" animacion="flotarSuave" prioridad />
        <div className="flex min-w-0 flex-1 flex-col items-center gap-4 sm:items-start">
          <div className="space-y-2">
            <h2 className="text-balance text-2xl font-bold">{nombre ? `Informe de ${nombre}` : "Informe para el tutor"}</h2>
            <p className="text-base text-muted-foreground">
              Tiene las evaluaciones, los juegos y las tareas. Se descarga en PDF.
            </p>
          </div>
          <Button type="button" size="lg" onClick={descargar} disabled={descargando} aria-busy={descargando}>
            {descargando ? (
              <Loader2 className="mr-2 size-5 animate-spin motion-reduce:animate-none" aria-hidden="true" />
            ) : (
              <Download className="mr-2 size-5" aria-hidden="true" />
            )}
            {descargando ? "Preparando el informe…" : "Descargar informe (PDF)"}
          </Button>
          <div aria-live="polite" className="w-full">
            {error && <MensajeAlerta tipo="error" texto={error} />}
          </div>
        </div>
      </CardContent>
    </Card>
  )
}
