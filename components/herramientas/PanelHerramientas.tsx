'use client'

import { useEffect, useState } from 'react'
import { useRouter } from 'next/navigation'
import { ArrowDownToLine, ArrowUpFromLine, History, Pencil, Plus, Search, Trash2 } from 'lucide-react'
import { createClient } from '@/lib/supabase/client'
import { fechaHoraLima } from '@/lib/fechas'
import { CATEGORIAS, ETIQUETA_MOTIVO, MOTIVOS_INGRESO, MOTIVOS_SALIDA } from '@/lib/herramientas'

export type ItemHerr = {
  id: number
  nombre: string
  categoria: string
  ubicacion: string | null
  stock: number
  prestado: number
  stock_minimo: number | null
  costo_ref: number
}
type Que = 'ingreso' | 'salida' | 'baja' | 'editar' | 'historial'

const input =
  'w-full rounded-lg border border-[#17496B] bg-[#061626] px-3 py-2 text-base text-[#F1F5F9] outline-none focus:border-[#FFC107] md:text-sm'
const label = 'mb-1 block text-xs font-semibold uppercase tracking-wider text-[#9FB3C8]'
const soles = (n: number) =>
  'S/ ' + n.toLocaleString('es-PE', { minimumFractionDigits: 2, maximumFractionDigits: 2 })

function Botones({ cargando, texto, onCancelar }: { cargando: boolean; texto: string; onCancelar: () => void }) {
  return (
    <div className="flex gap-2">
      <button
        disabled={cargando}
        className="rounded-lg bg-[#FFC107] px-5 py-2 text-sm font-bold text-[#061626] disabled:opacity-50"
      >
        {cargando ? 'Guardando…' : texto}
      </button>
      <button
        type="button"
        onClick={onCancelar}
        className="rounded-lg border border-[#17496B] px-4 py-2 text-sm font-semibold text-[#9FB3C8]"
      >
        Cancelar
      </button>
    </div>
  )
}

function FormNueva({ esAdmin, onListo }: { esAdmin: boolean; onListo: () => void }) {
  const [f, setF] = useState({
    nombre: '', categoria: 'herramienta', ubicacion: '', cantidad: '1', costo: '', minimo: '',
    responsable: '', justificacion: '',
  })
  const [cargando, setCargando] = useState(false)
  const [error, setError] = useState('')
  const set = (k: string, v: string) => setF((x) => ({ ...x, [k]: v }))
  const cant = Math.floor(Number(f.cantidad)) || 0

  async function guardar(e: React.FormEvent) {
    e.preventDefault()
    setError('')
    if (!f.nombre.trim()) return setError('Escribe el nombre.')
    if (cant > 0 && f.responsable.trim().length < 3) return setError('Indica quién entrega las unidades.')
    if (cant > 0 && f.justificacion.trim().length < 10) return setError('Explica el origen (mínimo 10 caracteres).')
    setCargando(true)
    const { error } = await createClient().rpc('crear_herramienta', {
      p_nombre: f.nombre,
      p_categoria: f.categoria,
      p_ubicacion: f.ubicacion,
      p_cantidad: cant,
      p_costo_ref: Number(f.costo) || 0,
      p_stock_minimo: f.minimo === '' ? null : Math.floor(Number(f.minimo)),
      p_responsable: f.responsable,
      p_justificacion: f.justificacion,
    })
    setCargando(false)
    if (error) return setError(error.message)
    onListo()
  }

  return (
    <form onSubmit={guardar} className="space-y-4 rounded-2xl border border-[#FFC107]/40 bg-[#09243B] p-5">
      <h2 className="font-display text-2xl uppercase tracking-wide text-[#FFC107]">Nueva herramienta o material</h2>
      <div className="grid gap-4 md:grid-cols-3">
        <div className="md:col-span-2">
          <span className={label}>Nombre</span>
          <input className={input} value={f.nombre} onChange={(e) => set('nombre', e.target.value)}
            placeholder="Ej. Llave de cruz, gata hidráulica, embudo grande…" />
        </div>
        <div>
          <span className={label}>Categoría</span>
          <select className={input} value={f.categoria} onChange={(e) => set('categoria', e.target.value)}>
            {Object.entries(CATEGORIAS).map(([k, t]) => <option key={k} value={k}>{t}</option>)}
          </select>
        </div>
        <div>
          <span className={label}>Unidades que ingresan</span>
          <input type="number" min={0} className={input} value={f.cantidad}
            onFocus={(e) => e.target.select()} onChange={(e) => set('cantidad', e.target.value)} />
        </div>
        <div>
          <span className={label}>Ubicación</span>
          <input className={input} value={f.ubicacion} onChange={(e) => set('ubicacion', e.target.value)}
            placeholder="Ej. Tablero 1" />
        </div>
        <div>
          <span className={label}>Aviso si quedan (mínimo)</span>
          <input type="number" min={0} className={input} value={f.minimo} onChange={(e) => set('minimo', e.target.value)} />
        </div>
        {esAdmin && (
          <div>
            <span className={label}>Valor referencial c/u (S/)</span>
            <input type="number" min={0} step="0.01" className={input} value={f.costo}
              onChange={(e) => set('costo', e.target.value)} />
          </div>
        )}
        {cant > 0 && (
          <>
            <div>
              <span className={label}>¿Quién las entrega?</span>
              <input className={input} value={f.responsable} onChange={(e) => set('responsable', e.target.value)} />
            </div>
            <div className="md:col-span-3">
              <span className={label}>Justificación del ingreso</span>
              <input className={input} value={f.justificacion} onChange={(e) => set('justificacion', e.target.value)}
                placeholder="Ej. Compra en Ferretería Central, factura F001-234" />
            </div>
          </>
        )}
      </div>
      {error && <p className="text-sm text-[#FF6B5E]">{error}</p>}
      <Botones cargando={cargando} texto="Crear" onCancelar={onListo} />
    </form>
  )
}

