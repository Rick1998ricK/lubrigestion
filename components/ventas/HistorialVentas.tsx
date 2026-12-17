'use client'

import { fechaHoraLima } from '@/lib/fechas'
import { useState } from 'react'
import { useRouter } from 'next/navigation'
import { Ban, Pencil, Trash2 } from 'lucide-react'
import { createClient } from '@/lib/supabase/client'
import BuscadorProducto, { type OpcionProducto } from '@/components/productos/BuscadorProducto'
import ConstanciaVenta from './ConstanciaVenta'

type Item = {
  id: number
  tipo: string
  productoId: number | null
  nombre: string
  cantidad: number
  precio: number
  subtotal: number
  bonificacion: boolean
}
type Venta = {
  id: number
  fecha: string
  total: number
  anulada: boolean
  motivo: string | null
  cliente: string
  vehiculo: string
  items: Item[]
}
type Prod = OpcionProducto & { precio_venta: number }
type Borrador = {
  id: number
  esProducto: boolean
  nombre: string
  producto_id: number | ''
  cantidad: number
  precio: number
  bonif: boolean
}

const soles = (n: number) =>
  'S/ ' + n.toLocaleString('es-PE', { minimumFractionDigits: 2, maximumFractionDigits: 2 })

const input =
  'w-full rounded-lg border border-[#17496B] bg-[#061626] px-3 py-2 text-base text-[#F1F5F9] outline-none focus:border-[#FFC107] md:text-sm'

