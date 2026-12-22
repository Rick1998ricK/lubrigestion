import Link from 'next/link'
import { Download } from 'lucide-react'
import { createClient } from '@/lib/supabase/server'
import FormIngreso from '@/components/ingresos/FormIngreso'
import ListaIngresos from '@/components/ingresos/ListaIngresos'

const TABS: [string, string][] = [
  ['hoy', 'Hoy'],
  ['semana', 'Esta semana'],
  ['mes', 'Este mes'],
]

const soles = (n: number) =>
  'S/ ' + n.toLocaleString('es-PE', { minimumFractionDigits: 2, maximumFractionDigits: 2 })

export default async function IngresosPage({ searchParams }: { searchParams: Promise<{ p?: string }> }) {
  const sp = await searchParams
  const p = TABS.some(([k]) => k === sp.p) ? (sp.p as string) : 'mes'

  const supabase = await createClient()
  const { data: { user } } = await supabase.auth.getUser()
  const { data: perfil } = await supabase.from('usuarios').select('rol').eq('id', user!.id).single()
  const esAdmin = perfil?.rol === 'admin'

  const hoy = new Date(Date.now() - 5 * 3600e3).toISOString().slice(0, 10)
  const dow = new Date(hoy + 'T00:00:00Z').getUTCDay()
  const lunes = new Date(new Date(hoy + 'T00:00:00Z').getTime() - ((dow + 6) % 7) * 86400e3)
    .toISOString()
    .slice(0, 10)
  const desde = p === 'hoy' ? hoy : p === 'semana' ? lunes : hoy.slice(0, 8) + '01'

  const { data } = await supabase
    .from('ingresos_extra')
    .select('id, fecha, tipo, monto, medio_pago, referencia, motivo, anulado, motivo_anulacion, usuarios(nombre)')
    .gte('fecha', desde)
    .lte('fecha', hoy)
    .order('id', { ascending: false })
    .limit(200)

  const ingresos = ((data ?? []) as any[]).map((i) => ({
    id: i.id as number,
    fecha: i.fecha as string,
    tipo: i.tipo as string,
    monto: Number(i.monto),
    medio: i.medio_pago as string,
    referencia: i.referencia as string,
    motivo: i.motivo as string,
    usuario: (i.usuarios?.nombre ?? '—') as string,
    anulado: !!i.anulado,
    motivoAnulacion: (i.motivo_anulacion ?? null) as string | null,
  }))
  const total = ingresos.filter((i) => !i.anulado).reduce((s, i) => s + i.monto, 0)
  const efectivo = ingresos.filter((i) => !i.anulado && i.medio === 'efectivo').reduce((s, i) => s + i.monto, 0)

  return (
    <div className="space-y-6">
      <h1 className="font-display text-4xl uppercase tracking-wide text-[#F1F5F9] md:text-5xl">
        Ingresos extraordinarios
      </h1>
      <p className="text-sm text-[#9FB3C8]">
        Dinero que entra y no es una venta del sistema. Cada ingreso queda justificado y a nombre de quien lo registró.
      </p>

      <FormIngreso />

      <div className="flex flex-wrap items-center gap-2">
        {TABS.map(([k, t]) => (
          <Link
            key={k}
            href={`/ingresos?p=${k}`}
            className={`rounded-lg border px-4 py-2 text-sm font-semibold ${
              p === k
                ? 'border-[#FFC107] bg-[#FFC107]/10 text-[#FFC107]'
                : 'border-[#17496B] text-[#9FB3C8] hover:text-[#F1F5F9]'
            }`}
          >
            {t}
          </Link>
        ))}
        {esAdmin && (
          <a
            href={`/api/exportar/ingresos?desde=${desde}&hasta=${hoy}`}
            className="ml-auto inline-flex items-center gap-1 text-sm font-semibold text-[#FFC107] hover:underline"
          >
            <Download size={15} /> Ingresos a Excel
          </a>
        )}
      </div>

      <div className="grid grid-cols-2 gap-4">
        <div className="rounded-2xl border border-[#17496B] bg-[#09243B] p-5">
          <p className="text-xs uppercase tracking-wider text-[#9FB3C8]">Total del período</p>
          <p className="mt-1 font-display text-3xl text-[#3DDC97]">{soles(total)}</p>
        </div>
        <div className="rounded-2xl border border-[#17496B] bg-[#09243B] p-5">
          <p className="text-xs uppercase tracking-wider text-[#9FB3C8]">De eso, en efectivo</p>
          <p className="mt-1 font-display text-3xl text-[#FFC107]">{soles(efectivo)}</p>
        </div>
      </div>

      <ListaIngresos ingresos={ingresos} esAdmin={esAdmin} />
    </div>
  )
}