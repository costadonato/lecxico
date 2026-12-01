"use client"

import { useState, useCallback, useEffect, Suspense } from "react"
import { useRouter } from "next/navigation"
import { ArrowRight, Volume2 } from "lucide-react"
import { resumenPorcentual } from "@/lib/test/analisis"
import { BLOQUES_POR_NIVEL, BLOQUE_NOMBRES, bloqueCodigoPorOrden } from "@/lib/test/bloques"
import { DENOMINACION_POR_NIVEL, type EjercicioDenominacion as EjercicioDenominacionConfig } from "@/lib/test/denominacion-config"
import { resultadoBloqueDenominacion, type ResultadoEjercicio } from "@/lib/test/denominacion"
import { guardarTest } from "@/lib/test/guardar-test"
import { useAccesoTest } from "@/lib/test/use-acceso-test"
import { useSalidaDelTest } from "@/lib/test/use-salida-test"
import { Button } from "@/components/ui/button"
import { TestAccesoAviso } from "@/components/test-acceso-aviso"
import { BarraProgresoEvaluacion } from "@/components/test/barra-progreso-evaluacion"
import { BotonAudio } from "@/components/test/boton-audio"
import { BotonOpcion } from "@/components/test/boton-opcion"
import { EjercicioDenominacion } from "@/components/test/ejercicio-denominacion"
import { FinalEvaluacion } from "@/components/test/final-evaluacion"
import { MarcoEvaluacion } from "@/components/test/marco-evaluacion"
import { ChipEstimulo, TarjetaPregunta, TituloConsigna } from "@/components/test/tarjeta-pregunta"

/* ------------------------------------------------------------------ */
/*  TYPES                                                              */
/* ------------------------------------------------------------------ */
type QuestionType = "same_different" | "multiple_choice" | "syllable_count" | "letter_fill" | "word_image" | "syllable_match" | "sequence_order" | "denominacion"

interface Question {
  id: number
  block: number
  blockName: string
  type: QuestionType
  prompt: string
  options: string[]
  /** Correct option index (single-answer questions) */
  correctIndex?: number
  /** Extra context shown above the prompt (e.g. the two words to compare) */
  context?: string
  /** Words played (in order) for sequence_order questions — heard, not shown */
  sequence?: string[]
  /** Expected selection order (indices into options) for sequence_order questions */
  correctOrder?: number[]
  /** denominacion: la cuadrícula del ejercicio (lib/test/denominacion-config.ts) */
  ejercicio?: EjercicioDenominacionConfig
}

/** Denominación Rápida del nivel inicial: 2 cuadrículas, una tras otra. */
const DENOMINACION = DENOMINACION_POR_NIVEL.inicial

