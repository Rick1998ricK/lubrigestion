'use client'

import { useState } from 'react'
import { useRouter } from 'next/navigation'
import { Ban } from 'lucide-react'
import { createClient } from '@/lib/supabase/client'
import { TIPOS_INGRESO } from './FormIngreso'

type Ingreso = {
  id: number
  fecha: string
  tipo: string
  monto: number
  medio: string
  referencia: string
  motivo: string
  usuario: string
  anulado: boolean
  motivoAnulacion: string | null
}

const MEDIO: Record<string, string> = {
  efectivo: 'Efectivo',
  yape_plin: 'Yape / Plin',
  transferencia: 'Transferencia',
  tarjeta: 'Tarjeta',
}
const soles = (n: number) =>
  'S/ ' + n.toLocaleString('es-PE', { minimumFractionDigits: 2, maximumFractionDigits: 2 })
const corta = (iso: string) => {
  const [y, m, d] = iso.split('-')
  return `${d}/${m}/${y}`
}

export default function ListaIngresos({ ingresos, esAdmin }: { ingresos: Ingreso[]; esAdmin: boolean }) {
  const router = useRouter()
  const [trabajando, setTrabajando] = useState<number | null>(null)
  const [error, setError] = useState('')

  async function anular(i: Ingreso) {
    const motivo = window.prompt(
      `Anular el ingreso de ${soles(i.monto)} (${i.referencia}).\n\nMotivo de la anulación (obligatorio):`,
    )
    if (!motivo || !motivo.trim()) return
    setTrabajando(i.id)
    setError('')
    const { error } = await createClient().rpc('anular_ingreso_extra', { p_id: i.id, p_motivo: motivo })
    setTrabajando(null)
    if (error) return setError(error.message)
    router.refresh()
  }

  return (
    <div className="space-y-3">
      {error && <p className="text-sm text-[#FF6B5E]">{error}</p>}
      {ingresos.length === 0 && <p className="text-sm text-[#9FB3C8]">No hay ingresos en este período.</p>}
      {ingresos.map((i) => (
        <div
          key={i.id}
          className={`space-y-2 rounded-xl border bg-[#09243B] p-4 ${i.anulado ? 'border-[#FF6B5E]/40' : 'border-[#17496B]'}`}
        >
          <div className="flex flex-wrap items-start justify-between gap-3">
            <div className="min-w-0">
              <p className={`font-semibold ${i.anulado ? 'text-[#9FB3C8] line-through' : 'text-[#F1F5F9]'}`}>
                {TIPOS_INGRESO[i.tipo] ?? i.tipo} · {i.referencia}
              </p>
              <p className="text-xs text-[#9FB3C8]">
                {corta(i.fecha)} · {MEDIO[i.medio] ?? i.medio} · registró {i.usuario}
              </p>
            </div>
            <div className="flex items-center gap-3">
              {i.anulado && (
                <span className="rounded-full bg-[#FF6B5E]/15 px-2 py-0.5 text-xs font-semibold text-[#FF6B5E]">
                  Anulado
                </span>
              )}
              <span className={`font-display text-2xl ${i.anulado ? 'text-[#9FB3C8] line-through' : 'text-[#3DDC97]'}`}>
                {soles(i.monto)}
              </span>
            </div>
          </div>
          <p className="text-sm text-[#F1F5F9]">{i.motivo}</p>
          {i.anulado && i.motivoAnulacion && <p className="text-xs text-[#FF6B5E]">Motivo: {i.motivoAnulacion}</p>}
          {esAdmin && !i.anulado && (
            <button
              onClick={() => anular(i)}
              disabled={trabajando === i.id}
              className="inline-flex items-center gap-1 rounded-lg border border-[#FF6B5E] px-3 py-1.5 text-sm font-semibold text-[#FF6B5E] hover:bg-[#FF6B5E] hover:text-[#061626] disabled:opacity-50"
            >
              <Ban size={15} /> {trabajando === i.id ? 'Anulando…' : 'Anular'}
            </button>
          )}
        </div>
      ))}
    </div>
  )
}