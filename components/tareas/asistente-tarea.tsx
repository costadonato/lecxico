"use client"

import { useCallback, useEffect, useRef, useState, type ReactNode } from "react"
import { useRouter } from "next/navigation"
import { ArrowLeft, ArrowRight, Check, Loader2, Pencil } from "lucide-react"
import { toast } from "sonner"
import { Button } from "@/components/ui/button"
import { Checkbox } from "@/components/ui/checkbox"
import { Input } from "@/components/ui/input"
import { Label } from "@/components/ui/label"
import { RadioGroup, RadioGroupItem } from "@/components/ui/radio-group"
import { TablaNinosVinculados } from "@/components/entrenamiento/tabla-ninos-entrenar"
import { Emoji } from "@/components/entrenamiento/dibujo"
import { Cargando } from "@/components/estados"
import { MensajeAlerta } from "@/components/mensaje-alerta"
import { PaginaApp } from "@/components/pagina-app"
import { PanelTarea, PasoJuegos } from "@/components/tareas/paso-juegos"
import { SelectorFecha } from "@/components/tareas/selector-fecha"
import { TestBandaNino } from "@/components/test-banda-nino"
import type { PerfilPagina } from "@/lib/auth/use-perfil-pagina"
import { createClient } from "@/lib/supabase/client"
import { hoyAr, sumarDias } from "@/lib/fechas"
import { JUEGOS, type CodigoJuego, type FichaJuego, type Grado } from "@/lib/entrenamiento/juegos"
import { gradoDe, gradosHabilitados, type GradosHabilitados } from "@/lib/entrenamiento/partidas"
import { cargarNinoParaEntrenar, cargarRecomendacion, type NinoParaEntrenar, type RecomendacionNino } from "@/lib/ninos/detalle"
import { crearTarea } from "@/lib/tareas/datos"
import {
  DIAS_TAREA_POR_DEFECTO,
  MAX_NOMBRE_TAREA,
  ajustarATipo,
  alternarJuego,
  armarItems,
  cambiarGrado,
  esJuegoAsignable,
  fechasPorDefecto,
  fechasValidas,
  moverJuego,
  seleccionCompleta,
  rangoCalendario,
  textoLetra,
  textoPeriodo,
  validarFechasTarea,
  type JuegoElegido,
  type LetraTarea,
  type TipoTarea,
} from "@/lib/tareas/tareas"
import { NIVEL_LABEL, nivelParaEtapa } from "@/lib/test/bloques"
import { useSalidaDelTest, type TextosSalida } from "@/lib/test/use-salida-test"
import { cn } from "@/lib/utils"

type Paso = 1 | 2 | 3 | 4
const PASOS: { n: Paso; nombre: string }[] = [
  { n: 1, nombre: "Niño" },
  { n: 2, nombre: "Juegos" },
  { n: 3, nombre: "Configuración" },
  { n: 4, nombre: "Revisar" },
]

const TEXTOS_SALIDA: TextosSalida = {
  titulo: "¿Salir sin asignar la tarea?",
  descripcion: "La tarea no se guarda.",
  confirmar: "Salir",
  cancelar: "Seguir armando",
}

interface NinoElegido {
  datos: NinoParaEntrenar
  grados: GradosHabilitados
  recomendacion: RecomendacionNino
}

/** El niño con su grado habilitado por juego y su recomendación. null si no hay vínculo activo. */
async function cargarNino(ninoId: string): Promise<NinoElegido | null> {
  const r = await cargarNinoParaEntrenar(ninoId)
  if (r.estado === "sin-acceso") return null
  const [grados, recomendacion] = await Promise.all([
    gradosHabilitados(createClient(), ninoId),
    cargarRecomendacion(ninoId, r.datos.nino.etapa_escolar),
  ])
  return { datos: r.datos, grados, recomendacion }
}

/**
 * Asignar una tarea para el hogar (S15a): una sola página con 4 pasos
 * (niño, juegos, configuración y revisión). El estado se conserva al ir y
 * volver entre pasos. `ninoInicial` saltea el paso 1; `juegoInicial` llega
 * con ese juego elegido (si es asignable para el nivel del niño); `volver`
 * es a dónde ir al cancelar o al terminar (ya filtrado con rutaSegura).
 */
