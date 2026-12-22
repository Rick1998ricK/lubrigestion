'use client'

import { useState } from 'react'
import Link from 'next/link'
import { useRouter } from 'next/navigation'
import { Plus, Trash2, Search } from 'lucide-react'
import { createClient } from '@/lib/supabase/client'
import BuscadorProducto, { type OpcionProducto } from '@/components/productos/BuscadorProducto'

export type ProdCot = OpcionProducto & { precio_venta: number; titulo: string }
export type EdicionCot = {
  id: number
  cliente_id: number | null
  nombre: string
  doc: string
  direccion: string
  celular: string
  fecha_venc: string
  observaciones: string
  lineas: { producto_id: number | null; descripcion: string; cantidad: number; precio: number }[]
}
type Linea = { producto_id: number | ''; descripcion: string; cantidad: string; precio: string }

const input =
  'w-full rounded-lg border border-[#17496B] bg-[#061626] px-3 py-2 text-base text-[#F1F5F9] outline-none focus:border-[#FFC107] md:text-sm'
const label = 'mb-1 block text-xs font-semibold uppercase tracking-wider text-[#9FB3C8]'
const soles = (n: number) => 'S/ ' + n.toFixed(2)

function masDias(n: number) {
  return new Date(Date.now() - 5 * 3600e3 + n * 86400e3).toISOString().slice(0, 10)
}

