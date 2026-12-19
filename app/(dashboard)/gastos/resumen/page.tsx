import Link from 'next/link'
import { redirect } from 'next/navigation'
import { Download } from 'lucide-react'
import { createClient } from '@/lib/supabase/server'

const TIPOS: Record<string, string> = {
  alquiler: 'Alquiler', agua: 'Agua', luz: 'Luz', flete: 'Flete', otro: 'Otro',
}
const TABS: [string, string][] = [
  ['semana', 'Esta semana'],
  ['semana_ant', 'Semana pasada'],
  ['mes', 'Este mes'],
  ['mes_ant', 'Mes pasado'],
]

const card = 'rounded-2xl border border-[#17496B] bg-[#09243B] p-5'
const h2 = 'font-display text-2xl uppercase tracking-wide text-[#F1F5F9]'

const re = /^\d{4}-\d{2}-\d{2}$/
const iso = (d: Date) => d.toISOString().slice(0, 10)
const sumarDias = (f: string, n: number) => {
  const d = new Date(f + 'T00:00:00Z')
  d.setUTCDate(d.getUTCDate() + n)
  return iso(d)
}
const corta = (f: string) => {
  const [y, m, d] = f.split('-')
  return `${d}/${m}/${y}`
}
const soles = (n: number) =>
  'S/ ' + n.toLocaleString('es-PE', { minimumFractionDigits: 2, maximumFractionDigits: 2 })

function periodo(p: string, d: string, h: string, hoy: string) {
  const dow = new Date(hoy + 'T00:00:00Z').getUTCDay()
  const lunes = sumarDias(hoy, -((dow + 6) % 7))
  const y = Number(hoy.slice(0, 4))
  const m = Number(hoy.slice(5, 7))
  if (p === 'semana_ant') {
    const a = sumarDias(lunes, -7)
    return { p, titulo: 'Semana pasada', desde: a, hasta: sumarDias(a, 6) }
  }
  if (p === 'mes')
    return {
      p, titulo: 'Este mes',
      desde: iso(new Date(Date.UTC(y, m - 1, 1))),
      hasta: iso(new Date(Date.UTC(y, m, 0))),
    }
  if (p === 'mes_ant')
    return {
      p, titulo: 'Mes pasado',
      desde: iso(new Date(Date.UTC(y, m - 2, 1))),
      hasta: iso(new Date(Date.UTC(y, m - 1, 0))),
    }
  if (p === 'rango' && re.test(d) && re.test(h) && d <= h)
    return { p, titulo: 'Rango elegido', desde: d, hasta: h }
  return { p: 'semana', titulo: 'Esta semana', desde: lunes, hasta: sumarDias(lunes, 6) }
}

// PostgREST devuelve máximo 1000 filas por consulta: se pagina
async function traer(build: (a: number, b: number) => PromiseLike<{ data: any[] | null; error: any }>) {
  const out: any[] = []
  for (let i = 0; ; i += 1000) {
    const { data, error } = await build(i, i + 999)
    if (error) throw new Error(error.message)
    out.push(...(data ?? []))
    if (!data || data.length < 1000) break
  }
  return out
}

