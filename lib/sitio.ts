/** URL pública del sitio. Se configura con NEXT_PUBLIC_SITE_URL. */
export const SITIO_URL = process.env.NEXT_PUBLIC_SITE_URL ?? "https://lecxico-three.vercel.app"

/**
 * Plantilla del título de cada pantalla (WCAG 2.4.2): "Mis niños - Lecxico".
 * Cada layout de segmento usa `{ default: "…", template: PLANTILLA_TITULO }`:
 * con un título de texto solo, las pantallas anidadas debajo perderían la
 * plantilla (Next la pasa de un segmento al siguiente).
 */
export const PLANTILLA_TITULO = "%s - Lecxico"
