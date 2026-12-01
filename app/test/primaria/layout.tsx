import type { Metadata } from "next"
import type { ReactNode } from "react"
import { PLANTILLA_TITULO } from "@/lib/sitio"

// Título de la pestaña (WCAG 2.4.2). La página es de cliente y no puede
// exportar metadata. El layout de arriba le agrega " - Lecxico", y el template
// se lo pasa a las pantallas anidadas debajo de esta.
export const metadata: Metadata = { title: { default: "Evaluación — nivel primario", template: PLANTILLA_TITULO } }

export default function Layout({ children }: { children: ReactNode }) {
  return children
}
