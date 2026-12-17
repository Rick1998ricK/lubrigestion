'use client'

import { useState } from 'react'
import { useRouter } from 'next/navigation'
import { Pencil } from 'lucide-react'
import { createClient } from '@/lib/supabase/client'

const ESTADOS: [string, string][] = [
  ['no_revisado', 'No revisado'],
  ['bueno', 'Bueno'],
  ['regular', 'Regular'],
  ['malo', 'Malo'],
]
const COMPONENTES: [string, string][] = [
  ['estado_bateria', 'Batería'],
  ['estado_alternador', 'Alternador'],
  ['estado_frenos', 'Frenos'],
  ['estado_refrigerante', 'Refrigerante'],
]
const FILTROS: [string, string][] = [
  ['filtro_aceite', 'Filtro de aceite'],
  ['filtro_aire', 'Filtro de aire'],
  ['filtro_cabina', 'Filtro de cabina'],
  ['filtro_combustible', 'Filtro de combustible'],
]

const campo =
  'w-full rounded-lg border border-[#17496B] bg-[#061626] px-3 py-2 text-base text-[#F1F5F9] outline-none focus:border-[#FFC107] md:text-sm'
const etiqueta = 'mb-1 block text-xs font-semibold uppercase tracking-wider text-[#9FB3C8]'

function inicial(m: any, veh: any) {
  const f: Record<string, string> = {
    fecha: m.fecha_mantenimiento ?? '',
    marca_aceite: m.marca_aceite ?? '',
    viscosidad: m.viscosidad ?? '',
    comentarios: m.comentarios ?? '',
    km_actual: veh?.kilometraje_actual == null ? '' : String(veh.kilometraje_actual),
    km_proximo: veh?.proximo_cambio_km == null ? '' : String(veh.proximo_cambio_km),
  }
  FILTROS.forEach(([c]) => (f[c] = m[c] ?? ''))
  COMPONENTES.forEach(([c]) => (f[c] = m[c] ?? 'no_revisado'))
  return f
}

export default function EditarFicha({ m, veh }: { m: any; veh: any | undefined }) {
  const router = useRouter()
  const [abierto, setAbierto] = useState(false)
  const [f, setF] = useState<Record<string, string>>(() => inicial(m, veh))
  const [cargando, setCargando] = useState(false)
  const [error, setError] = useState('')

  const set = (k: string, v: string) => setF((x) => ({ ...x, [k]: v }))
  const num = (v: string) => (v.trim() === '' ? null : Number(v))

  function abrir() {
    setF(inicial(m, veh))
    setError('')
    setAbierto(true)
  }

  async function guardar() {
    setError('')
    const kmA = num(f.km_actual)
    const kmP = num(f.km_proximo)
    if (kmA != null && kmP != null && (kmP <= kmA || kmP - kmA > 20000)) {
      const ok = window.confirm(
        `El próximo cambio (${kmP.toLocaleString('es-PE')} km) queda ${
          kmP <= kmA ? 'por debajo del' : 'muy lejos del'
        } kilometraje actual (${kmA.toLocaleString('es-PE')} km). ¿Guardar así?`,
      )
      if (!ok) return
    }
    setCargando(true)
    const { error } = await createClient().rpc('editar_ficha', {
      p_mantenimiento_id: m.id,
      p_fecha: f.fecha || null,
      p_marca_aceite: f.marca_aceite,
      p_viscosidad: f.viscosidad,
      p_filtro_aceite: f.filtro_aceite,
      p_filtro_aire: f.filtro_aire,
      p_filtro_cabina: f.filtro_cabina,
      p_filtro_combustible: f.filtro_combustible,
      p_bateria: f.estado_bateria,
      p_alternador: f.estado_alternador,
      p_frenos: f.estado_frenos,
      p_refrigerante: f.estado_refrigerante,
      p_comentarios: f.comentarios,
      p_km_actual: kmA,
      p_km_proximo: kmP,
    })
    setCargando(false)
    if (error) return setError(error.message)
    setAbierto(false)
    router.refresh()
  }

  if (!abierto) {
    return (
      <button
        type="button"
        onClick={abrir}
        className="mt-3 inline-flex items-center gap-1 rounded-lg border border-[#FFC107] px-3 py-1.5 text-sm font-semibold text-[#FFC107] hover:bg-[#FFC107] hover:text-[#061626]"
      >
        <Pencil size={15} /> Editar ficha
      </button>
    )
  }

  return (
    <div className="mt-3 space-y-4 rounded-xl border border-[#17496B] bg-[#061626] p-4">
      <div className="grid gap-3 md:grid-cols-3">
        <div>
          <span className={etiqueta}>Fecha</span>
          <input type="date" className={campo} value={f.fecha} onChange={(e) => set('fecha', e.target.value)} />
        </div>
        <div>
          <span className={etiqueta}>Aceite (marca)</span>
          <input className={campo} value={f.marca_aceite} onChange={(e) => set('marca_aceite', e.target.value)} />
        </div>
        <div>
          <span className={etiqueta}>Viscosidad</span>
          <input className={campo} value={f.viscosidad} onChange={(e) => set('viscosidad', e.target.value)} />
        </div>
        <div>
          <span className={etiqueta}>Kilometraje actual</span>
          <input type="number" min={0} className={campo} value={f.km_actual} onChange={(e) => set('km_actual', e.target.value)} />
        </div>
        <div>
          <span className={etiqueta}>Próximo cambio (km)</span>
          <input type="number" min={0} className={campo} value={f.km_proximo} onChange={(e) => set('km_proximo', e.target.value)} />
        </div>
      </div>

      <div className="grid gap-3 md:grid-cols-2">
        {FILTROS.map(([c, n]) => (
          <div key={c}>
            <span className={etiqueta}>{n}</span>
            <input
              className={campo}
              list="opciones-filtro"
              value={f[c]}
              onChange={(e) => set(c, e.target.value)}
              placeholder="Ej. CAMBIADO / NO REALIZADO"
            />
          </div>
        ))}
        <datalist id="opciones-filtro">
          <option value="CAMBIADO" />
          <option value="NO REALIZADO" />
        </datalist>
      </div>

      <div className="grid gap-3 md:grid-cols-4">
        {COMPONENTES.map(([c, n]) => (
          <div key={c}>
            <span className={etiqueta}>{n}</span>
            <select className={campo} value={f[c]} onChange={(e) => set(c, e.target.value)}>
              {ESTADOS.map(([v, t]) => (
                <option key={v} value={v}>{t}</option>
              ))}
            </select>
          </div>
        ))}
      </div>

      <div>
        <span className={etiqueta}>Comentarios</span>
        <textarea
          rows={2}
          className={campo}
          value={f.comentarios}
          onChange={(e) => set('comentarios', e.target.value)}
        />
      </div>

      {error && <p className="text-sm text-[#FF6B5E]">{error}</p>}
      <div className="flex gap-2">
        <button
          type="button"
          onClick={guardar}
          disabled={cargando}
          className="rounded-lg bg-[#FFC107] px-5 py-2 text-sm font-bold text-[#061626] disabled:opacity-50"
        >
          {cargando ? 'Guardando…' : 'Guardar cambios'}
        </button>
        <button
          type="button"
          onClick={() => setAbierto(false)}
          className="rounded-lg border border-[#17496B] px-4 py-2 text-sm font-semibold text-[#9FB3C8]"
        >
          Cancelar
        </button>
      </div>
    </div>
  )
}