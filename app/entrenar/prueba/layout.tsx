import type { Metadata } from "next"
import type { ReactNode } from "react"
import { PLANTILLA_TITULO } from "@/lib/sitio"

// Título de la pestaña (WCAG 2.4.2). La página es de cliente y no puede
// exportar metadata. El template se lo pasa al juego de prueba.
export const metadata: Metadata = { title: { default: "Probar entrenamientos", template: PLANTILLA_TITULO } }

export default function Layout({ children }: { children: ReactNode }) {
  return children
}
