'use client'

import { useState } from 'react'
import { useRouter } from 'next/navigation'
import { createClient } from '@/lib/supabase/client'

export const TIPOS_INGRESO: Record<string, string> = {
  venta_ocasional: 'Venta de algo fuera del sistema',
  aporte: 'Aporte o préstamo del dueño',
  devolucion: 'Devolución de proveedor',
  reembolso: 'Reembolso o cobro de terceros',
  otro: 'Otro',
}

const input =
  'w-full rounded-lg border border-[#17496B] bg-[#061626] px-3 py-2 text-base text-[#F1F5F9] outline-none focus:border-[#FFC107] md:text-sm'
const label = 'mb-1 block text-xs font-semibold uppercase tracking-wider text-[#9FB3C8]'

export default function FormIngreso() {
  const router = useRouter()
  const [tipo, setTipo] = useState('venta_ocasional')
  const [monto, setMonto] = useState('')
  const [medio, setMedio] = useState('efectivo')
  const [referencia, setReferencia] = useState('')
  const [motivo, setMotivo] = useState('')
  const [cargando, setCargando] = useState(false)
  const [error, setError] = useState('')
  const [ok, setOk] = useState('')

  async function guardar(e: React.FormEvent) {
    e.preventDefault()
    setError('')
    setOk('')
    if (!(Number(monto) > 0)) return setError('Indica el monto.')
    if (referencia.trim().length < 3) return setError('Indica de quién o de dónde viene el dinero.')
    if (motivo.trim().length < 10) return setError('Explica el motivo (mínimo 10 caracteres).')

    setCargando(true)
    const { error } = await createClient().rpc('registrar_ingreso_extra', {
      p_tipo: tipo,
      p_monto: Number(monto),
      p_medio: medio,
      p_motivo: motivo,
      p_referencia: referencia,
    })
    setCargando(false)
    if (error) return setError(error.message)

    setOk(
      medio === 'efectivo'
        ? 'Ingreso registrado. Ya suma al efectivo de la caja de hoy.'
        : 'Ingreso registrado. No suma al cajón porque no es efectivo.',
    )
    setMonto('')
    setReferencia('')
    setMotivo('')
    router.refresh()
  }

  return (
    <form onSubmit={guardar} className="space-y-4 rounded-2xl border border-[#17496B] bg-[#09243B] p-5">
      <h2 className="font-display text-2xl uppercase tracking-wide text-[#FFC107]">Registrar ingreso</h2>

      <div className="grid gap-4 md:grid-cols-3">
        <div className="md:col-span-2">
          <span className={label}>Tipo de ingreso</span>
          <select className={input} value={tipo} onChange={(e) => setTipo(e.target.value)}>
            {Object.entries(TIPOS_INGRESO).map(([k, t]) => (
              <option key={k} value={k}>{t}</option>
            ))}
          </select>
        </div>
        <div>
          <span className={label}>Monto (S/)</span>
          <input
            type="number" min={0} step="0.01" inputMode="decimal" className={input}
            value={monto} onChange={(e) => setMonto(e.target.value)}
          />
        </div>
        <div>
          <span className={label}>Medio</span>
          <select className={input} value={medio} onChange={(e) => setMedio(e.target.value)}>
            <option value="efectivo">Efectivo</option>
            <option value="yape_plin">Yape / Plin</option>
            <option value="transferencia">Transferencia</option>
            <option value="tarjeta">Tarjeta</option>
          </select>
        </div>
        <div className="md:col-span-2">
          <span className={label}>¿De quién o de dónde viene?</span>
          <input
            className={input} value={referencia} onChange={(e) => setReferencia(e.target.value)}
            placeholder="Ej. Sr. Pérez (recicladora), el dueño, proveedor ROWE…"
          />
        </div>
      </div>

      <div>
        <span className={label}>Motivo / justificación (obligatorio)</span>
        <textarea
          rows={2} className={input} value={motivo} onChange={(e) => setMotivo(e.target.value)}
          placeholder="Ej. Venta de 6 baldes vacíos y aceite usado acumulado del mes"
        />
        <p className="mt-1 text-xs text-[#9FB3C8]">{motivo.trim().length} / 10 caracteres mínimos</p>
      </div>

      {tipo === 'venta_ocasional' && (
        <p className="rounded-lg bg-[#061626] p-3 text-xs text-[#FFC107]">
          Si vendiste un producto del inventario, regístralo en <b>Ventas</b> para que baje el stock. Esta opción es
          para cosas que no están en el sistema.
        </p>
      )}
      {medio === 'efectivo' && (
        <p className="text-xs text-[#9FB3C8]">Al ser efectivo, la caja de hoy debe estar abierta.</p>
      )}

      {error && <p className="text-sm text-[#FF6B5E]">{error}</p>}
      {ok && <p className="text-sm text-[#3DDC97]">{ok}</p>}

      <button
        disabled={cargando}
        className="rounded-lg bg-[#FFC107] px-6 py-3 font-bold text-[#061626] disabled:opacity-50"
      >
        {cargando ? 'Guardando…' : 'Registrar ingreso'}
      </button>
    </form>
  )
}