export function AsistenteTarea({
  pagina,
  ninoInicial,
  juegoInicial,
  volver,
}: {
  pagina: PerfilPagina
  ninoInicial: string | null
  juegoInicial: string | null
  volver: string
}) {
  const router = useRouter()
  const hoy = hoyAr()
  const perfilListo = pagina.estado === "listo"

  const [paso, setPaso] = useState<Paso>(ninoInicial ? 2 : 1)
  const [nino, setNino] = useState<NinoElegido | null>(null)
  const [cargandoNino, setCargandoNino] = useState(Boolean(ninoInicial))
  const [errorNino, setErrorNino] = useState<string | null>(null)
  const [seleccion, setSeleccion] = useState<JuegoElegido[]>([])
  const [tipo, setTipo] = useState<TipoTarea>("juegos")
  const [avisoTipo, setAvisoTipo] = useState<string | null>(null)
  const [nombre, setNombre] = useState("")
  const [letra, setLetra] = useState<LetraTarea>("mayuscula")
  const [desde, setDesde] = useState<string | null>(fechasPorDefecto(hoy).desde)
  const [limite, setLimite] = useState<string | null>(fechasPorDefecto(hoy).limite)
  const [limiteTocado, setLimiteTocado] = useState(false)
  const [aceptaTardias, setAceptaTardias] = useState(false)
  const [enviando, setEnviando] = useState(false)
  const [errorEnvio, setErrorEnvio] = useState<string | null>(null)
  const enviado = useRef(false)

  const conCambios = seleccion.length > 0 || nombre.trim() !== ""
  const { salir, dialogo } = useSalidaDelTest(conCambios && !enviado.current, TEXTOS_SALIDA)

  /** Aplica un niño recién cargado: letra por defecto y juegos que siguen siendo de su nivel. */
  const aplicarNino = useCallback(
    (elegido: NinoElegido, conJuego: string | null) => {
      const nivel = nivelParaEtapa(elegido.datos.nino.etapa_escolar)
      setNino(elegido)
      setLetra(elegido.datos.nino.letra_entrenamiento ?? "mayuscula")
      setSeleccion((s) => {
        const vigentes = s.filter((j) => esJuegoAsignable(j.juego, nivel))
        if (vigentes.length === 0 && esJuegoAsignable(conJuego, nivel)) {
          return [{ juego: conJuego, grado: gradoDe(elegido.grados, conJuego) }]
        }
        return vigentes
      })
    },
    [],
  )

  // ?nino=<id>: se carga al empezar; sin vínculo activo, aviso y vuelta a /tareas.
  useEffect(() => {
    if (!perfilListo || !ninoInicial) return
    let cancelado = false
    cargarNino(ninoInicial)
      .then((elegido) => {
        if (cancelado) return
        if (!elegido) {
          toast.error("No tenés un vínculo activo con ese niño.")
          return router.replace("/tareas")
        }
        aplicarNino(elegido, juegoInicial)
        setCargandoNino(false)
      })
      .catch((e) => {
        console.error("tarea nueva:", e)
        if (!cancelado) {
          setErrorNino("No se pudieron cargar los datos del niño. Recargá la página.")
          setCargandoNino(false)
        }
      })
    return () => {
      cancelado = true
    }
  }, [perfilListo, ninoInicial, juegoInicial, aplicarNino, router])

  const elegirNino = async (ninoId: string) => {
    setErrorNino(null)
    setCargandoNino(true)
    try {
      const elegido = await cargarNino(ninoId)
      if (!elegido) {
        setErrorNino("No tenés un vínculo activo con ese niño.")
      } else {
        aplicarNino(elegido, juegoInicial)
        irA(2)
      }
    } catch (e) {
      console.error("elegir niño:", e)
      setErrorNino("No se pudieron cargar los datos del niño. Probá de nuevo.")
    } finally {
      setCargandoNino(false)
    }
  }

  // Al cambiar de paso, el foco va al título del paso (lo anuncia el lector de pantalla).
  const tituloPaso = useRef<HTMLHeadingElement>(null)
  const [moverFoco, setMoverFoco] = useState(false)
  const irA = (n: Paso) => {
    setPaso(n)
    setMoverFoco(true)
  }
  useEffect(() => {
    if (!moverFoco) return
    tituloPaso.current?.focus()
    setMoverFoco(false)
  }, [moverFoco, paso])

  const errores = validarFechasTarea({ desde, limite, hoy })
  const rango = rangoCalendario(hoy, desde)
  const nombreNino = nino ? `${nino.datos.perfil.nombre} ${nino.datos.perfil.apellido}` : ""
  const nivel = nino ? nivelParaEtapa(nino.datos.nino.etapa_escolar) : null

  /** Juegos sueltos o misión: al pasar a misión con más de 3, quedan los 3 primeros y se avisa. */
  const cambiarTipo = (nuevo: TipoTarea) => {
    if (nuevo === tipo) return
    const { seleccion: ajustada, recortada } = ajustarATipo(seleccion, nuevo)
    setTipo(nuevo)
    setSeleccion(ajustada)
    setAvisoTipo(recortada ? "Una misión lleva 3 juegos: quedaron los 3 primeros que elegiste." : null)
  }

  const cambiarDesde = (fecha: string) => {
    setDesde(fecha)
    // Mientras no la tocó, la fecha límite acompaña: 7 días después de "Desde".
    if (!limiteTocado) setLimite(sumarDias(fecha, DIAS_TAREA_POR_DEFECTO))
  }

  const asignar = async () => {
    if (!nino || enviando || enviado.current) return
    setEnviando(true)
    setErrorEnvio(null)
    const mision = tipo === "mision"
    try {
      await crearTarea(createClient(), {
        ninoId: nino.datos.perfil.id,
        juegos: armarItems(seleccion),
        desde: desde!,
        limite: limite!,
        letra,
        aceptaTardias,
        nombre: nombre.trim() || null,
        esMision: mision,
      })
      enviado.current = true
      toast.success(`Le asignaste la tarea a ${nino.datos.perfil.nombre}.`)
      router.replace(volver)
    } catch (e) {
      setErrorEnvio(e instanceof Error ? e.message : "No se pudo asignar la tarea. Probá de nuevo.")
      setEnviando(false)
    }
  }

  const puedeSeguir = paso === 1 ? nino !== null && !cargandoNino : paso === 2 ? seleccionCompleta(seleccion, tipo) : paso === 3 ? fechasValidas(errores) && nombre.trim().length <= MAX_NOMBRE_TAREA : true

  const contenido = () => {
    if (cargandoNino && ninoInicial && !nino) return <Cargando texto="Cargando los datos del niño…" />
    if (paso === 1) {
      return (
        <div className="space-y-4">
          {errorNino && <MensajeAlerta tipo="error" texto={errorNino} />}
          {cargandoNino ? (
            <Cargando texto="Cargando los datos del niño…" />
          ) : (
            <TablaNinosVinculados
              tituloVacio="Todavía no hay niños para asignarles tareas."
              textoVacio="Solo podés asignar tareas a niños con los que tenés un vínculo activo."
              accion={(n) => (
                <Button size="sm" onClick={() => elegirNino(n.nino_id)} aria-label={`Elegir a ${n.nombre} ${n.apellido}`}>
                  Elegir
                </Button>
              )}
            />
          )}
        </div>
      )
    }
    if (!nino || !nivel) return errorNino ? <MensajeAlerta tipo="error" texto={errorNino} /> : null

    if (paso === 2) {
      return (
        <div className="grid gap-6 pb-24 lg:grid-cols-[1fr_19rem] lg:items-start lg:pb-0">
          <div className="min-w-0 space-y-6">
            <SelectorTipo tipo={tipo} onCambiar={cambiarTipo} aviso={avisoTipo} />
            <PasoJuegos
              nivel={nivel}
              grados={nino.grados}
              recomendacion={nino.recomendacion}
              seleccion={seleccion}
              tipo={tipo}
              onAlternar={(j: FichaJuego) => setSeleccion((s) => alternarJuego(s, j.codigo, gradoDe(nino.grados, j.codigo), tipo))}
              onGrado={(j: FichaJuego, g: Grado) => setSeleccion((s) => cambiarGrado(s, j.codigo, g))}
            />
          </div>
          <PanelTarea
            seleccion={seleccion}
            tipo={tipo}
            onQuitar={(j) => setSeleccion((s) => s.filter((x) => x.juego !== j.juego))}
            onMover={(j, paso) => setSeleccion((s) => moverJuego(s, j.juego, paso))}
          />
        </div>
      )
    }

    if (paso === 3) {
      return (
        <div className="vidrio-fuerte max-w-2xl space-y-7 rounded-3xl p-5 sm:p-7">
          <div className="space-y-1.5">
            <Label htmlFor="nombre-tarea" className="text-base">
              Nombre <span className="font-normal text-muted-foreground">(opcional)</span>
            </Label>
            <Input
              id="nombre-tarea"
              value={nombre}
              maxLength={MAX_NOMBRE_TAREA}
              placeholder={tipo === "mision" ? "Misión de Lex y Lumo" : "Tarea para el hogar"}
              onChange={(e) => setNombre(e.target.value)}
              aria-describedby="contador-nombre"
              className="h-12 bg-white/90 text-base"
            />
            <p id="contador-nombre" className="text-right text-sm text-muted-foreground">
              {nombre.length} de {MAX_NOMBRE_TAREA} caracteres
            </p>
          </div>

          <fieldset className="space-y-2">
            <legend className="text-base font-medium">Letra de los juegos</legend>
            <RadioGroup
              value={letra}
              onValueChange={(v) => setLetra(v as LetraTarea)}
              aria-describedby="ayuda-letra"
              className="flex flex-wrap gap-3"
            >
              {(["mayuscula", "minuscula"] as const).map((l) => (
                <Label
                  key={l}
                  htmlFor={`letra-${l}`}
                  className={cn(
                    "flex min-h-12 cursor-pointer items-center gap-3 rounded-2xl border-2 bg-white/90 px-4 normal-case",
                    letra === l ? "border-lavanda-fuerte" : "border-border",
                  )}
                >
                  <RadioGroupItem id={`letra-${l}`} value={l} />
                  <span className="text-base font-semibold">{textoLetra(l)}</span>
                  <span aria-hidden="true" className="rounded-lg bg-lavanda-suave px-2 text-lg font-bold text-lavanda-fuerte">
                    {l === "mayuscula" ? "A" : "a"}
                  </span>
                </Label>
              ))}
            </RadioGroup>
            <p id="ayuda-letra" className="text-sm text-muted-foreground">
              El niño juega toda la tarea con esta letra.
            </p>
          </fieldset>

          <div className="grid gap-5 sm:grid-cols-2">
            <SelectorFecha
              id="fecha-desde"
              etiqueta="Desde"
              valor={desde}
              onCambiar={cambiarDesde}
              min={rango.desdeMin}
              ayuda="El niño la ve a partir de este día."
              error={errores.desde}
            />
            <SelectorFecha
              id="fecha-limite"
              etiqueta="Fecha límite"
              valor={limite}
              onCambiar={(f) => {
                setLimite(f)
                setLimiteTocado(true)
              }}
              min={rango.limiteMin}
              max={rango.limiteMax}
              ayuda="Último día para hacerla."
              error={errores.limite}
            />
          </div>

          <div className="flex items-start gap-3">
            <Checkbox
              id="acepta-tardias"
              checked={aceptaTardias}
              onCheckedChange={(v) => setAceptaTardias(v === true)}
              aria-describedby="ayuda-tardias"
              className="mt-0.5 size-6 bg-white"
            />
            <div className="space-y-1">
              <Label htmlFor="acepta-tardias" className="text-base">
                Aceptar entregas fuera de término
              </Label>
              <p id="ayuda-tardias" className="text-sm text-muted-foreground">
                Si la marcás, el niño puede terminarla después de la fecha límite. Si no, la tarea se cierra ese día.
              </p>
            </div>
          </div>
        </div>
      )
    }

    // Paso 4
    return (
      <div className="vidrio-fuerte max-w-2xl space-y-5 rounded-3xl p-5 sm:p-7">
        <dl className="divide-y divide-border/70">
          <FilaResumen titulo="Niño" onCambiar={() => irA(1)}>
            {nombreNino} · Nivel {NIVEL_LABEL[nivel]}
          </FilaResumen>
          {tipo === "mision" && (
            <FilaResumen titulo="Tipo de tarea" onCambiar={() => irA(2)}>
              Misión de Lex y Lumo
              <span className="block text-sm font-normal text-muted-foreground">La historia se elige sola al asignarla.</span>
            </FilaResumen>
          )}
          <FilaResumen titulo={tipo === "mision" ? "Desafíos" : "Juegos"} onCambiar={() => irA(2)}>
            <ol className="space-y-1.5">
              {seleccion.map((s, i) => (
                <li key={s.juego} className="flex items-center gap-2">
                  <span className="text-sm font-bold text-muted-foreground">{tipo === "mision" ? `Desafío ${i + 1}` : i + 1}</span>
                  <Emoji char={JUEGOS[s.juego as CodigoJuego].icono} className="size-6" />
                  <span>
                    {JUEGOS[s.juego].nombre} · Grado {s.grado}
                  </span>
                </li>
              ))}
            </ol>
          </FilaResumen>
          <FilaResumen titulo="Nombre" onCambiar={() => irA(3)}>
            {nombre.trim() || (
              <span className="text-muted-foreground">{tipo === "mision" ? "Misión de Lex y Lumo" : "Tarea para el hogar"}</span>
            )}
          </FilaResumen>
          <FilaResumen titulo="Letra" onCambiar={() => irA(3)}>
            <span className="normal-case">{textoLetra(letra)}</span>
          </FilaResumen>
          <FilaResumen titulo="Fechas" onCambiar={() => irA(3)}>
            {desde && limite ? textoPeriodo(desde, limite) : "—"}
          </FilaResumen>
          <FilaResumen titulo="Entregas fuera de término" onCambiar={() => irA(3)}>
            {aceptaTardias ? "Se aceptan" : "No se aceptan: la tarea se cierra el día límite"}
          </FilaResumen>
        </dl>
        <div aria-live="polite">{errorEnvio && <MensajeAlerta tipo="error" texto={errorEnvio} />}</div>
      </div>
    )
  }

  const listo = !(cargandoNino && ninoInicial && !nino)

  return (
    <PaginaApp
      pagina={pagina}
      titulo="Asignar una tarea para el hogar"
      ancho="max-w-6xl"
      volverA={volver}
      onVolver={() => salir(volver)}
    >
      {() => (
        <div className="space-y-6">
          <IndicadorPasos paso={paso} />
          {nino && nivel && paso > 1 && (
            <div className="-mx-4">
              <TestBandaNino nino={nino.datos.perfil} nivel={nivel} prefijo="Tarea para" />
            </div>
          )}
          <h2 ref={tituloPaso} tabIndex={-1} className="text-xl font-bold outline-none sm:text-2xl">
            {paso === 1 && "Elegí el niño"}
            {paso === 2 && "Elegí los juegos"}
            {paso === 3 && "Configurá la tarea"}
            {paso === 4 && "Revisá y asigná"}
          </h2>

          {contenido()}

          {listo && (
            <div className="flex flex-wrap items-center justify-between gap-3 border-t border-border/60 pt-5">
              <Button
                variant="outline"
                size="lg"
                onClick={() => (paso === 1 ? salir(volver) : irA((paso - 1) as Paso))}
                disabled={enviando}
              >
                <ArrowLeft className="mr-2 size-4" aria-hidden="true" />
                Volver
              </Button>
              {paso < 4 ? (
                <Button size="lg" onClick={() => irA((paso + 1) as Paso)} disabled={!puedeSeguir}>
                  Seguir
                  <ArrowRight className="ml-2 size-4" aria-hidden="true" />
                </Button>
              ) : (
                <Button size="lg" onClick={asignar} disabled={enviando || !fechasValidas(errores) || !seleccionCompleta(seleccion, tipo)}>
                  {enviando ? (
                    <Loader2 className="mr-2 size-4 animate-spin" aria-hidden="true" />
                  ) : (
                    <Check className="mr-2 size-4" aria-hidden="true" />
                  )}
                  {enviando ? "Asignando…" : "Asignar tarea"}
                </Button>
              )}
            </div>
          )}
          {dialogo}
        </div>
      )}
    </PaginaApp>
  )
}

