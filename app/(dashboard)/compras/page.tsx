import Link from 'next/link'
import { redirect } from 'next/navigation'
import { createClient } from '@/lib/supabase/server'
import FormCompra, { type Edicion } from '@/components/compras/FormCompra'
import ListaCompras from '@/components/compras/ListaCompras'
import { cargarTipos } from '@/lib/tipos'
import { textoAtributos } from '@/lib/campos-producto'
import { parsearVehiculos } from '@/lib/compatibilidad'

const POR_PAGINA = 10

const ESTADOS: [string, string][] = [
  ['todas', 'Todas'],
  ['credito', 'A crédito'],
  ['porpagar', 'Por pagar'],
  ['vencidas', 'Vencidas'],
  ['pagadas', 'Pagadas'],
]

export default async function ComprasPage({
  searchParams,
}: {
  searchParams: Promise<{ p?: string; editar?: string; q?: string; estado?: string }>
}) {
  const sp = await searchParams
  const pagina = Math.max(1, Math.floor(Number(sp.p)) || 1)
  const desde = (pagina - 1) * POR_PAGINA
  const editarId = Math.floor(Number(sp.editar)) || 0
  // Se quitan caracteres que rompen el filtro de PostgREST
  const q = (sp.q ?? '').replace(/[,()%*\\]/g, ' ').replace(/\s+/g, ' ').trim().slice(0, 60)
  const estado = ESTADOS.some(([k]) => k === sp.estado) ? (sp.estado as string) : 'todas'
  const hayFiltro = q !== '' || estado !== 'todas'

  const supabase = await createClient()
  const { data: { user } } = await supabase.auth.getUser()
  const { data: perfil } = await supabase
    .from('usuarios').select('rol').eq('id', user!.id).single()
  if (perfil?.rol !== 'admin') redirect('/')

  const hoy = new Date(Date.now() - 5 * 3600e3).toISOString().slice(0, 10)

  // Búsqueda: proveedor, factura/guía, N° de compra o producto
  const filtros: string[] = []
  if (q) {
    const [pv, pr] = await Promise.all([
      supabase.from('proveedores').select('id').ilike('razon_social', `%${q}%`).limit(50),
      supabase
        .from('productos')
        .select('id')
        .or(`nombre.ilike.%${q}%,viscosidad_codigo.ilike.%${q}%,codigo.ilike.%${q}%`)
        .limit(100),
    ])
    const provIds = ((pv.data ?? []) as any[]).map((x) => x.id as number)
    const prodIds = ((pr.data ?? []) as any[]).map((x) => x.id as number)
    let compraIds: number[] = []
    if (prodIds.length) {
      const { data: dc } = await supabase
        .from('detalle_compra').select('compra_id').in('producto_id', prodIds).limit(500)
      compraIds = Array.from(new Set(((dc ?? []) as any[]).map((x) => x.compra_id as number)))
    }
    filtros.push(`documento.ilike.%${q}%`)
    if (provIds.length) filtros.push(`proveedor_id.in.(${provIds.join(',')})`)
    if (compraIds.length) filtros.push(`id.in.(${compraIds.join(',')})`)
    if (/^\d+$/.test(q)) filtros.push(`id.eq.${Number(q)}`)
  }

  let consulta = supabase
    .from('compras')
    .select(
      'id, fecha_pedido, condicion, fecha_limite_pago, pagado, total, documento, proveedores(razon_social), pagos_compra(id, fecha, monto, medio_pago, nota)',
      { count: 'exact' },
    )
  if (filtros.length) consulta = consulta.or(filtros.join(','))
  if (estado === 'credito') consulta = consulta.eq('condicion', 'credito')
  if (estado === 'porpagar') consulta = consulta.eq('pagado', false)
  if (estado === 'vencidas') consulta = consulta.eq('pagado', false).lt('fecha_limite_pago', hoy)
  if (estado === 'pagadas') consulta = consulta.eq('pagado', true)

  const [prov, prod, comp, org, marcasRes] = await Promise.all([
    supabase.from('proveedores').select('id, razon_social').order('razon_social'),
    supabase
      .from('productos')
      .select(
        'id, nombre, viscosidad_codigo, codigo, codigo_tienda, ean, presentacion, aplicacion, atributos, precio_compra, precio_venta, marcas(nombre)',
      )
      .order('nombre'),
    consulta
      .order('fecha_pedido', { ascending: false })
      .order('id', { ascending: false })
      .range(desde, desde + POR_PAGINA - 1),
    supabase.from('organizaciones').select('id, nombre').single(),
    supabase.from('marcas').select('nombre').order('nombre'),
  ])

  const tipos = await cargarTipos(supabase)

  // Compra que se está editando (?editar=ID)
  let edicion: Edicion | null = null
  if (editarId) {
    const { data: e } = await supabase
      .from('compras')
      .select(
        'id, proveedor_id, condicion, fecha_limite_pago, medio_pago, documento, detalle_compra(producto_id, cantidad, precio_compra)',
      )
      .eq('id', editarId)
      .maybeSingle()
    if (e) {
      edicion = {
        id: e.id as number,
        proveedor_id: (e.proveedor_id ?? null) as number | null,
        condicion: e.condicion as Edicion['condicion'],
        fecha_limite_pago: (e.fecha_limite_pago ?? null) as string | null,
        medio_pago: (e.medio_pago ?? null) as string | null,
        documento: (e.documento ?? null) as string | null,
        lineas: ((e as any).detalle_compra ?? []).map((d: any) => ({
          producto_id: d.producto_id as number,
          cantidad: Number(d.cantidad),
          precio: Number(d.precio_compra),
        })),
      }
    }
  }

  const params = (n: number) => {
    const u = new URLSearchParams()
    if (q) u.set('q', q)
    if (estado !== 'todas') u.set('estado', estado)
    if (n > 1) u.set('p', String(n))
    const s = u.toString()
    return s ? `/compras?${s}` : '/compras'
  }

  if (comp.error && pagina > 1) redirect(params(1))
  const totalCompras = comp.count ?? 0
  const totalPaginas = Math.max(1, Math.ceil(totalCompras / POR_PAGINA))
  if (pagina > totalPaginas) redirect(params(totalPaginas))

  const productos = (prod.data ?? []).map((p: any) => {
    const etiqueta = Array.from(
      new Set(
        [p.codigo_tienda, p.marcas?.nombre, p.nombre, p.viscosidad_codigo, p.codigo, p.presentacion].filter(Boolean),
      ),
    ).join(' · ')
    const veh = parsearVehiculos(p.atributos?.vehiculos)
    const base = [etiqueta, p.ean, p.aplicacion, textoAtributos(p.atributos, false)]
      .filter(Boolean)
      .join(' ')
      .toLowerCase()
    return {
      id: p.id as number,
      etiqueta,
      base,
      busqueda: [base, ...veh.map((v) => v.texto)].join(' '),
      vehiculos: veh,
      detalle: veh.map((v) => v.original).join(' · '),
      precio_compra: Number(p.precio_compra),
      precio_venta: Number(p.precio_venta),
    }
  })
  const compras = (comp.data ?? []).map((c: any) => ({
    id: c.id as number,
    fecha_pedido: c.fecha_pedido as string,
    condicion: c.condicion as string,
    fecha_limite_pago: c.fecha_limite_pago as string | null,
    pagado: c.pagado as boolean,
    total: Number(c.total),
    documento: c.documento as string | null,
    proveedor: c.proveedores?.razon_social ?? 'Sin proveedor',
    pagos: ((c.pagos_compra ?? []) as any[])
      .map((p) => ({
        id: p.id as number,
        fecha: p.fecha as string,
        monto: Number(p.monto),
        medio: p.medio_pago as string,
        nota: (p.nota ?? null) as string | null,
      }))
      .sort((a, b) => a.id - b.id),
  }))

  const campo =
    'rounded-lg border border-[#17496B] bg-[#061626] px-3 py-2 text-base text-[#F1F5F9] outline-none focus:border-[#FFC107] md:text-sm'

  return (
    <div className="space-y-8">
      <div className="flex flex-wrap items-end justify-between gap-3">
        <h1 className="font-display text-4xl uppercase tracking-wide text-[#F1F5F9] md:text-5xl">
          Compras y pedidos
        </h1>
        <Link href="/proveedores" className="text-sm font-semibold text-[#FFC107] hover:underline">
          Gestionar proveedores →
        </Link>
      </div>
      <FormCompra
        key={edicion ? `e${edicion.id}` : 'nuevo'}
        edicion={edicion}
        proveedores={prov.data ?? []}
        productos={productos}
        marcas={(marcasRes.data ?? []).map((m: any) => m.nombre as string)}
        tipos={tipos}
      />

      <form method="get" action="/compras" className="flex flex-wrap items-center gap-2">
        <input
          name="q"
          type="search"
          defaultValue={q}
          placeholder="Buscar proveedor, factura, N° de compra o producto…"
          className={`${campo} min-w-0 flex-1`}
        />
        <select name="estado" defaultValue={estado} className={campo}>
          {ESTADOS.map(([k, t]) => (
            <option key={k} value={k}>{t}</option>
          ))}
        </select>
        <button className="rounded-lg bg-[#FFC107] px-5 py-2 text-sm font-bold text-[#061626]">
          Buscar
        </button>
        {hayFiltro && (
          <Link href="/compras" className="text-sm font-semibold text-[#9FB3C8] underline">
            Limpiar
          </Link>
        )}
      </form>
      {hayFiltro && (
        <p className="-mt-4 text-sm text-[#9FB3C8]">
          {totalCompras} resultado(s)
          {q ? ` para «${q}»` : ''}
          {estado !== 'todas' ? ` · ${ESTADOS.find(([k]) => k === estado)?.[1]}` : ''}
        </p>
      )}

      {compras.length === 0 && hayFiltro ? (
        <p className="text-sm text-[#9FB3C8]">No se encontraron compras con ese criterio.</p>
      ) : (
        <ListaCompras
          compras={compras}
          orgId={(org.data?.id ?? '') as string}
          orgNombre={(org.data?.nombre ?? 'Lubricentro') as string}
        />
      )}

      {totalPaginas > 1 && (
        <div className="flex items-center justify-between gap-3 text-sm">
          {pagina > 1 ? (
            <Link
              href={params(pagina - 1)}
              className="rounded-lg border border-[#17496B] px-4 py-2 font-semibold text-[#FFC107] hover:bg-[#09243B]"
            >
              ← Más recientes
            </Link>
          ) : (
            <span />
          )}
          <span className="text-[#9FB3C8]">
            Página {pagina} de {totalPaginas} · {totalCompras} compras
          </span>
          {pagina < totalPaginas ? (
            <Link
              href={params(pagina + 1)}
              className="rounded-lg border border-[#17496B] px-4 py-2 font-semibold text-[#FFC107] hover:bg-[#09243B]"
            >
              Anteriores →
            </Link>
          ) : (
            <span />
          )}
        </div>
      )}
    </div>
  )
}