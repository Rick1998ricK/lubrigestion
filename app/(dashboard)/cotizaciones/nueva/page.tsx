import { redirect } from 'next/navigation'
import { createClient } from '@/lib/supabase/server'
import FormCotizacion, { type EdicionCot, type ProdCot } from '@/components/cotizaciones/FormCotizacion'
import { textoAtributos } from '@/lib/campos-producto'
import { parsearVehiculos } from '@/lib/compatibilidad'

export default async function NuevaCotizacionPage({
  searchParams,
}: {
  searchParams: Promise<{ editar?: string }>
}) {
  const sp = await searchParams
  const editarId = Math.floor(Number(sp.editar)) || 0
  const supabase = await createClient()

  const { data } = await supabase
    .from('productos')
    .select(
      'id, nombre, viscosidad_codigo, codigo, codigo_tienda, ean, presentacion, aplicacion, atributos, precio_venta, marcas(nombre)',
    )
    .order('nombre')

  const productos: ProdCot[] = ((data ?? []) as any[]).map((p) => {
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
      precio_venta: Number(p.precio_venta),
      titulo: Array.from(
        new Set([p.marcas?.nombre, p.nombre, p.viscosidad_codigo, p.codigo, p.presentacion].filter(Boolean)),
      ).join(' '),
    }
  })

  let edicion: EdicionCot | null = null
  if (editarId) {
    const { data: c } = await supabase
      .from('cotizaciones')
      .select(
        'id, cliente_id, cliente_nombre, cliente_doc, cliente_direccion, cliente_celular, fecha_venc, observaciones, estado, detalle_cotizacion(id, producto_id, descripcion, cantidad, precio)',
      )
      .eq('id', editarId)
      .maybeSingle()
    if (!c || c.estado !== 'pendiente') redirect('/cotizaciones')
    edicion = {
      id: c.id as number,
      cliente_id: (c.cliente_id ?? null) as number | null,
      nombre: c.cliente_nombre ?? '',
      doc: c.cliente_doc ?? '',
      direccion: c.cliente_direccion ?? '',
      celular: c.cliente_celular ?? '',
      fecha_venc: c.fecha_venc as string,
      observaciones: c.observaciones ?? '',
      lineas: [...((c as any).detalle_cotizacion ?? [])]
        .sort((a: any, b: any) => a.id - b.id)
        .map((d: any) => ({
          producto_id: (d.producto_id ?? null) as number | null,
          descripcion: d.descripcion as string,
          cantidad: Number(d.cantidad),
          precio: Number(d.precio),
        })),
    }
  }

  return (
    <div className="space-y-6">
      <h1 className="font-display text-4xl uppercase tracking-wide text-[#F1F5F9] md:text-5xl">
        {edicion ? `Editar cotización #${String(edicion.id).padStart(5, '0')}` : 'Nueva cotización'}
      </h1>
      <FormCotizacion key={edicion ? `e${edicion.id}` : 'nueva'} productos={productos} edicion={edicion} />
    </div>
  )
}