function FormMov({ item, que, onListo, onCancelar }: { item: ItemHerr; que: 'ingreso' | 'salida'; onListo: () => void; onCancelar: () => void }) {
  const motivos = que === 'ingreso' ? MOTIVOS_INGRESO : MOTIVOS_SALIDA
  const [cantidad, setCantidad] = useState('1')
  const [motivo, setMotivo] = useState(motivos[0][0])
  const [responsable, setResponsable] = useState('')
  const [just, setJust] = useState('')
  const [cargando, setCargando] = useState(false)
  const [error, setError] = useState('')

  async function guardar(e: React.FormEvent) {
    e.preventDefault()
    setError('')
    const n = Math.floor(Number(cantidad)) || 0
    if (n <= 0) return setError('Indica una cantidad mayor a 0.')
    if (responsable.trim().length < 3)
      return setError(que === 'ingreso' ? 'Indica quién la entrega.' : 'Indica quién se la lleva.')
    if (just.trim().length < 10) return setError('Explica el motivo (mínimo 10 caracteres).')
    setCargando(true)
    const { error } = await createClient().rpc('mover_herramienta', {
      p_id: item.id,
      p_tipo: que,
      p_cantidad: n,
      p_motivo_tipo: motivo,
      p_justificacion: just,
      p_responsable: responsable,
    })
    setCargando(false)
    if (error) return setError(error.message)
    onListo()
  }

  return (
    <form onSubmit={guardar} className="space-y-3 rounded-xl border border-[#17496B] bg-[#061626] p-4">
      <p className="text-sm font-semibold text-[#F1F5F9]">
        {que === 'ingreso' ? 'Registrar ingreso' : 'Registrar salida'} · {item.nombre}
      </p>
      <div className="grid gap-3 md:grid-cols-3">
        <div>
          <span className={label}>Cantidad</span>
          <input type="number" min={1} className={input} value={cantidad}
            onFocus={(e) => e.target.select()} onChange={(e) => setCantidad(e.target.value)} />
        </div>
        <div>
          <span className={label}>Motivo</span>
          <select className={input} value={motivo} onChange={(e) => setMotivo(e.target.value)}>
            {motivos.map(([k, t]) => <option key={k} value={k}>{t}</option>)}
          </select>
        </div>
        <div>
          <span className={label}>{que === 'ingreso' ? '¿Quién la entrega?' : '¿Quién se la lleva?'}</span>
          <input className={input} value={responsable} onChange={(e) => setResponsable(e.target.value)} />
        </div>
        <div className="md:col-span-3">
          <span className={label}>Justificación (obligatoria)</span>
          <input className={input} value={just} onChange={(e) => setJust(e.target.value)}
            placeholder={que === 'ingreso' ? 'Ej. Se compró para reponer la que se rompió' : 'Ej. Se la lleva el mecánico Luis para trabajo a domicilio'} />
          <p className="mt-1 text-xs text-[#9FB3C8]">{just.trim().length} / 10 caracteres mínimos</p>
        </div>
      </div>
      {error && <p className="text-sm text-[#FF6B5E]">{error}</p>}
      <Botones cargando={cargando} texto="Registrar" onCancelar={onCancelar} />
    </form>
  )
}

