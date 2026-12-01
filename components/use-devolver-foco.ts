"use client"

import { useCallback, useLayoutEffect, useRef, type RefObject } from "react"

/**
 * Devuelve el foco al cerrar un diálogo controlado (sin Trigger), WCAG 2.4.3.
 * Radix devuelve el foco al Trigger; sin Trigger, queda en el body.
 *
 * - Al abrir, guarda el elemento que tenía el foco. Es un layout effect: corre
 *   antes de que el diálogo mueva el foco adentro.
 * - Al cerrar (onCloseAutoFocus del contenido), se lo devuelve.
 * - Si ese elemento ya no está en el documento (la acción sacó la fila, o
 *   estaba en un popover que se cerró), el foco va a `alternativa` y, si no
 *   hay, al h1 de la página (con tabIndex=-1, para poder enfocarlo).
 *
 *   const alCerrar = useDevolverFoco(abierto)
 *   <AlertDialogContent onCloseAutoFocus={alCerrar}>
 */
export function useDevolverFoco(abierto: boolean, alternativa?: RefObject<HTMLElement | null>) {
  const origen = useRef<HTMLElement | null>(null)

  useLayoutEffect(() => {
    if (!abierto) return
    const activo = document.activeElement
    origen.current = activo instanceof HTMLElement && activo !== document.body ? activo : null
  }, [abierto])

  return useCallback(
    (evento: Event) => {
      evento.preventDefault()
      const previo = origen.current
      origen.current = null
      // Un elemento sacado, deshabilitado u oculto no toma el foco: se prueba el siguiente.
      const enfocar = (el: HTMLElement | null | undefined) => {
        if (!el?.isConnected) return false
        el.focus()
        return document.activeElement === el
      }
      if (enfocar(previo) || enfocar(alternativa?.current)) return
      const titulo = document.querySelector<HTMLElement>("main h1") ?? document.querySelector<HTMLElement>("h1")
      if (titulo && !titulo.hasAttribute("tabindex")) titulo.tabIndex = -1
      enfocar(titulo)
    },
    [alternativa],
  )
}
