import type { Metadata } from "next"
import type { ReactNode } from "react"
import { tituloJuego } from "@/lib/entrenamiento/presentacion"
import { PLANTILLA_TITULO } from "@/lib/sitio"

// Título de la pestaña (WCAG 2.4.2): "Probar: <juego>".
export async function generateMetadata({ params }: { params: Promise<{ juego: string }> }): Promise<Metadata> {
  const { juego } = await params
  return { title: { default: `Probar: ${tituloJuego(juego)}`, template: PLANTILLA_TITULO } }
}

export default function Layout({ children }: { children: ReactNode }) {
  return children
}