/** "Paso N de 4" con los nombres; el actual con aria-current="step". */
function IndicadorPasos({ paso }: { paso: Paso }) {
  return (
    <nav aria-label="Pasos">
      <p className="mb-2 text-sm font-semibold text-muted-foreground">
        Paso {paso} de {PASOS.length}
      </p>
      <ol className="grid grid-cols-4 gap-2">
        {PASOS.map((p) => {
          const actual = p.n === paso
          const hecho = p.n < paso
          return (
            <li
              key={p.n}
              aria-current={actual ? "step" : undefined}
              className={cn(
                "flex flex-col gap-1.5 rounded-2xl border px-2 py-2 text-xs font-semibold sm:flex-row sm:items-center sm:px-3 sm:text-sm",
                actual
                  ? "border-lavanda-fuerte bg-lavanda-suave text-lavanda-fuerte"
                  : hecho
                    ? "border-menta/50 bg-white/80 text-menta-fuerte"
                    : "border-border bg-white/70 text-muted-foreground",
              )}
            >
              <span
                aria-hidden="true"
                className={cn(
                  "grid size-6 shrink-0 place-items-center rounded-full text-xs font-bold",
                  actual ? "bg-lavanda-fuerte text-white" : hecho ? "bg-menta-fuerte text-white" : "bg-muted text-muted-foreground",
                )}
              >
                {hecho ? <Check className="size-3.5" strokeWidth={3} /> : p.n}
              </span>
              <span className="min-w-0 break-words">
                {p.nombre}
                {hecho && <span className="sr-only"> (hecho)</span>}
              </span>
            </li>
          )
        })}
      </ol>
    </nav>
  )
}