/* ------------------------------------------------------------------ */
/*  QUESTION DATA  (5 bloques)                                         */
/* ------------------------------------------------------------------ */
const questions: Question[] = [
  // ── Bloque 1: Discriminación Auditiva ──────────────────────────────
  { id: 1,  block: 1, blockName: "Discriminación Auditiva", type: "same_different", prompt: "¿Son la misma palabra?", context: "PALA — BALA", options: ["Iguales", "Diferentes"], correctIndex: 1 },
  { id: 2,  block: 1, blockName: "Discriminación Auditiva", type: "same_different", prompt: "¿Son la misma palabra?", context: "GATO — GATO", options: ["Iguales", "Diferentes"], correctIndex: 0 },
  { id: 3,  block: 1, blockName: "Discriminación Auditiva", type: "same_different", prompt: "¿Son la misma palabra?", context: "CAMA — CANA", options: ["Iguales", "Diferentes"], correctIndex: 1 },
  { id: 4,  block: 1, blockName: "Discriminación Auditiva", type: "same_different", prompt: "¿Son la misma palabra?", context: "TORO — LORO", options: ["Iguales", "Diferentes"], correctIndex: 1 },
  // Ejercicio B: escuchar la palabra y elegir la imagen correcta
  { id: 5,  block: 1, blockName: "Discriminación Auditiva", type: "word_image", prompt: "GATO", context: "¿Qué palabra escuchaste?", options: ["Pato", "Gato", "Ratón"], correctIndex: 1 },
  { id: 6,  block: 1, blockName: "Discriminación Auditiva", type: "word_image", prompt: "PELOTA", context: "¿Qué palabra escuchaste?", options: ["Pelota", "Manzana", "Luna"], correctIndex: 0 },

  // ── Bloque 2: Conciencia Fonológica ────────────────────────────────
  { id: 7,  block: 2, blockName: "Conciencia Fonológica", type: "multiple_choice", prompt: "¿Cuál empieza igual que MAMÁ?", options: ["MARIPOSA", "PATO", "SOL"], correctIndex: 0 },
  { id: 8,  block: 2, blockName: "Conciencia Fonológica", type: "multiple_choice", prompt: "¿Cuál empieza igual que SAPO?", options: ["NUBE", "SANDÍA", "PERRO"], correctIndex: 1 },
  { id: 9,  block: 2, blockName: "Conciencia Fonológica", type: "multiple_choice", prompt: "¿Cuál empieza igual que PELOTA?", options: ["ÁRBOL", "DADO", "PEZ"], correctIndex: 2 },

  // ── Bloque 3: Conciencia Silábica ──────────────────────────────────
  // Ejercicio D: contar sílabas
  { id: 10, block: 3, blockName: "Conciencia Silábica", type: "syllable_count", prompt: "¿Cuántas sílabas tiene la palabra GATO?", context: "GA-TO", options: ["1", "2", "3"], correctIndex: 1 },
  { id: 11, block: 3, blockName: "Conciencia Silábica", type: "syllable_count", prompt: "¿Cuántas sílabas tiene la palabra NENA?", context: "NE-NA", options: ["1", "2", "3"], correctIndex: 1 },
  { id: 12, block: 3, blockName: "Conciencia Silábica", type: "syllable_count", prompt: "¿Cuántas sílabas tiene la palabra CAMA?", context: "CA-MA", options: ["1", "2", "3"], correctIndex: 1 },
  { id: 13, block: 3, blockName: "Conciencia Silábica", type: "syllable_count", prompt: "¿Cuántas sílabas tiene la palabra PAN?", context: "PAN", options: ["1", "2", "3"], correctIndex: 0 },
  // Ejercicio E: elegir la palabra que empieza con la misma sílaba inicial
  { id: 14, block: 3, blockName: "Conciencia Silábica", type: "syllable_match", prompt: "PELOTA", options: ["Pera", "Silla", "Casa"], correctIndex: 0 },
  { id: 15, block: 3, blockName: "Conciencia Silábica", type: "syllable_match", prompt: "MAMÁ", options: ["Mano", "Pato", "Sol"], correctIndex: 0 },
  { id: 16, block: 3, blockName: "Conciencia Silábica", type: "syllable_match", prompt: "MATE", options: ["Casa", "Manzana", "Luna"], correctIndex: 1 },

  // ── Bloque 4: Memoria Auditiva (Ejercicio F: recordar el orden) ──
  { id: 17, block: 4, blockName: "Memoria Auditiva", type: "sequence_order", prompt: "Marca las palabras en el orden en que las escuchaste.", sequence: ["SOL", "PAN"], options: ["Pan", "Sol"], correctOrder: [1, 0] },
  { id: 18, block: 4, blockName: "Memoria Auditiva", type: "sequence_order", prompt: "Marca las palabras en el orden en que las escuchaste.", sequence: ["GATO", "CASA", "PATO"], options: ["Pato", "Gato", "Casa"], correctOrder: [1, 2, 0] },
  { id: 19, block: 4, blockName: "Memoria Auditiva", type: "sequence_order", prompt: "Marca las palabras en el orden en que las escuchaste.", sequence: ["SILLA", "SOL", "NUBE"], options: ["Nube", "Silla", "Sol"], correctOrder: [1, 2, 0] },
  { id: 20, block: 4, blockName: "Memoria Auditiva", type: "sequence_order", prompt: "Marca las palabras en el orden en que las escuchaste.", sequence: ["PERRO", "LUNA", "DADO", "MATE"], options: ["Dado", "Perro", "Luna", "Mate"], correctOrder: [1, 2, 0, 3] },

  // ── Bloque 5: Denominación Rápida (una cuadrícula por paso) ──────────
  ...DENOMINACION.ejercicios.map((ejercicio, i): Question => ({
    id: 21 + i, block: 5, blockName: "Denominación Rápida", type: "denominacion", prompt: "", options: [], ejercicio,
  })),
]