export default async function ResumenGastosPage({
  searchParams,
}: {
  searchParams: Promise<{ p?: string; desde?: string; hasta?: string }>
}) {
  const q = await searchParams
  const supabase = await createClient()
  const { data: { user } } = await supabase.auth.getUser()
  const { data: perfil } = await supabase.from('usuarios').select('rol').eq('id', user!.id).single()
  if (perfil?.rol !== 'admin') redirect('/')

  const hoy = iso(new Date(Date.now() - 5 * 3600e3))
  const per = periodo(q.p ?? 'semana', q.desde ?? '', q.hasta ?? '', hoy)

  let error: string | null = null
  let gastos: any[] = []
  let compras: any[] = []
  let productos: any[] = []
  try {
    ;[gastos, compras, productos] = await Promise.all([
      traer((a, b) =>
        supabase.from('gastos')
          .select('id, fecha, tipo, proveedor_beneficiario, descripcion, monto')
          .eq('anulado', false).gte('fecha', per.desde).lte('fecha', per.hasta)
          .order('fecha', { ascending: false }).order('id', { ascending: false }).range(a, b)),
      traer((a, b) =>
        supabase.from('compras')
          .select('id, total, pagado, proveedores(razon_social), pagos_compra(monto)')
          .gte('fecha_pedido', per.desde).lte('fecha_pedido', per.hasta)
          .order('id').range(a, b)),
      traer((a, b) =>
        supabase.from('productos')
          .select('stock, precio_compra, precio_venta')
          .gt('stock', 0).order('id').range(a, b)),
    ])
  } catch (e) {
    error = e instanceof Error ? e.message : 'No se pudo cargar'
  }

  const totalGastos = gastos.reduce((s, g) => s + Number(g.monto), 0)
  const totalCompras = compras.reduce((s, c) => s + Number(c.total), 0)
  const faltaDe = (c: any) =>
    c.pagado
      ? 0
      : Math.max(
          0,
          Number(c.total) - ((c.pagos_compra ?? []) as any[]).reduce((s, p) => s + Number(p.monto), 0),
        )
  const porPagar = compras.reduce((s, c) => s + faltaDe(c), 0)

  const porTipo = new Map<string, { n: number; monto: number }>()
  for (const g of gastos) {
    const k = g.tipo ?? 'otro'
    const x = porTipo.get(k) ?? { n: 0, monto: 0 }
    x.n += 1
    x.monto += Number(g.monto)
    porTipo.set(k, x)
  }
  const tipos = [...porTipo.entries()].sort((a, b) => b[1].monto - a[1].monto)

  const porProv = new Map<string, { n: number; total: number; porPagar: number }>()
  for (const c of compras) {
    const k = c.proveedores?.razon_social ?? 'Sin proveedor'
    const x = porProv.get(k) ?? { n: 0, total: 0, porPagar: 0 }
    x.n += 1
    x.total += Number(c.total)
    x.porPagar += faltaDe(c)
    porProv.set(k, x)
  }
  const proveedores = [...porProv.entries()].sort((a, b) => b[1].total - a[1].total)

  const stockCosto = productos.reduce((s, p) => s + p.stock * Number(p.precio_compra), 0)
  const stockVenta = productos.reduce((s, p) => s + p.stock * Number(p.precio_venta), 0)
  const unidades = productos.reduce((s, p) => s + p.stock, 0)

  const rango = `desde=${per.desde}&hasta=${per.hasta}`

  return (
    <div className="space-y-8">
      <div>
        <h1 className="font-display text-4xl uppercase tracking-wide text-[#F1F5F9] md:text-5xl">
          Gastos y mercadería
        </h1>
        <p className="mt-1 text-sm text-[#9FB3C8]">
          {per.titulo}: del {corta(per.desde)} al {corta(per.hasta)}
        </p>
      </div>

      <div className="flex flex-wrap items-end gap-2">
        {TABS.map(([k, t]) => (
          <Link
            key={k}
            href={`/gastos/resumen?p=${k}`}
            className={`rounded-lg border px-4 py-2 text-sm font-semibold ${
              per.p === k
                ? 'border-[#FFC107] bg-[#FFC107]/10 text-[#FFC107]'
                : 'border-[#17496B] text-[#9FB3C8] hover:text-[#F1F5F9]'
            }`}
          >
            {t}
          </Link>
        ))}
        <form method="get" action="/gastos/resumen" className="flex flex-wrap items-end gap-2">
          <input type="hidden" name="p" value="rango" />
          <input type="date" name="desde" defaultValue={per.desde}
            className="rounded-lg border border-[#17496B] bg-[#061626] px-3 py-2 text-sm text-[#F1F5F9]" />
          <input type="date" name="hasta" defaultValue={per.hasta}
            className="rounded-lg border border-[#17496B] bg-[#061626] px-3 py-2 text-sm text-[#F1F5F9]" />
          <button className="rounded-lg border border-[#17496B] px-4 py-2 text-sm font-semibold text-[#F1F5F9] hover:border-[#FFC107]">
            Ver rango
          </button>
        </form>
      </div>

      {error && <p className="text-sm text-[#FF6B5E]">No se pudo cargar: {error}</p>}

      <div className="grid grid-cols-2 gap-4 lg:grid-cols-4">
        <div className={card}>
          <p className="text-xs uppercase tracking-wider text-[#9FB3C8]">Gastos del período</p>
          <p className="mt-1 font-display text-3xl text-[#FFC107]">{soles(totalGastos)}</p>
          <p className="text-xs text-[#9FB3C8]">{gastos.length} gasto(s)</p>
        </div>
        <div className={card}>
          <p className="text-xs uppercase tracking-wider text-[#9FB3C8]">Compras de mercadería</p>
          <p className="mt-1 font-display text-3xl text-[#FFC107]">{soles(totalCompras)}</p>
          <p className="text-xs text-[#9FB3C8]">
            {compras.length} compra(s){porPagar > 0 ? ` · por pagar ${soles(porPagar)}` : ''}
          </p>
        </div>
        <div className={card}>
          <p className="text-xs uppercase tracking-wider text-[#9FB3C8]">Total que salió</p>
          <p className="mt-1 font-display text-3xl text-[#F1F5F9]">{soles(totalGastos + totalCompras)}</p>
          <p className="text-xs text-[#9FB3C8]">gastos + compras</p>
        </div>
        <div className={card}>
          <p className="text-xs uppercase tracking-wider text-[#9FB3C8]">Mercadería en stock hoy</p>
          <p className="mt-1 font-display text-3xl text-[#3DDC97]">{soles(stockCosto)}</p>
          <p className="text-xs text-[#9FB3C8]">
            al costo · a precio de venta {soles(stockVenta)} · {unidades.toLocaleString('es-PE')} unidades
          </p>
        </div>
      </div>

      <div className="flex flex-wrap gap-3 text-sm">
        <a href={`/api/exportar/gastos?${rango}`}
          className="inline-flex items-center gap-1 font-semibold text-[#FFC107] hover:underline">
          <Download size={15} /> Gastos a Excel
        </a>
        <a href={`/api/exportar/compras?${rango}`}
          className="inline-flex items-center gap-1 font-semibold text-[#FFC107] hover:underline">
          <Download size={15} /> Compras a Excel
        </a>
      </div>

      <div className="grid gap-6 lg:grid-cols-2">
        <section className={card}>
          <h2 className={`${h2} mb-3`}>Gastos por tipo</h2>
          {tipos.length === 0 ? (
            <p className="text-sm text-[#9FB3C8]">No hay gastos en este período.</p>
          ) : (
            <ul className="divide-y divide-[#17496B]">
              {tipos.map(([k, x]) => (
                <li key={k} className="flex items-center justify-between gap-3 py-2 text-sm">
                  <span className="text-[#F1F5F9]">
                    {TIPOS[k] ?? k} <span className="text-[#9FB3C8]">· {x.n}</span>
                  </span>
                  <span className="font-semibold text-[#F1F5F9]">
                    {soles(x.monto)}{' '}
                    <span className="text-xs font-normal text-[#9FB3C8]">
                      ({totalGastos > 0 ? Math.round((x.monto / totalGastos) * 100) : 0}%)
                    </span>
                  </span>
                </li>
              ))}
            </ul>
          )}
        </section>

        <section className={card}>
          <h2 className={`${h2} mb-3`}>Compras por proveedor</h2>
          {proveedores.length === 0 ? (
            <p className="text-sm text-[#9FB3C8]">No hay compras en este período.</p>
          ) : (
            <ul className="divide-y divide-[#17496B]">
              {proveedores.map(([k, x]) => (
                <li key={k} className="flex items-center justify-between gap-3 py-2 text-sm">
                  <span className="min-w-0">
                    <span className="block truncate text-[#F1F5F9]">{k}</span>
                    <span className="text-xs text-[#9FB3C8]">
                      {x.n} compra(s){x.porPagar > 0 ? ` · por pagar ${soles(x.porPagar)}` : ''}
                    </span>
                  </span>
                  <span className="shrink-0 font-semibold text-[#F1F5F9]">{soles(x.total)}</span>
                </li>
              ))}
            </ul>
          )}
        </section>
      </div>

      <section className={card}>
        <h2 className={`${h2} mb-3`}>Detalle de gastos</h2>
        {gastos.length === 0 ? (
          <p className="text-sm text-[#9FB3C8]">No hay gastos en este período.</p>
        ) : (
          <ul className="divide-y divide-[#17496B]">
            {gastos.map((g) => (
              <li key={g.id} className="flex items-center justify-between gap-3 py-2 text-sm">
                <span className="min-w-0">
                  <span className="block truncate text-[#F1F5F9]">
                    {g.proveedor_beneficiario || g.descripcion || TIPOS[g.tipo] || g.tipo}
                  </span>
                  <span className="text-xs text-[#9FB3C8]">
                    {corta(g.fecha)} · {TIPOS[g.tipo] ?? g.tipo}
                    {g.descripcion && g.proveedor_beneficiario ? ` · ${g.descripcion}` : ''}
                  </span>
                </span>
                <span className="shrink-0 font-semibold text-[#F1F5F9]">{soles(Number(g.monto))}</span>
              </li>
            ))}
          </ul>
        )}
      </section>
    </div>
  )
}