function FilaResumen({ titulo, onCambiar, children }: { titulo: string; onCambiar: () => void; children: ReactNode }) {
  return (
    <div className="flex flex-wrap items-start justify-between gap-3 py-3.5">
      <div className="min-w-0 flex-1 space-y-1">
        <dt className="text-sm font-semibold text-muted-foreground">{titulo}</dt>
        <dd className="font-medium">{children}</dd>
      </div>
      <Button variant="ghost" size="sm" onClick={onCambiar} aria-label={`Cambiar ${titulo.toLowerCase()}`} className="min-h-11">
        <Pencil className="mr-1.5 size-4" aria-hidden="true" />
        Cambiar
      </Button>
    </div>
  )
}

/** "Tipo de tarea": juegos sueltos (por defecto) o misión de Lex y Lumo (S15b). */
function SelectorTipo({ tipo, onCambiar, aviso }: { tipo: TipoTarea; onCambiar: (t: TipoTarea) => void; aviso: string | null }) {
  const opciones: { valor: TipoTarea; texto: string; ayuda: string }[] = [
    { valor: "juegos", texto: "Juegos sueltos", ayuda: "De 1 a 10 juegos, en el orden que quiera." },
    { valor: "mision", texto: "Misión de Lex y Lumo", ayuda: "3 juegos distintos, unidos por una historia." },
  ]
  return (
    <fieldset className="vidrio-fuerte space-y-3 rounded-3xl p-4 sm:p-5">
      <legend className="sr-only">Tipo de tarea</legend>
      <p aria-hidden="true" className="text-base font-semibold">
        Tipo de tarea
      </p>
      <RadioGroup value={tipo} onValueChange={(v) => onCambiar(v as TipoTarea)} className="grid gap-3 sm:grid-cols-2">
        {opciones.map((o) => (
          <Label
            key={o.valor}
            htmlFor={`tipo-${o.valor}`}
            className={cn(
              "flex min-h-14 cursor-pointer items-start gap-3 rounded-2xl border-2 bg-white/90 p-3",
              tipo === o.valor ? "border-lavanda-fuerte" : "border-border",
            )}
          >
            <RadioGroupItem id={`tipo-${o.valor}`} value={o.valor} className="mt-1" />
            <span className="space-y-0.5">
              <span className="block text-base font-semibold">{o.texto}</span>
              <span className="block text-sm font-normal text-muted-foreground">{o.ayuda}</span>
            </span>
          </Label>
        ))}
      </RadioGroup>
      <div aria-live="polite">{aviso && <MensajeAlerta tipo="info" texto={aviso} />}</div>
    </fieldset>
  )
}
