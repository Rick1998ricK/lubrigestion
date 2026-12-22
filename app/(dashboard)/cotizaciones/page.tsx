import Link from 'next/link'
import { Plus } from 'lucide-react'
import { createClient } from '@/lib/supabase/server'
import ListaCotizaciones from '@/components/cotizaciones/ListaCotizaciones'

const ESTADOS: [string, string][] = [
  ['todas', 'Todas'],
  ['pendiente', 'Pendientes'],
  ['vencidas', 'Vencidas'],
  ['aceptada', 'Aceptadas'],
  ['rechazada', 'Rechazadas'],
]

export default async function CotizacionesPage({
  searchParams,
}: {
  searchParams: Promise<{ q?: string; estado?: string }>
}) {
  const sp = await searchParams
  const q = (sp.q ?? '').replace(/[,()%*\\]/g, ' ').replace(/\s+/g, ' ').trim().slice(0, 60)
  const estado = ESTADOS.some(([k]) => k === sp.estado) ? (sp.estado as string) : 'todas'
  const hoy = new Date(Date.now() - 5 * 3600e3).toISOString().slice(0, 10)

  const supabase = await createClient()
  let consulta = supabase
    .from('cotizaciones')
    .select('id, fecha, fecha_venc, cliente_nombre, cliente_celular, total, estado, venta_id')
  if (q) {
    const f = [`cliente_nombre.ilike.%${q}%`, `cliente_celular.ilike.%${q}%`]
    if (/^\d+$/.test(q)) f.push(`id.eq.${Number(q)}`)
    consulta = consulta.or(f.join(','))
  }
  if (estado === 'pendiente') consulta = consulta.eq('estado', 'pendiente').gte('fecha_venc', hoy)
  if (estado === 'vencidas') consulta = consulta.eq('estado', 'pendiente').lt('fecha_venc', hoy)
  if (estado === 'aceptada' || estado === 'rechazada') consulta = consulta.eq('estado', estado)

  const [{ data }, { data: org }] = await Promise.all([
    consulta.order('id', { ascending: false }).limit(100),
    supabase.from('organizaciones').select('id, nombre').single(),
  ])

  const cotizaciones = ((data ?? []) as any[]).map((c) => ({
    id: c.id as number,
    fecha: c.fecha as string,
    fecha_venc: c.fecha_venc as string,
    cliente: c.cliente_nombre as string,
    celular: (c.cliente_celular ?? '') as string,
    total: Number(c.total),
    estado: c.estado as string,
    venta_id: (c.venta_id ?? null) as number | null,
  }))

  const campo =
    'rounded-lg border border-[#17496B] bg-[#061626] px-3 py-2 text-base text-[#F1F5F9] outline-none focus:border-[#FFC107] md:text-sm'

  return (
    <div className="space-y-6">
      <div className="flex flex-wrap items-end justify-between gap-3">
        <h1 className="font-display text-4xl uppercase tracking-wide text-[#F1F5F9] md:text-5xl">
          Cotizaciones
        </h1>
        <Link
          href="/cotizaciones/nueva"
          className="inline-flex items-center gap-1 rounded-lg bg-[#FFC107] px-5 py-2.5 font-bold text-[#061626]"
        >
          <Plus size={18} /> Nueva cotización
        </Link>
      </div>

      <form method="get" action="/cotizaciones" className="flex flex-wrap items-center gap-2">
        <input
          name="q"
          type="search"
          defaultValue={q}
          placeholder="Buscar cliente, celular o N° de cotización…"
          className={`${campo} min-w-0 flex-1`}
        />
        <select name="estado" defaultValue={estado} className={campo}>
          {ESTADOS.map(([k, t]) => (
            <option key={k} value={k}>{t}</option>
          ))}
        </select>
        <button className="rounded-lg bg-[#FFC107] px-5 py-2 text-sm font-bold text-[#061626]">Buscar</button>
        {(q || estado !== 'todas') && (
          <Link href="/cotizaciones" className="text-sm font-semibold text-[#9FB3C8] underline">
            Limpiar
          </Link>
        )}
      </form>

      <ListaCotizaciones
        cotizaciones={cotizaciones}
        hoy={hoy}
        orgId={(org?.id ?? '') as string}
        orgNombre={(org?.nombre ?? 'Lubricentro') as string}
      />
    </div>
  )
}