const TOTAL_QUESTIONS = questions.length

/* ------------------------------------------------------------------ */
/*  EMOJI MAP                                                          */
/* ------------------------------------------------------------------ */
const questionEmojis: Record<number, { context?: string[]; prompt?: string; options?: string[] }> = {
  // Block 1 (Ejercicio B): option emojis for the word→image choices
  5: { options: ["🦆", "🐱", "🐭"] },
  6: { options: ["⚽", "🍎", "🌙"] },
  // Block 3 — Ejercicio D: emoji for the word
  10: { prompt: "🐱" },
  11: { prompt: "👧" },
  12: { prompt: "🛏️" },
  13: { prompt: "🍞" },
  // Block 3 — Ejercicio E: option emojis for the syllable match
  14: { options: ["🍐", "🪑", "🏠"] },
  15: { options: ["✋", "🦆", "☀️"] },
  16: { options: ["🏠", "🍎", "🌙"] },
  // Block 4 — Ejercicio F: option emojis (in the fixed options order)
  17: { options: ["🍞", "☀️"] },
  18: { options: ["🦆", "🐱", "🏠"] },
  19: { options: ["☁️", "🪑", "☀️"] },
  20: { options: ["🎲", "🐕", "🌙", "🧉"] },
}
/** Bloques en el orden del test, con su nombre visible (lib/test/bloques.ts: el mismo orden que se guarda). */
const BLOCKS = BLOQUES_POR_NIVEL.inicial.map((codigo, i) => ({ id: i + 1, name: BLOQUE_NOMBRES[codigo] }))

/** True when the stored answer matches the question's expected answer. */
function isAnswerCorrect(q: Question, ans: number | number[] | null): boolean {
  if (ans === null) return false
  if (q.type === "sequence_order") {
    if (!Array.isArray(ans) || !q.correctOrder) return false
    return ans.length === q.correctOrder.length && ans.every((v, i) => v === q.correctOrder![i])
  }
  return ans === q.correctIndex
}

/**
 * Points earned / points available for a question. A denominacion question
 * scores its whole grid: total = stimuli, correct = total - errors.
 */
function questionScore(
  q: Question,
  ans: number | number[] | null,
  denominacion: Record<string, ResultadoEjercicio>,
): { correct: number; total: number } {
  if (q.type === "denominacion") {
    const r = q.ejercicio && denominacion[q.ejercicio.id]
    return r ? { correct: r.correctas, total: r.total } : { correct: 0, total: 0 }
  }
  return { correct: isAnswerCorrect(q, ans) ? 1 : 0, total: 1 }
}

/* ------------------------------------------------------------------ */
/*  COMPONENT                                                          */
/* ------------------------------------------------------------------ */
export default function TestPage() {
  return (
    <Suspense fallback={<TestAccesoAviso />}>
      <TestInicial />
    </Suspense>
  )
}

