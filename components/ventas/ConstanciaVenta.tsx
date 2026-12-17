'use client'

import { useState } from 'react'
import { FileText } from 'lucide-react'
import { createClient } from '@/lib/supabase/client'
import { cargarResumenVenta } from '@/lib/resumen-venta'
import type { ResumenVenta } from './tipos'
import PanelResultado from './PanelResultado'

export default function ConstanciaVenta({ ventaId, orgId }: { ventaId: number; orgId: string }) {
  const [r, setR] = useState<ResumenVenta | null>(null)
  const [cargando, setCargando] = useState(false)
  const [error, setError] = useState('')

  async function abrir() {
    setCargando(true)
    setError('')
    try {
      setR(await cargarResumenVenta(createClient(), ventaId))
    } catch (e) {
      setError(e instanceof Error ? e.message : 'No se pudo cargar la constancia.')
    } finally {
      setCargando(false)
    }
  }

  if (r) {
    return (
      <div className="mt-3 space-y-2">
        <PanelResultado
          r={r}
          orgId={orgId}
          titulo={`Constancia N° ${String(ventaId).padStart(5, '0')} · actualizada`}
        />
        <button type="button" onClick={() => setR(null)} className="text-xs text-[#9FB3C8] underline">
          Cerrar constancia
        </button>
      </div>
    )
  }

  return (
    <div className="mt-3">
      <button
        type="button"
        onClick={abrir}
        disabled={cargando}
        className="inline-flex items-center gap-1 rounded-lg border border-[#17496B] px-3 py-1.5 text-sm font-semibold text-[#F1F5F9] hover:border-[#FFC107] disabled:opacity-50"
      >
        <FileText size={15} /> {cargando ? 'Cargando…' : 'PDF / Enviar al cliente'}
      </button>
      {error && <p className="mt-1 text-xs text-[#FF6B5E]">{error}</p>}
    </div>
  )
}