function FormBaja({ item, onListo, onCancelar }: { item: ItemHerr; onListo: () => void; onCancelar: () => void }) {
  const [motivo, setMotivo] = useState('')
  const [cargando, setCargando] = useState(false)
  const [error, setError] = useState('')

  async function guardar(e: React.FormEvent) {
    e.preventDefault()
    setError('')
    if (motivo.trim().length < 10) return setError('Explica el motivo (mínimo 10 caracteres).')
    if (!window.confirm(`¿Eliminar "${item.nombre}" de la lista? Quedará en el historial.`)) return
    setCargando(true)
    const { error } = await createClient().rpc('eliminar_herramienta', { p_id: item.id, p_motivo: motivo })
    setCargando(false)
    if (error) return setError(error.message)
    onListo()
  }

  return (
    <form onSubmit={guardar} className="space-y-3 rounded-xl border border-[#FF6B5E]/50 bg-[#061626] p-4">
      <p className="text-sm font-semibold text-[#FF6B5E]">Eliminar «{item.nombre}»</p>
      <div>
        <span className={label}>Justificación de la baja (obligatoria)</span>
        <input className={input} value={motivo} onChange={(e) => setMotivo(e.target.value)}
          placeholder="Ej. Ya no se usa en el taller, se botó por estar oxidada" />
      </div>
      {error && <p className="text-sm text-[#FF6B5E]">{error}</p>}
      <Botones cargando={cargando} texto="Eliminar" onCancelar={onCancelar} />
    </form>
  )
}

function FormEditar({ item, onListo, onCancelar }: { item: ItemHerr; onListo: () => void; onCancelar: () => void }) {
  const [f, setF] = useState({
    nombre: item.nombre, categoria: item.categoria, ubicacion: item.ubicacion ?? '',
    minimo: item.stock_minimo == null ? '' : String(item.stock_minimo), costo: String(item.costo_ref),
  })
  const [cargando, setCargando] = useState(false)
  const [error, setError] = useState('')
  const set = (k: string, v: string) => setF((x) => ({ ...x, [k]: v }))

  async function guardar(e: React.FormEvent) {
    e.preventDefault()
    setError('')
    setCargando(true)
    const { error } = await createClient().rpc('editar_herramienta', {
      p_id: item.id,
      p_nombre: f.nombre,
      p_categoria: f.categoria,
      p_ubicacion: f.ubicacion,
      p_stock_minimo: f.minimo === '' ? null : Math.floor(Number(f.minimo)),
      p_costo_ref: Number(f.costo) || 0,
    })
    setCargando(false)
    if (error) return setError(error.message)
    onListo()
  }

  return (
    <form onSubmit={guardar} className="space-y-3 rounded-xl border border-[#17496B] bg-[#061626] p-4">
      <div className="grid gap-3 md:grid-cols-3">
        <div className="md:col-span-2">
          <span className={label}>Nombre</span>
          <input className={input} value={f.nombre} onChange={(e) => set('nombre', e.target.value)} />
        </div>
        <div>
          <span className={label}>Categoría</span>
          <select className={input} value={f.categoria} onChange={(e) => set('categoria', e.target.value)}>
            {Object.entries(CATEGORIAS).map(([k, t]) => <option key={k} value={k}>{t}</option>)}
          </select>
        </div>
        <div>
          <span className={label}>Ubicación</span>
          <input className={input} value={f.ubicacion} onChange={(e) => set('ubicacion', e.target.value)} />
        </div>
        <div>
          <span className={label}>Aviso si quedan</span>
          <input type="number" min={0} className={input} value={f.minimo} onChange={(e) => set('minimo', e.target.value)} />
        </div>
        <div>
          <span className={label}>Valor referencial (S/)</span>
          <input type="number" min={0} step="0.01" className={input} value={f.costo} onChange={(e) => set('costo', e.target.value)} />
        </div>
      </div>
      {error && <p className="text-sm text-[#FF6B5E]">{error}</p>}
      <Botones cargando={cargando} texto="Guardar" onCancelar={onCancelar} />
    </form>
  )
}

