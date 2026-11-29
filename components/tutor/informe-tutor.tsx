"use client"

import { useEffect, useState } from "react"
import { FileText } from "lucide-react"
import { Button } from "@/components/ui/button"
import { MensajeAlerta } from "@/components/mensaje-alerta"
import { DialogoContrasenaTutor } from "@/components/tutor/dialogo-contrasena-tutor"
import { pedirInformeTutor, ultimoInformeTutor } from "@/lib/informes/acciones-tutor"
import { diaArgentina, formatearDia } from "@/lib/informes/periodo"

/** "dd/mm/aaaa" en hora de Argentina, o null. */
function dia(iso: string | null): string | null {
  const d = iso ? diaArgentina(iso) : null
  return d ? formatearDia(d) : null
}

/**
 * "Informe para el tutor" en las acciones del tutor de /perfil (S17b). El
 * tutor no elige nada: el informe trae todo el historial. Lo confirma con la
 * contraseña de la cuenta (DialogoContrasenaTutor) y el servidor manda el
 * enlace al correo verificado (lib/informes/acciones-tutor.ts).
 */
export function InformeTutor({ nombre }: { nombre: string }) {
  const [confirmando, setConfirmando] = useState(false)
  const [aviso, setAviso] = useState<string | null>(null)
  const [ultimo, setUltimo] = useState<string | null>(null)

  useEffect(() => {
    let vigente = true
    ultimoInformeTutor()
      .then((fecha) => vigente && setUltimo(fecha))
      .catch(() => {
        // Sin la fecha del último pedido, el bloque sigue funcionando.
      })
    return () => {
      vigente = false
    }
  }, [])

  const ultimoDia = dia(ultimo)

  return (
    <div className="space-y-4 rounded-2xl border border-border/80 bg-background/60 p-4">
      <h3 className="flex items-center gap-2 text-lg font-bold">
        <FileText className="size-5 text-celeste-fuerte" aria-hidden="true" />
        Informe para el tutor
      </h3>
      <p className="text-base">
        Recibí por correo un informe con las evaluaciones y los entrenamientos de {nombre}. El enlace vence a los 7
        días.
      </p>
      <Button
        type="button"
        onClick={() => {
          setAviso(null)
          setConfirmando(true)
        }}
      >
        Pedir informe
      </Button>

      <div aria-live="polite" className="space-y-2">
        {aviso && <MensajeAlerta tipo="ok" texto={aviso} />}
        {ultimoDia && <p className="text-sm text-muted-foreground">Último pedido: {ultimoDia}.</p>}
      </div>

      <DialogoContrasenaTutor
        abierto={confirmando}
        onCerrar={() => setConfirmando(false)}
        titulo="¿Pedir el informe?"
        descripcion={
          <>
            <p>Te mandamos un enlace al correo de la cuenta. Para abrirlo vas a tener que iniciar sesión con esta cuenta.</p>
            <p>Podés pedir hasta 3 informes por día.</p>
          </>
        }
        textoConfirmar="Pedir informe"
        destructivo={false}
        accion={async (password) => {
          const r = await pedirInformeTutor({ password })
          if (r.ok) {
            setAviso(r.aviso)
            setUltimo(r.pedidoAt)
          }
          return r
        }}
      />
    </div>
  )
}