export default function FormCotizacion({
  productos,
  edicion,
}: {
  productos: ProdCot[]
  edicion?: EdicionCot | null
}) {
  const router = useRouter()
  const [clienteId, setClienteId] = useState<number | null>(edicion?.cliente_id ?? null)
  const [nombre, setNombre] = useState(edicion?.nombre ?? '')
  const [doc, setDoc] = useState(edicion?.doc ?? '')
  const [direccion, setDireccion] = useState(edicion?.direccion ?? '')
  const [celular, setCelular] = useState(edicion?.celular ?? '')
  const [venc, setVenc] = useState(edicion?.fecha_venc ?? masDias(7))
  const [obs, setObs] = useState(edicion?.observaciones ?? '')
  const [lineas, setLineas] = useState<Linea[]>(
    edicion && edicion.lineas.length
      ? edicion.lineas.map((l) => ({
          producto_id: l.producto_id ?? '',
          descripcion: l.descripcion,
          cantidad: String(l.cantidad),
          precio: String(l.precio),
        }))
      : [{ producto_id: '', descripcion: '', cantidad: '1', precio: '' }],
  )
  const [busca, setBusca] = useState('')
  const [hallados, setHallados] = useState<any[]>([])
  const [cargando, setCargando] = useState(false)
  const [error, setError] = useState('')

  const total = lineas.reduce((s, l) => s + (Number(l.cantidad) || 0) * (Number(l.precio) || 0), 0)

  async function buscarCliente(texto: string) {
    setBusca(texto)
    const t = texto.trim().replace(/[,()%*]/g, ' ')
    if (t.length < 2) return setHallados([])
    const { data } = await createClient()
      .from('clientes')
      .select('id, nombres_apellidos, celular')
      .or(`nombres_apellidos.ilike.%${t}%,celular.ilike.%${t}%`)
      .limit(6)
    setHallados((data ?? []) as any[])
  }

  function elegirCliente(c: any) {
    setClienteId(c.id)
    setNombre(c.nombres_apellidos ?? '')
    setCelular(c.celular ?? '')
    setBusca('')
    setHallados([])
  }

  function setLinea(i: number, cambio: Partial<Linea>) {
    setLineas((ls) => ls.map((l, k) => (k === i ? { ...l, ...cambio } : l)))
  }

  function elegirProducto(i: number, id: number | '') {
    const p = productos.find((x) => x.id === id)
    if (!p) return setLinea(i, { producto_id: '' })
    setLinea(i, { producto_id: id, descripcion: p.titulo, precio: String(p.precio_venta) })
  }

  async function guardar(e: React.FormEvent) {
    e.preventDefault()
    setError('')
    if (!nombre.trim()) return setError('Escribe el nombre del cliente.')
    const validas = lineas.filter((l) => l.descripcion.trim() !== '')
    if (validas.length === 0) return setError('Agrega al menos una línea con descripción.')
    if (validas.some((l) => !(Number(l.cantidad) > 0) || l.precio === '' || Number(l.precio) < 0))
      return setError('Revisa las cantidades y los precios.')

    setCargando(true)
    const { error } = await createClient().rpc('guardar_cotizacion', {
      p_id: edicion?.id ?? null,
      p_cliente_id: clienteId,
      p_nombre: nombre,
      p_doc: doc,
      p_direccion: direccion,
      p_celular: celular,
      p_fecha_venc: venc,
      p_obs: obs,
      p_items: validas.map((l) => ({
        producto_id: l.producto_id === '' ? null : l.producto_id,
        descripcion: l.descripcion,
        cantidad: Number(l.cantidad),
        precio: Number(l.precio),
      })),
    })
    setCargando(false)
    if (error) return setError(error.message)
    router.push('/cotizaciones')
    router.refresh()
  }

  return (
    <form onSubmit={guardar} className="space-y-5 rounded-2xl border border-[#17496B] bg-[#09243B] p-5">
      <div className="space-y-2">
        <span className={label}>Buscar cliente registrado (opcional)</span>
        <div className="relative">
          <Search size={16} className="absolute left-3 top-3 text-[#9FB3C8]" />
          <input
            className={`${input} pl-9`}
            value={busca}
            onChange={(e) => buscarCliente(e.target.value)}
            placeholder="Nombre o celular…"
          />
          {hallados.length > 0 && (
            <ul className="absolute z-10 mt-1 w-full overflow-hidden rounded-lg border border-[#17496B] bg-[#061626]">
              {hallados.map((c) => (
                <li key={c.id}>
                  <button
                    type="button"
                    onClick={() => elegirCliente(c)}
                    className="block w-full px-3 py-2 text-left text-sm text-[#F1F5F9] hover:bg-[#09243B]"
                  >
                    {c.nombres_apellidos} <span className="text-[#9FB3C8]">· {c.celular}</span>
                  </button>
                </li>
              ))}
            </ul>
          )}
        </div>
      </div>

      <div className="grid gap-4 md:grid-cols-2">
        <div>
          <span className={label}>Nombre del cliente</span>
          <input className={input} value={nombre} onChange={(e) => setNombre(e.target.value)} />
        </div>
        <div>
          <span className={label}>N° de documento (DNI / RUC)</span>
          <input className={input} value={doc} onChange={(e) => setDoc(e.target.value)} />
        </div>
        <div>
          <span className={label}>Dirección</span>
          <input className={input} value={direccion} onChange={(e) => setDireccion(e.target.value)} />
        </div>
        <div>
          <span className={label}>Contacto (celular)</span>
          <input className={input} inputMode="tel" value={celular} onChange={(e) => setCelular(e.target.value)} />
        </div>
        <div>
          <span className={label}>Válida hasta</span>
          <input type="date" className={input} value={venc} onChange={(e) => setVenc(e.target.value)} />
        </div>
      </div>

      <div className="space-y-3">
        <span className={label}>Productos y conceptos</span>
        {lineas.map((l, i) => (
          <div key={i} className="space-y-2 rounded-xl border border-[#17496B] bg-[#061626] p-3">
            <BuscadorProducto
              opciones={productos}
              valor={l.producto_id}
              onChange={(id) => elegirProducto(i, id)}
              className={input}
            />
            <div className="grid grid-cols-[1fr_auto] gap-2 md:grid-cols-[1fr_90px_110px_110px_auto]">
              <input
                className={`${input} col-span-2 md:col-span-1`}
                value={l.descripcion}
                onChange={(e) => setLinea(i, { descripcion: e.target.value })}
                placeholder="Descripción (se imprime en el PDF)"
              />
              <input
                type="number" min={0} step="0.01" className={input} value={l.cantidad}
                onFocus={(e) => e.target.select()}
                onChange={(e) => setLinea(i, { cantidad: e.target.value })}
                aria-label="Cantidad"
              />
              <input
                type="number" min={0} step="0.01" className={input} value={l.precio}
                onChange={(e) => setLinea(i, { precio: e.target.value })}
                placeholder="Precio"
                aria-label="Precio"
              />
              <p className="flex items-center text-sm font-semibold text-[#FFC107]">
                {soles((Number(l.cantidad) || 0) * (Number(l.precio) || 0))}
              </p>
              <button
                type="button"
                onClick={() => setLineas((ls) => (ls.length > 1 ? ls.filter((_, k) => k !== i) : ls))}
                className="rounded-lg p-2 text-[#FF6B5E] hover:bg-[#09243B]"
                aria-label="Quitar"
              >
                <Trash2 size={18} />
              </button>
            </div>
          </div>
        ))}
        <button
          type="button"
          onClick={() => setLineas((ls) => [...ls, { producto_id: '', descripcion: '', cantidad: '1', precio: '' }])}
          className="inline-flex items-center gap-1 text-sm font-semibold text-[#FFC107]"
        >
          <Plus size={16} /> Agregar línea
        </button>
        <p className="text-xs text-[#9FB3C8]">
          Elige un producto para llenar descripción y precio, o escribe un concepto libre (mano de obra, flete…).
        </p>
      </div>

      <div>
        <span className={label}>Observaciones (opcional)</span>
        <input className={input} value={obs} onChange={(e) => setObs(e.target.value)} />
      </div>

      <div className="flex flex-wrap items-center justify-between gap-3 border-t border-[#17496B] pt-4">
        <p className="text-[#F1F5F9]">
          Total: <span className="font-display text-3xl text-[#FFC107]">{soles(total)}</span>
        </p>
        <div className="flex items-center gap-3">
          <Link
            href="/cotizaciones"
            className="rounded-lg border border-[#17496B] px-5 py-3 font-semibold text-[#9FB3C8] hover:bg-[#061626]"
          >
            Cancelar
          </Link>
          <button
            disabled={cargando}
            className="rounded-lg bg-[#FFC107] px-6 py-3 font-bold text-[#061626] disabled:opacity-50"
          >
            {cargando ? 'Guardando…' : edicion ? 'Guardar cambios' : 'Guardar cotización'}
          </button>
        </div>
      </div>

      {error && <p className="text-sm text-[#FF6B5E]">{error}</p>}
    </form>
  )
}