function Historial({ item }: { item: ItemHerr }) {
  const [filas, setFilas] = useState<any[] | null>(null)
  const [error, setError] = useState('')

  useEffect(() => {
    createClient()
      .from('movimientos_herramienta')
      .select('id, tipo, cantidad, motivo_tipo, justificacion, responsable, stock_anterior, stock_nuevo, creado_en, usuarios(nombre)')
      .eq('herramienta_id', item.id)
      .order('id', { ascending: false })
      .limit(40)
      .then(({ data, error }) => {
        if (error) setError(error.message)
        else setFilas((data ?? []) as any[])
      })
  }, [item.id])

  if (error) return <p className="text-sm text-[#FF6B5E]">{error}</p>
  if (!filas) return <p className="text-sm text-[#9FB3C8]">Cargando historial…</p>
  if (filas.length === 0) return <p className="text-sm text-[#9FB3C8]">Sin movimientos todavía.</p>
  return (
    <ul className="divide-y divide-[#17496B] rounded-xl border border-[#17496B] bg-[#061626] px-4">
      {filas.map((m) => (
        <li key={m.id} className="space-y-0.5 py-2 text-sm">
          <div className="flex justify-between gap-3">
            <span className={m.tipo === 'ingreso' ? 'font-semibold text-[#3DDC97]' : 'font-semibold text-[#FF6B5E]'}>
              {m.tipo === 'ingreso' ? '+' : '−'}{m.cantidad} · {ETIQUETA_MOTIVO[m.motivo_tipo] ?? m.motivo_tipo}
            </span>
            <span className="shrink-0 text-xs text-[#9FB3C8]">{fechaHoraLima(m.creado_en)}</span>
          </div>
          <p className="text-[#F1F5F9]">{m.justificacion}</p>
          <p className="text-xs text-[#9FB3C8]">
            {m.responsable} · registró {m.usuarios?.nombre ?? '—'} · stock {m.stock_anterior} → {m.stock_nuevo}
          </p>
        </li>
      ))}
    </ul>
  )
}

