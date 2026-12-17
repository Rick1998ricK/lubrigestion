import { createClient } from '@/lib/supabase/server'
import HistorialVentas from '@/components/ventas/HistorialVentas'
import { textoAtributos } from '@/lib/campos-producto'
import { parsearVehiculos } from '@/lib/compatibilidad'

export default async function HistorialPage() {
  const supabase = await createClient()
  const { data: { user } } = await supabase.auth.getUser()
  const { data: perfil } = await supabase
    .from('usuarios').select('rol').eq('id', user!.id).single()
  const esAdmin = perfil?.rol === 'admin'

  const [ventasRes, prodRes, orgRes] = await Promise.all([
    supabase
      .from('ventas')
      .select(
        'id, fecha_venta, total, anulada, motivo_anulacion, clientes(nombres_apellidos), mantenimientos(vehiculos(placa, vehiculo_modelo)), detalle_venta(id, producto_id, cantidad, precio_venta, es_bonificacion, tipo_item, productos(nombre, viscosidad_codigo, marcas(nombre)), servicios(nombre))',
      )
      .order('fecha_venta', { ascending: false })
      .limit(100),
    esAdmin
      ? supabase
          .from('productos')
          .select(
            'id, nombre, viscosidad_codigo, codigo, codigo_tienda, ean, presentacion, aplicacion, atributos, precio_venta, marcas(nombre)',
          )
          .order('nombre')
      : Promise.resolve({ data: [] as any[] }),
    supabase.from('organizaciones').select('id').single(),
  ])

  const ventas = (ventasRes.data ?? []).map((v: any) => ({
    id: v.id as number,
    fecha: v.fecha_venta as string,
    total: Number(v.total),
    anulada: !!v.anulada,
    motivo: (v.motivo_anulacion ?? null) as string | null,
    cliente: (v.clientes?.nombres_apellidos ?? 'Cliente') as string,
    vehiculo: [v.mantenimientos?.vehiculos?.placa, v.mantenimientos?.vehiculos?.vehiculo_modelo]
      .filter(Boolean)
      .join(' · '),
    items: [...(v.detalle_venta ?? [])]
      .sort((a: any, b: any) => a.id - b.id)
      .map((d: any) => ({
        id: d.id as number,
        tipo: d.tipo_item as string,
        productoId: (d.producto_id ?? null) as number | null,
        nombre:
          d.tipo_item === 'servicio'
            ? (d.servicios?.nombre ?? 'Servicio')
            : [d.productos?.marcas?.nombre, d.productos?.nombre, d.productos?.viscosidad_codigo]
                .filter(Boolean)
                .join(' · '),
        cantidad: Number(d.cantidad),
        precio: Number(d.precio_venta),
        subtotal: d.es_bonificacion ? 0 : Number(d.precio_venta) * Number(d.cantidad),
        bonificacion: !!d.es_bonificacion,
      })),
  }))

  const productos = ((prodRes.data ?? []) as any[]).map((p) => {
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
      busqueda: [base, ...veh.map((x) => x.texto)].join(' '),
      vehiculos: veh,
      detalle: veh.map((x) => x.original).join(' · '),
      precio_venta: Number(p.precio_venta),
    }
  })

  return (
    <div className="space-y-6">
      <h1 className="font-display text-4xl uppercase tracking-wide text-[#F1F5F9] md:text-5xl">
        Historial de ventas
      </h1>
      <HistorialVentas
        ventas={ventas}
        esAdmin={esAdmin}
        productos={productos}
        orgId={(orgRes.data?.id ?? '') as string}
      />
    </div>
  )
}