export default function HistorialVentas({
  ventas,
  esAdmin,
  productos,
  orgId,
}: {
  ventas: Venta[]
  esAdmin: boolean
  productos: Prod[]
  orgId: string
}) {
  const router = useRouter()
  const [trabajando, setTrabajando] = useState<number | null>(null)
  const [error, setError] = useState('')
  const [verAnuladas, setVerAnuladas] = useState(true)
  const [editando, setEditando] = useState<number | null>(null)
  const [borrador, setBorrador] = useState<Borrador[]>([])

  async function anular(v: Venta) {
    const motivo = window.prompt(
      `Anular la venta de ${v.cliente} por ${soles(v.total)}.\n\nEl stock de los productos volverá al inventario.\nMotivo de la anulación (obligatorio):`,
    )
    if (!motivo || !motivo.trim()) return

    setTrabajando(v.id)
    setError('')
    const { error } = await createClient().rpc('anular_venta', {
      p_venta_id: v.id,
      p_motivo: motivo,
    })
    setTrabajando(null)
    if (error) return setError(error.message)
    router.refresh()
  }

  function abrirEdicion(v: Venta) {
    setError('')
    setEditando(v.id)
    setBorrador(
      v.items.map((it) => ({
        id: it.id,
        esProducto: it.tipo !== 'servicio' && it.productoId != null,
        nombre: it.nombre,
        producto_id: it.productoId ?? '',
        cantidad: it.cantidad,
        precio: it.precio,
        bonif: it.bonificacion,
      })),
    )
  }

  function setLinea(i: number, cambio: Partial<Borrador>) {
    setBorrador((b) => b.map((l, k) => (k === i ? { ...l, ...cambio } : l)))
  }

  function elegirProducto(i: number, id: number | '') {
    const p = productos.find((x) => x.id === id)
    setLinea(i, { producto_id: id, precio: p ? p.precio_venta : borrador[i].precio })
  }

  const totalBorrador = borrador.reduce((s, l) => s + (l.bonif ? 0 : l.cantidad * l.precio), 0)

  async function guardarEdicion(v: Venta) {
    setError('')
    if (borrador.length === 0) return setError('La venta debe conservar al menos una línea.')
    if (borrador.some((l) => l.esProducto && l.producto_id === ''))
      return setError('Hay una línea sin producto.')
    if (borrador.some((l) => l.cantidad <= 0)) return setError('Las cantidades deben ser mayores a 0.')

    const cambia = Math.abs(totalBorrador - v.total) > 0.005
    if (
      cambia &&
      !window.confirm(
        `El total pasará de ${soles(v.total)} a ${soles(totalBorrador)}.\nSi la caja de ese día ya se cerró, el cierre no se recalcula.\n\n¿Guardar los cambios?`,
      )
    )
      return

    setTrabajando(v.id)
    const { error } = await createClient().rpc('editar_venta', {
      p_venta_id: v.id,
      p_items: borrador.map((l) => ({
        id: l.id,
        producto_id: l.esProducto ? l.producto_id : null,
        cantidad: l.cantidad,
        precio_venta: l.precio,
        es_bonificacion: l.bonif,
      })),
    })
    setTrabajando(null)
    if (error) return setError(error.message)
    setEditando(null)
    router.refresh()
  }

  const lista = verAnuladas ? ventas : ventas.filter((v) => !v.anulada)

  return (
    <>
      <label className="flex items-center gap-2 text-sm text-[#9FB3C8]">
        <input
          type="checkbox"
          checked={verAnuladas}
          onChange={(e) => setVerAnuladas(e.target.checked)}
          className="h-4 w-4 accent-[#FFC107]"
        />
        Mostrar ventas anuladas
      </label>
      {error && <p className="text-sm text-[#FF6B5E]">{error}</p>}
      {lista.length === 0 && <p className="text-sm text-[#9FB3C8]">No hay ventas para mostrar.</p>}

      <div className="space-y-3">
        {lista.map((v) => (
          <div
            key={v.id}
            className={`rounded-xl border bg-[#09243B] p-4 ${v.anulada ? 'border-[#FF6B5E]/40' : 'border-[#17496B]'}`}
          >
            <div className="flex flex-wrap items-start justify-between gap-3">
              <div className="min-w-0">
                <p className={`truncate font-semibold ${v.anulada ? 'text-[#9FB3C8] line-through' : 'text-[#F1F5F9]'}`}>
                  {v.cliente}
                </p>
                <p className="text-xs text-[#9FB3C8]">
                  N° {String(v.id).padStart(5, '0')} ·{' '}
                  {fechaHoraLima(v.fecha)}
                  {v.vehiculo ? ` · ${v.vehiculo}` : ''}
                </p>
              </div>
              <div className="flex items-center gap-3">
                {v.anulada && (
                  <span className="rounded-full bg-[#FF6B5E]/15 px-2 py-0.5 text-xs font-semibold text-[#FF6B5E]">
                    Anulada
                  </span>
                )}
                <span className={`font-display text-2xl ${v.anulada ? 'text-[#9FB3C8] line-through' : 'text-[#FFC107]'}`}>
                  {soles(editando === v.id ? totalBorrador : v.total)}
                </span>
              </div>
            </div>

            {editando === v.id ? (
              <div className="mt-3 space-y-3 rounded-xl border border-[#17496B] bg-[#061626] p-3">
                <p className="text-xs text-[#9FB3C8]">
                  Corrige producto, cantidad o precio. El stock se ajusta solo. Usa el basurero para quitar una línea.
                </p>
                {borrador.map((l, i) => (
                  <div key={l.id} className="space-y-1">
                    <div className="grid grid-cols-[1fr_auto] gap-2 md:grid-cols-[1fr_80px_110px_auto]">
                      <div className="col-span-2 md:col-span-1">
                        {l.esProducto ? (
                          <BuscadorProducto
                            opciones={productos}
                            valor={l.producto_id}
                            onChange={(id) => elegirProducto(i, id)}
                            className={input}
                          />
                        ) : (
                          <p className="px-1 py-2 text-sm text-[#F1F5F9]">{l.nombre} (servicio)</p>
                        )}
                      </div>
                      <input
                        type="number" min={1} step={1} className={input} value={l.cantidad}
                        onFocus={(e) => e.target.select()}
                        onChange={(e) => setLinea(i, { cantidad: Math.max(0, Math.floor(Number(e.target.value) || 0)) })}
                        aria-label="Cantidad"
                      />
                      <input
                        type="number" min={0} step="0.01" className={input} value={l.precio}
                        onChange={(e) => setLinea(i, { precio: Number(e.target.value) })}
                        aria-label="Precio unitario"
                      />
                      <button
                        type="button"
                        onClick={() => setBorrador((b) => b.filter((_, k) => k !== i))}
                        className="rounded-lg p-2 text-[#FF6B5E] hover:bg-[#09243B]"
                        aria-label="Quitar línea"
                      >
                        <Trash2 size={18} />
                      </button>
                    </div>
                    {l.bonif && <p className="text-xs text-[#3DDC97]">bonificación</p>}
                  </div>
                ))}
                <div className="flex gap-2">
                  <button
                    type="button"
                    onClick={() => guardarEdicion(v)}
                    disabled={trabajando === v.id}
                    className="rounded-lg bg-[#FFC107] px-5 py-2 text-sm font-bold text-[#061626] disabled:opacity-50"
                  >
                    {trabajando === v.id ? 'Guardando…' : 'Guardar cambios'}
                  </button>
                  <button
                    type="button"
                    onClick={() => setEditando(null)}
                    className="rounded-lg border border-[#17496B] px-4 py-2 text-sm font-semibold text-[#9FB3C8]"
                  >
                    Cancelar
                  </button>
                </div>
              </div>
            ) : (
              <ul className="mt-2 space-y-0.5 text-sm text-[#F1F5F9]">
                {v.items.map((it) => (
                  <li key={it.id} className="flex justify-between gap-3">
                    <span className="min-w-0 truncate">
                      {it.cantidad} × {it.nombre}
                      {it.bonificacion && <span className="ml-2 text-xs text-[#3DDC97]">bonificación</span>}
                    </span>
                    <span className="shrink-0 text-[#9FB3C8]">{soles(it.subtotal)}</span>
                  </li>
                ))}
              </ul>
            )}

            {v.anulada && v.motivo && (
              <p className="mt-2 text-xs text-[#FF6B5E]">Motivo: {v.motivo}</p>
            )}

            {!v.anulada && editando !== v.id && (
              <div className="mt-3 flex flex-wrap gap-2">
                {esAdmin && (
                  <button
                    onClick={() => abrirEdicion(v)}
                    className="inline-flex items-center gap-1 rounded-lg border border-[#FFC107] px-3 py-1.5 text-sm font-semibold text-[#FFC107] hover:bg-[#FFC107] hover:text-[#061626]"
                  >
                    <Pencil size={15} /> Editar
                  </button>
                )}
                {esAdmin && (
                  <button
                    onClick={() => anular(v)}
                    disabled={trabajando === v.id}
                    className="inline-flex items-center gap-1 rounded-lg border border-[#FF6B5E] px-3 py-1.5 text-sm font-semibold text-[#FF6B5E] hover:bg-[#FF6B5E] hover:text-[#061626] disabled:opacity-50"
                  >
                    <Ban size={15} /> {trabajando === v.id ? 'Anulando…' : 'Anular venta'}
                  </button>
                )}
              </div>
            )}

            {!v.anulada && editando !== v.id && <ConstanciaVenta ventaId={v.id} orgId={orgId} />}
          </div>
        ))}
      </div>
    </>
  )
}