export default function PanelHerramientas({ items, esAdmin }: { items: ItemHerr[]; esAdmin: boolean }) {
  const router = useRouter()
  const [q, setQ] = useState('')
  const [nuevo, setNuevo] = useState(false)
  const [accion, setAccion] = useState<{ id: number; que: Que } | null>(null)

  const t = q.trim().toLowerCase()
  const visibles = t
    ? items.filter((i) => `${i.nombre} ${i.ubicacion ?? ''} ${CATEGORIAS[i.categoria] ?? ''}`.toLowerCase().includes(t))
    : items

  const unidades = items.reduce((s, i) => s + i.stock, 0)
  const prestadas = items.reduce((s, i) => s + i.prestado, 0)
  const valor = items.reduce((s, i) => s + (i.stock + i.prestado) * i.costo_ref, 0)

  function listo() {
    setNuevo(false)
    setAccion(null)
    router.refresh()
  }

  const btn = 'inline-flex items-center gap-1 rounded-lg border px-3 py-1.5 text-sm font-semibold'

  return (
    <div className="space-y-5">
      <div className={`grid grid-cols-2 gap-4 ${esAdmin ? 'lg:grid-cols-4' : 'lg:grid-cols-3'}`}>
        <div className="rounded-2xl border border-[#17496B] bg-[#09243B] p-5">
          <p className="text-xs uppercase tracking-wider text-[#9FB3C8]">Ítems</p>
          <p className="mt-1 font-display text-3xl text-[#FFC107]">{items.length}</p>
        </div>
        <div className="rounded-2xl border border-[#17496B] bg-[#09243B] p-5">
          <p className="text-xs uppercase tracking-wider text-[#9FB3C8]">Unidades disponibles</p>
          <p className="mt-1 font-display text-3xl text-[#3DDC97]">{unidades}</p>
        </div>
        <div className="rounded-2xl border border-[#17496B] bg-[#09243B] p-5">
          <p className="text-xs uppercase tracking-wider text-[#9FB3C8]">En préstamo</p>
          <p className={`mt-1 font-display text-3xl ${prestadas ? 'text-[#FFC107]' : 'text-[#F1F5F9]'}`}>{prestadas}</p>
        </div>
        {esAdmin && (
          <div className="rounded-2xl border border-[#17496B] bg-[#09243B] p-5">
            <p className="text-xs uppercase tracking-wider text-[#9FB3C8]">Valor referencial</p>
            <p className="mt-1 font-display text-3xl text-[#F1F5F9]">{soles(valor)}</p>
          </div>
        )}
      </div>

      <div className="flex flex-wrap items-center gap-2">
        <div className="relative min-w-0 flex-1">
          <Search size={16} className="absolute left-3 top-3 text-[#9FB3C8]" />
          <input className={`${input} pl-9`} value={q} onChange={(e) => setQ(e.target.value)}
            placeholder="Buscar herramienta, material o ubicación…" />
        </div>
        <button
          onClick={() => setNuevo((v) => !v)}
          className="inline-flex items-center gap-1 rounded-lg bg-[#FFC107] px-5 py-2.5 font-bold text-[#061626]"
        >
          <Plus size={18} /> Nueva
        </button>
      </div>

      {nuevo && <FormNueva esAdmin={esAdmin} onListo={listo} />}

      <div className="space-y-3">
        {visibles.length === 0 && <p className="text-sm text-[#9FB3C8]">No hay herramientas para mostrar.</p>}
        {visibles.map((i) => {
          const bajo = i.stock_minimo != null && i.stock <= i.stock_minimo
          const act = accion?.id === i.id ? accion.que : null
          return (
            <div key={i.id} className="space-y-3 rounded-xl border border-[#17496B] bg-[#09243B] p-4">
              <div className="flex flex-wrap items-start justify-between gap-3">
                <div className="min-w-0">
                  <p className="font-semibold text-[#F1F5F9]">
                    {i.nombre}{' '}
                    <span className="ml-1 rounded-full bg-[#17496B]/50 px-2 py-0.5 text-xs font-semibold text-[#9FB3C8]">
                      {CATEGORIAS[i.categoria] ?? i.categoria}
                    </span>
                  </p>
                  <p className="text-xs text-[#9FB3C8]">
                    {i.ubicacion ? `Ubicación: ${i.ubicacion}` : 'Sin ubicación'}
                    {esAdmin && i.costo_ref > 0 ? ` · ${soles(i.costo_ref)} c/u` : ''}
                  </p>
                </div>
                <div className="text-right">
                  <p className={`font-display text-3xl ${bajo ? 'text-[#FF6B5E]' : 'text-[#3DDC97]'}`}>{i.stock}</p>
                  <p className="text-xs text-[#9FB3C8]">
                    disponible{i.prestado > 0 ? ` · ${i.prestado} en préstamo` : ''}
                  </p>
                  {bajo && <p className="text-xs font-semibold text-[#FF6B5E]">Stock bajo</p>}
                </div>
              </div>

              <div className="flex flex-wrap gap-2">
                <button onClick={() => setAccion({ id: i.id, que: 'ingreso' })}
                  className={`${btn} border-[#3DDC97] text-[#3DDC97] hover:bg-[#3DDC97] hover:text-[#061626]`}>
                  <ArrowDownToLine size={15} /> Ingreso
                </button>
                <button onClick={() => setAccion({ id: i.id, que: 'salida' })}
                  className={`${btn} border-[#FFC107] text-[#FFC107] hover:bg-[#FFC107] hover:text-[#061626]`}>
                  <ArrowUpFromLine size={15} /> Salida
                </button>
                <button onClick={() => setAccion(act === 'historial' ? null : { id: i.id, que: 'historial' })}
                  className={`${btn} border-[#17496B] text-[#F1F5F9] hover:border-[#FFC107]`}>
                  <History size={15} /> Historial
                </button>
                {esAdmin && (
                  <>
                    <button onClick={() => setAccion({ id: i.id, que: 'editar' })}
                      className={`${btn} border-[#17496B] text-[#F1F5F9] hover:border-[#FFC107]`}>
                      <Pencil size={15} /> Editar
                    </button>
                    <button onClick={() => setAccion({ id: i.id, que: 'baja' })}
                      className={`${btn} border-[#FF6B5E] text-[#FF6B5E] hover:bg-[#FF6B5E] hover:text-[#061626]`}>
                      <Trash2 size={15} /> Eliminar
                    </button>
                  </>
                )}
              </div>

              {(act === 'ingreso' || act === 'salida') && (
                <FormMov item={i} que={act} onListo={listo} onCancelar={() => setAccion(null)} />
              )}
              {act === 'baja' && <FormBaja item={i} onListo={listo} onCancelar={() => setAccion(null)} />}
              {act === 'editar' && <FormEditar item={i} onListo={listo} onCancelar={() => setAccion(null)} />}
              {act === 'historial' && <Historial item={i} />}
            </div>
          )
        })}
      </div>
    </div>
  )
}