function TestInicial() {
  const router = useRouter()
  const acceso = useAccesoTest("inicial")

  const [currentIndex, setCurrentIndex] = useState(0)
  const [answers, setAnswers] = useState<(number | number[] | null)[]>(Array(TOTAL_QUESTIONS).fill(null))
  const [selectedOption, setSelectedOption] = useState<number | null>(null)
  /** Selection order (option indices) for the active sequence_order question */
  const [sequenceSelection, setSequenceSelection] = useState<number[]>([])
  /** How many times the current sequence has been played (max 3) */
  const [playCount, setPlayCount] = useState(0)
  const [finished, setFinished] = useState(false)
  const [saving, setSaving] = useState(false)
  const [saved, setSaved] = useState(false)
  const [saveError, setSaveError] = useState<string | null>(null)
  /* ---- salir a mitad del test pide confirmación (no hay guardado parcial) ---- */
  // Modo prueba (?prueba=<etapa>): nada se guarda; al llegar a los resultados ya no hay nada que perder.
  const esPrueba = acceso.estado === "permitido" && acceso.prueba
  const testEnCurso = acceso.estado === "permitido" && !saved && !(esPrueba && finished) && (currentIndex > 0 || finished)
  const { salir, dialogo: dialogoSalida } = useSalidaDelTest(testEnCurso)
  /* ---- Bloque 5: resultado de cada cuadrícula de denominación, por id de ejercicio ---- */
  const [denominacion, setDenominacion] = useState<Record<string, ResultadoEjercicio>>({})

  const current = questions[currentIndex]
  const progress = ((currentIndex + 1) / TOTAL_QUESTIONS) * 100
  const isSequenceOrder = current.type === "sequence_order"
  /** Whether the current question has a complete answer ready to submit */
  const canProceed =
    isSequenceOrder ? sequenceSelection.length === current.options.length
    : selectedOption !== null

  /* ---- handlers ---- */
  const handleSelect = (optionIdx: number) => {
    setSelectedOption(optionIdx)
  }

  /* Toggle an option into/out of the sequence-order selection */
  const handleSequenceSelect = (optionIdx: number) => {
    setSequenceSelection((prev) =>
      prev.includes(optionIdx) ? prev.filter((i) => i !== optionIdx) : [...prev, optionIdx]
    )
  }

  const goToNext = () => {
    if (currentIndex + 1 < TOTAL_QUESTIONS) {
      setCurrentIndex(currentIndex + 1)
      setSelectedOption(null)
      setSequenceSelection([])
      setPlayCount(0)
    } else {
      setFinished(true)
    }
  }

  const handleNext = () => {
    if (!canProceed) return

    const updated = [...answers]
    updated[currentIndex] = isSequenceOrder ? [...sequenceSelection] : selectedOption
    setAnswers(updated)
    goToNext()
  }

  /* Bloque 5: the professional confirmed a grid (time + errors) */
  const handleDenominacion = (resultado: ResultadoEjercicio) => {
    setDenominacion((prev) => ({ ...prev, [resultado.ejercicio]: resultado }))
    goToNext()
  }

  /* ---- results computation ---- */
  const computeResults = () => {
    return BLOCKS.map((block) => {
      const blockQuestions = questions.filter((q) => q.block === block.id)
      let correct = 0, total = 0
      blockQuestions.forEach((q) => {
        const idx = questions.indexOf(q)
        const s = questionScore(q, answers[idx], denominacion)
        correct += s.correct; total += s.total
      })
      /* Bloque 5 also stores total time, total errors and each grid's detail */
      const medicion = bloqueCodigoPorOrden("inicial", block.id) === "denominacion_rapida"
        ? resultadoBloqueDenominacion(DENOMINACION.ejercicios.flatMap((e) => denominacion[e.id] ?? []))
        : null
      return { ...block, total, correct, medicion }
    })
  }

  /* Puntaje y porcentaje general: sin denominación rápida (se mide por tiempo y errores) */
  const resumen = resumenPorcentual(
    computeResults().map((b) => ({ bloque_codigo: bloqueCodigoPorOrden("inicial", b.id), orden: b.id, correctas: b.correct, total: b.total })),
  )
  const totalCorrect = resumen.correctas
  const totalPct = resumen.porcentaje

  /* ---- save to Supabase ---- */
  const handleSave = async () => {
    // Modo prueba: no se llama a guardarTest.
    if (acceso.estado !== "permitido" || acceso.prueba) return
    setSaving(true)
    setSaveError(null)
    try {
      await guardarTest({
        ninoId: acceso.ninoId,
        nivel: "inicial",
        bloques: computeResults().map((b) => ({
          bloqueCodigo: bloqueCodigoPorOrden("inicial", b.id),
          orden: b.id,
          correctas: b.correct,
          total: b.total,
          ...(b.medicion && { tiempoMs: b.medicion.tiempoMs, errores: b.medicion.errores, detalle: b.medicion.detalle }),
        })),
        puntajeTotal: totalCorrect,
        porcentajeTotal: totalPct,
        conclusion: totalPct < 60 ? "indicadores_detectados" : "sin_indicadores",
      })
      setSaved(true)
    } catch (err) {
      console.error("Error al guardar:", err)
      setSaveError((err as { message?: string })?.message || "Error desconocido")
    } finally {
      setSaving(false)
    }
  }

  const handleRestart = () => {
    setCurrentIndex(0)
    setAnswers(Array(TOTAL_QUESTIONS).fill(null))
    setSelectedOption(null)
    setSequenceSelection([])
    setPlayCount(0)
    setDenominacion({})
    setFinished(false)
    setSaved(false)
    setSaveError(null)
  }

  /* ---- auto-save results as soon as the test finishes ---- */
  useEffect(() => {
    if (finished) handleSave()
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [finished])

  /* ---- helper: is block 1 (auditory discrimination) ---- */
  const isBlock1 = current.block === 1
  const isWordImage = current.type === "word_image"
  const isSyllableMatch = current.type === "syllable_match"

  /* ---- text-to-speech ---- */
  const [speaking, setSpeaking] = useState(false)
  /** A Spanish voice picked from the browser's available voices (loaded async) */
  const [spanishVoice, setSpanishVoice] = useState<SpeechSynthesisVoice | null>(null)

  useEffect(() => {
    if (typeof window === "undefined" || !window.speechSynthesis) return
    const pickVoice = () => {
      const voices = window.speechSynthesis.getVoices()
      // Preferir español de España; si no, cualquier español
      const preferred =
        voices.find((v) => v.lang === "es-ES") ??
        voices.find((v) => v.lang.startsWith("es")) ??
        null
      if (preferred) setSpanishVoice(preferred)
    }
    pickVoice()
    window.speechSynthesis.onvoiceschanged = pickVoice
    return () => { window.speechSynthesis.onvoiceschanged = null }
  }, [])

  const speak = useCallback((text: string) => {
    if (typeof window === "undefined" || !window.speechSynthesis) return
    window.speechSynthesis.cancel()
    const utterance = new SpeechSynthesisUtterance(text)
    utterance.lang = "es-ES"
    utterance.rate = 0.85
    if (spanishVoice) utterance.voice = spanishVoice
    utterance.onstart = () => setSpeaking(true)
    utterance.onend = () => setSpeaking(false)
    utterance.onerror = () => setSpeaking(false)
    window.speechSynthesis.speak(utterance)
  }, [spanishVoice])

  const speakQuestion = useCallback(() => {
    // syllable_count: read the whole word (hyphens removed) so short uppercase
    // syllables like "GA"/"NE" aren't spelled out as acronyms
    if (current.type === "syllable_count" && current.context) {
      speak(current.context.replace(/-/g, ""))
      return
    }

    const parts: string[] = []
    if (current.context) parts.push(current.context.replace("—", "..."))
    parts.push(current.prompt)
    speak(parts.join(". "))
  }, [current, speak])

  /* Play the sequence words one by one, with an 800ms gap between each (máx 3 veces) */
  const speakSequence = useCallback(() => {
    if (!current.sequence || typeof window === "undefined" || !window.speechSynthesis) return
    if (playCount >= 3) return
    window.speechSynthesis.cancel()
    setPlayCount((prev) => prev + 1)
    setSpeaking(true)
    const words = current.sequence
    words.forEach((word, i) => {
      window.setTimeout(() => {
        const utterance = new SpeechSynthesisUtterance(word)
        utterance.lang = "es-ES"
        utterance.rate = 0.85
        if (spanishVoice) utterance.voice = spanishVoice
        if (i === words.length - 1) utterance.onend = () => setSpeaking(false)
        window.speechSynthesis.speak(utterance)
      }, i * 800)
    })
  }, [current, playCount, spanishVoice])

  /* ---- sin acceso (o verificando): no se puede comenzar ---- */
  if (acceso.estado !== "permitido") {
    return (
      <TestAccesoAviso
        motivo={acceso.estado === "denegado" ? acceso.motivo : undefined}
        elegirNino={acceso.estado === "denegado" && acceso.elegirNino}
      />
    )
  }

  /* ================================================================ */
  /*  RESULTS SCREEN                                                   */
  /* ================================================================ */
  if (finished) {
    const bloquesResultado = computeResults().map((b) => ({
      bloque_codigo: bloqueCodigoPorOrden("inicial", b.id),
      orden: b.id,
      correctas: b.correct,
      total: b.total,
      tiempo_ms: b.medicion?.tiempoMs ?? null,
      errores: b.medicion?.errores ?? null,
      detalle: b.medicion?.detalle ?? null,
    }))

    return (
      <MarcoEvaluacion
        etiqueta="Resultados de la evaluación"
        onVolver={() => salir("/test")}
        nino={acceso.nino} prueba={acceso.prueba ? acceso.etapaEscolar : null}
        nivel="inicial"
        decorado
      >
        {dialogoSalida}
        <FinalEvaluacion
          nivel="inicial"
          porcentajeTotal={totalPct}
          bloques={bloquesResultado}
          etapaEscolar={acceso.etapaEscolar}
          guardando={saving}
          guardado={saved}
          errorGuardado={saveError}
          onReintentar={handleSave}
          onRepetir={handleRestart}
          onEvaluarOtro={() => router.push("/test")}
          onVolverInicio={() => salir(acceso.prueba ? "/test" : "/dashboard")}
          prueba={acceso.prueba}
        />
      </MarcoEvaluacion>
    )
  }

  /* ================================================================ */
  /*  BLOQUE 5 — DENOMINACIÓN RÁPIDA (one grid per step)               */
  /* ================================================================ */
  if (current.type === "denominacion" && current.ejercicio) {
    const numero = DENOMINACION.ejercicios.indexOf(current.ejercicio) + 1
    return (
      <MarcoEvaluacion etiqueta={current.blockName} onVolver={() => salir("/test")} nino={acceso.nino} prueba={acceso.prueba ? acceso.etapaEscolar : null} nivel="inicial">
        {dialogoSalida}
        <BarraProgresoEvaluacion total={TOTAL_QUESTIONS} actual={currentIndex} etiqueta={current.blockName} />
        <div className="flex flex-1 items-center justify-center px-4 pb-8">
          <TarjetaPregunta key={currentIndex} bloque={current.blockName} className="max-w-4xl">
            <EjercicioDenominacion
              key={current.ejercicio.id}
              config={DENOMINACION}
              ejercicio={current.ejercicio}
              numero={numero}
              cantidad={DENOMINACION.ejercicios.length}
              conPractica={numero === 1}
              onConfirmar={handleDenominacion}
            />
          </TarjetaPregunta>
        </div>
      </MarcoEvaluacion>
    )
  }

  /* ================================================================ */
  /*  QUESTION SCREEN                                                  */
  /* ================================================================ */
  return (
    <MarcoEvaluacion
      etiqueta={current.blockName}
      onVolver={() => salir("/test")}
      nino={acceso.nino} prueba={acceso.prueba ? acceso.etapaEscolar : null}
      nivel="inicial"
    >
      {dialogoSalida}

      {/* ---- Progress bar with dots ---- */}
      <BarraProgresoEvaluacion total={TOTAL_QUESTIONS} actual={currentIndex} etiqueta={current.blockName} />

      {/* ---- Question card ---- */}
      <div className="flex flex-1 items-center justify-center px-4 pb-8">
        <TarjetaPregunta
          key={currentIndex}
          bloque={current.blockName}
          audio={
            !isBlock1 && (
              <BotonAudio onClick={speakQuestion} activo={speaking}>
                {speaking ? "Escuchando..." : "Escuchar"}
              </BotonAudio>
            )
          }
        >
          {/* Context (block 1: words only, no emojis) */}
          {current.context && current.block === 1 && !isWordImage ? (
            <div className="mb-4 flex flex-col items-center justify-center gap-4 sm:flex-row sm:flex-wrap">
              {current.context.split(" — ").map((word, i, arr) => (
                <div key={i} className="flex items-center gap-4">
                  <div className="flex flex-col items-center gap-2">
                    <ChipEstimulo className="px-5 py-2 text-2xl font-extrabold tracking-wide sm:text-3xl">{word}</ChipEstimulo>
                    {/* Un nombre distinto por palabra: "Escuchar PALA", "Escuchar BALA". */}
                    <BotonAudio onClick={() => speak(word)} aria-label={`Escuchar ${word}`}>
                      Escuchar
                    </BotonAudio>
                  </div>
                  {i < arr.length - 1 && (
                    <span className="hidden text-3xl font-bold text-muted-foreground/60 sm:inline sm:text-4xl">–</span>
                  )}
                </div>
              ))}
            </div>
          ) : current.context && !isWordImage ? (
            <div className="mb-4 flex flex-col items-center gap-2">
              {questionEmojis[current.id]?.prompt && (
                <span className="text-5xl sm:text-6xl">{questionEmojis[current.id].prompt}</span>
              )}
              <ChipEstimulo className="px-8 py-4 text-3xl font-bold tracking-widest sm:text-4xl">
                {current.context}
              </ChipEstimulo>
            </div>
          ) : null}

          {/* Word in a box + audio button (block 1 ej. B word_image / block 3 ej. E syllable_match) */}
          {isWordImage || isSyllableMatch ? (
            <div className="mb-6 flex flex-col items-center gap-3">
              {isSyllableMatch && (
                <TituloConsigna>¿Qué palabra empieza por la misma sílaba?</TituloConsigna>
              )}
              <ChipEstimulo className="px-8 py-4 text-3xl font-extrabold tracking-widest sm:text-4xl">
                {current.prompt}
              </ChipEstimulo>
              {current.context && (
                <p className="text-center text-lg font-semibold text-foreground sm:text-xl">
                  {current.context}
                </p>
              )}
              <BotonAudio onClick={() => speak(current.prompt)}>Escuchar</BotonAudio>
            </div>
          ) : isSequenceOrder ? (
            /* Sequence-order (block 4, ejercicio F): instruction + play-sequence button */
            <div className="mb-6 flex flex-col items-center gap-4">
              <TituloConsigna>{current.prompt}</TituloConsigna>
              <BotonAudio
                onClick={speakSequence}
                disabled={speaking || playCount >= 3}
                activo={speaking}
                agotado={playCount >= 3}
                className="px-5"
              >
                {speaking
                  ? "Reproduciendo..."
                  : playCount >= 3
                    ? "Sin reproducciones"
                    : `Escuchar secuencia (quedan ${3 - playCount})`}
              </BotonAudio>
            </div>
          ) : (
            /* Prompt */
            <div className="mb-6 flex items-center justify-center gap-3">
              {!current.context && questionEmojis[current.id]?.prompt && (
                <span className="text-5xl sm:text-6xl">{questionEmojis[current.id].prompt}</span>
              )}
              <TituloConsigna>{current.prompt}</TituloConsigna>
              {current.block === 2 && questionEmojis[current.id]?.prompt && (
                <span className="text-4xl sm:text-5xl">{questionEmojis[current.id].prompt}</span>
              )}
            </div>
          )}

          {/* Options area */}
          <div className="flex flex-1 flex-col justify-center py-2">
            <div className={`grid gap-4 ${current.options.length <= 2 ? "grid-cols-2" : current.options.length === 3 ? "grid-cols-1" : "grid-cols-2"}`}>
              {current.options.map((opt, idx) => {
                const isSelected = selectedOption === idx

                // Block 4 — Ejercicio F (sequence_order): emoji + text + order badge
                if (isSequenceOrder) {
                  const optEmoji = questionEmojis[current.id]?.options?.[idx]
                  const order = sequenceSelection.indexOf(idx)
                  const isPicked = order !== -1
                  return (
                    <BotonOpcion
                      key={idx}
                      onClick={() => handleSequenceSelect(idx)}
                      disabled={speaking}
                      seleccionada={isPicked}
                      orden={isPicked ? order + 1 : undefined}
                    >
                      {optEmoji && <span className="text-4xl sm:text-5xl">{optEmoji}</span>}
                      <span>{opt}</span>
                    </BotonOpcion>
                  )
                }

                // Block 1 — Ejercicio B (word→image): emoji + text, no per-option audio
                if (isWordImage) {
                  const optEmoji = questionEmojis[current.id]?.options?.[idx]
                  return (
                    <BotonOpcion key={idx} onClick={() => handleSelect(idx)} seleccionada={isSelected}>
                      {optEmoji && <span className="text-4xl sm:text-5xl">{optEmoji}</span>}
                      <span>{opt}</span>
                    </BotonOpcion>
                  )
                }

                // Block 1 — Ejercicio A (same/different): Sí / No buttons
                if (isBlock1) {
                  const isYes = idx === 0
                  return (
                    <BotonOpcion
                      key={idx}
                      onClick={() => handleSelect(idx)}
                      seleccionada={isSelected}
                      tono={isYes ? "menta" : "rojo"}
                      className="px-4 py-8 text-2xl font-extrabold sm:px-8"
                    >
                      <span className="text-4xl">{isYes ? "👍" : "👎"}</span>
                      {isYes ? "Sí" : "No"}
                    </BotonOpcion>
                  )
                }

                // Default option buttons (with emoji for block 2)
                const optEmoji = questionEmojis[current.id]?.options?.[idx]
                return (
                  <BotonOpcion key={idx} onClick={() => handleSelect(idx)} seleccionada={isSelected}>
                    {optEmoji && <span className="text-4xl sm:text-5xl">{optEmoji}</span>}
                    <span className="flex items-center gap-2">
                      {opt}
                      <Volume2
                        className="size-4 opacity-50 transition-opacity hover:opacity-100"
                        onClick={(e) => { e.stopPropagation(); speak(opt) }}
                      />
                    </span>
                  </BotonOpcion>
                )
              })}
            </div>
          </div>
          {/* Next button */}
          <div className="flex justify-end pt-4">
            <Button size="lg" disabled={!canProceed} onClick={handleNext}>
              {currentIndex + 1 === TOTAL_QUESTIONS ? "Finalizar" : "Siguiente"}
              <ArrowRight className="size-5" />
            </Button>
          </div>
        </TarjetaPregunta>
      </div>
    </MarcoEvaluacion>
  )
}
