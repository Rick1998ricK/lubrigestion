import Link from 'next/link'
import { redirect } from 'next/navigation'
import { createClient } from '@/lib/supabase/server'
import FormCompra, { type Edicion } from '@/components/compras/FormCompra'
import ListaCompras from '@/components/compras/ListaCompras'
import { cargarTipos } from '@/lib/tipos'
import { textoAtributos } from '@/lib/campos-producto'
import { parsearVehiculos } from '@/lib/compatibilidad'

const POR_PAGINA = 10

export default async function ComprasPage({
  searchParams,
}: {
  searchParams: Promise<{ p?: string; editar?: string }>
}) {
  const sp = await searchParams
  const pagina = Math.max(1, Math.floor(Number(sp.p)) || 1)
  const desde = (pagina - 1) * POR_PAGINA
  const editarId = Math.floor(Number(sp.editar)) || 0

  const supabase = await createClient()
  const { data: { user } } = await supabase.auth.getUser()
  const { data: perfil } = await supabase
    .from('usuarios').select('rol').eq('id', user!.id).single()
  if (perfil?.rol !== 'admin') redirect('/')

  const [prov, prod, comp, org, marcasRes] = await Promise.all([
    supabase.from('proveedores').select('id, razon_social').order('razon_social'),
    supabase
      .from('productos')
      .select(
        'id, nombre, viscosidad_codigo, codigo, codigo_tienda, ean, presentacion, aplicacion, atributos, precio_compra, precio_venta, marcas(nombre)',
      )
      .order('nombre'),
    supabase
      .from('compras')
      .select(
        'id, fecha_pedido, condicion, fecha_limite_pago, pagado, total, documento, proveedores(razon_social)',
        { count: 'exact' },
      )
      .order('fecha_pedido', { ascending: false })
      .order('id', { ascending: false })
      .range(desde, desde + POR_PAGINA - 1),
    supabase.from('organizaciones').select('id, nombre').single(),
    supabase.from('marcas').select('nombre').order('nombre'),
  ])

  const tipos = await cargarTipos(supabase)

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

  if (comp.error && pagina > 1) redirect('/compras')
  const totalCompras = comp.count ?? 0
  const totalPaginas = Math.max(1, Math.ceil(totalCompras / POR_PAGINA))
  if (pagina > totalPaginas) redirect(`/compras?p=${totalPaginas}`)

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
  }))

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
      <ListaCompras
        compras={compras}
        orgId={(org.data?.id ?? '') as string}
        orgNombre={(org.data?.nombre ?? 'Lubricentro') as string}
      />
      {totalPaginas > 1 && (
        <div className="flex items-center justify-between gap-3 text-sm">
          {pagina > 1 ? (
            <Link
              href={`/compras?p=${pagina - 1}`}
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
              href={`/compras?p=${pagina + 1}`}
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