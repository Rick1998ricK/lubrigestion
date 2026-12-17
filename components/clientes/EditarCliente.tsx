'use client'

import { useState } from 'react'
import { useRouter } from 'next/navigation'
import { Pencil } from 'lucide-react'
import { createClient } from '@/lib/supabase/client'

const campo =
  'w-full rounded-lg border border-[#17496B] bg-[#061626] px-3 py-2 text-base text-[#F1F5F9] outline-none focus:border-[#FFC107] md:text-sm'
const etiqueta = 'mb-1 block text-xs font-semibold uppercase tracking-wider text-[#9FB3C8]'

type Veh = { id: number; placa: string | null; vehiculo_modelo: string | null }

export default function EditarCliente({
  cliente,
  vehiculos,
}: {
  cliente: { id: number; nombres_apellidos: string; celular: string | null; correo: string | null }
  vehiculos: Veh[]
}) {
  const router = useRouter()
  const [abierto, setAbierto] = useState(false)
  const [nombre, setNombre] = useState('')
  const [celular, setCelular] = useState('')
  const [correo, setCorreo] = useState('')
  const [vehs, setVehs] = useState<{ id: number; placa: string; modelo: string }[]>([])
  const [cargando, setCargando] = useState(false)
  const [error, setError] = useState('')

  function abrir() {
    setNombre(cliente.nombres_apellidos ?? '')
    setCelular(cliente.celular ?? '')
    setCorreo(cliente.correo ?? '')
    setVehs(vehiculos.map((v) => ({ id: v.id, placa: v.placa ?? '', modelo: v.vehiculo_modelo ?? '' })))
    setError('')
    setAbierto(true)
  }

  async function guardar() {
    setError('')
    if (!nombre.trim()) return setError('El nombre es obligatorio.')
    setCargando(true)
    const { error } = await createClient().rpc('editar_cliente', {
      p_cliente_id: cliente.id,
      p_nombre: nombre,
      p_celular: celular,
      p_correo: correo,
      p_vehiculos: vehs.map((v) => ({ id: v.id, placa: v.placa, modelo: v.modelo })),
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
        className="mt-2 inline-flex items-center gap-1 rounded-lg border border-[#FFC107] px-3 py-1.5 text-sm font-semibold text-[#FFC107] hover:bg-[#FFC107] hover:text-[#061626]"
      >
        <Pencil size={15} /> Editar datos
      </button>
    )
  }

  return (
    <div className="mt-3 w-full max-w-2xl space-y-4 rounded-xl border border-[#17496B] bg-[#09243B] p-4">
      <div className="grid gap-3 md:grid-cols-2">
        <div className="md:col-span-2">
          <span className={etiqueta}>Nombres y apellidos</span>
          <input className={campo} value={nombre} onChange={(e) => setNombre(e.target.value)} />
        </div>
        <div>
          <span className={etiqueta}>Celular</span>
          <input className={campo} inputMode="tel" value={celular} onChange={(e) => setCelular(e.target.value)} />
        </div>
        <div>
          <span className={etiqueta}>Correo</span>
          <input className={campo} type="email" value={correo} onChange={(e) => setCorreo(e.target.value)} />
        </div>
      </div>

      {vehs.length > 0 && (
        <div className="space-y-2">
          <span className={etiqueta}>Vehículos</span>
          {vehs.map((v, i) => (
            <div key={v.id} className="grid gap-2 md:grid-cols-[140px_1fr]">
              <input
                className={`${campo} uppercase`}
                value={v.placa}
                placeholder="Placa"
                onChange={(e) =>
                  setVehs((l) => l.map((x, k) => (k === i ? { ...x, placa: e.target.value } : x)))
                }
              />
              <input
                className={campo}
                value={v.modelo}
                placeholder="Modelo"
                onChange={(e) =>
                  setVehs((l) => l.map((x, k) => (k === i ? { ...x, modelo: e.target.value } : x)))
                }
              />
            </div>
          ))}
        </div>
      )}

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