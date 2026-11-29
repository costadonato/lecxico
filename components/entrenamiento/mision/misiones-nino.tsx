"use client"

import Link from "next/link"
import { Play } from "lucide-react"
import { Emoji } from "@/components/entrenamiento/dibujo"
import { ItemCascada, ListaCascada } from "@/components/motion/lista-cascada"
import { Personaje } from "@/components/personajes/personaje"
import { JUEGOS, type Nivel } from "@/lib/entrenamiento/juegos"
import { misionesDelNivel } from "@/lib/entrenamiento/misiones"

/**
 * "Misiones de Lex y Lumo" en /entrenamiento (S15b): las 3 misiones
 * genéricas del nivel, sin candados (se juegan y se repiten siempre) y sin
 * marca de cumplidas (el niño no lee partidas).
 */
export function MisionesNino({ nivel }: { nivel: Nivel }) {
  const misiones = misionesDelNivel(nivel)
  return (
    <section aria-labelledby="titulo-misiones" className="space-y-4">
      <h2 id="titulo-misiones" className="text-xl font-bold text-foreground sm:text-2xl">
        Misiones de Lex y Lumo
      </h2>
      <ListaCascada as="ul" className="grid grid-cols-1 gap-5 md:grid-cols-3">
        {misiones.map((m, n) => {
          const idTitulo = `mision-${m.codigo}`
          return (
            <ItemCascada as="li" key={m.codigo} className="h-full">
              <article
                aria-labelledby={idTitulo}
                className="flex h-full flex-col gap-4 overflow-hidden rounded-[2rem] border-2 border-white bg-card p-5 shadow-media"
              >
                <div className="flex items-center gap-3">
                  <div aria-hidden="true" className="grid size-20 shrink-0 place-items-center rounded-2xl bg-lavanda-suave">
                    {n % 2 === 0 ? (
                      <Personaje personaje="lex" pose="volando" animacion="ninguna" decorativo sombra={false} claseImagen="w-16" />
                    ) : (
                      <Personaje personaje="lumo" pose="holograma" animacion="ninguna" decorativo sombra={false} claseImagen="w-16" />
                    )}
                  </div>
                  <h3 id={idTitulo} className="text-xl font-bold leading-snug text-foreground">
                    {m.titulo}
                  </h3>
                </div>
                <ol aria-label="Desafíos" className="flex items-center gap-2">
                  {m.juegos.map((j, i) => (
                    <li key={j} className="flex items-center gap-2">
                      {i > 0 && <span aria-hidden="true" className="h-1 w-3 rounded-full bg-border" />}
                      <span className="grid size-12 place-items-center rounded-xl bg-muted/70" title={JUEGOS[j].nombre}>
                        <Emoji char={JUEGOS[j].icono} className="size-9" />
                        <span className="sr-only">
                          Desafío {i + 1}: {JUEGOS[j].nombre}
                        </span>
                      </span>
                    </li>
                  ))}
                </ol>
                <Link
                  href={`/entrenamiento/misiones/${m.codigo}`}
                  aria-label={`Empezar la misión ${m.titulo}`}
                  className="mt-auto inline-flex min-h-12 items-center justify-center gap-2 rounded-full bg-primary px-5 text-base font-bold text-primary-foreground shadow-boton outline-none focus-visible:ring-4 focus-visible:ring-ring/50"
                >
                  <Play className="size-4 fill-current" aria-hidden="true" />
                  Empezar misión
                </Link>
              </article>
            </ItemCascada>
          )
        })}
      </ListaCascada>
    </section>
  )
}
