import type { ResumenVenta } from '@/components/ventas/tipos'
import { fechaHoraLima } from '@/lib/fechas'
import { MEDICIONES, ETIQUETA_ESTADO, type MedicionResumen } from '@/lib/mediciones'

const ESTADO = ETIQUETA_ESTADO

async function cargarMediciones(supabase: any, ventaId: number): Promise<MedicionResumen[]> {
  const { data } = await supabase
    .from('venta_mediciones')
    .select('componente, valor, estado')
    .eq('venta_id', ventaId)
  return ((data ?? []) as any[])
    .flatMap((m) => {
      const def = MEDICIONES.find((d) => d.campo === m.componente)
      if (!def) return []
      return [
        {
          orden: MEDICIONES.indexOf(def),
          med: {
            label: def.label,
            valor: m.valor == null ? null : Number(m.valor),
            unidad: def.unidad,
            min: def.min,
            max: def.max,
            zonas: def.zonas,
            estado: m.estado,
          } as MedicionResumen,
        },
      ]
    })
    .sort((a, b) => a.orden - b.orden)
    .map((x) => x.med)
}

const FILTROS: [string, string][] = [
  ['filtro_aceite', 'Filtro de aceite'],
  ['filtro_aire', 'Filtro de aire'],
  ['filtro_cabina', 'Filtro de cabina'],
  ['filtro_combustible', 'Filtro de combustible'],
]
const ESTADOS: [string, string][] = [
  ['estado_bateria', 'Batería'],
  ['estado_alternador', 'Alternador'],
  ['estado_frenos', 'Frenos'],
  ['estado_refrigerante', 'Refrigerante'],
]

function detalleDe(p: any): string {
  if (!p) return ''
  const nombre = [p.marcas?.nombre, p.nombre, p.viscosidad_codigo]
    .filter(Boolean)
    .join(' ')
    .toLowerCase()
  const partes = [p.presentacion, p.codigo]
    .map((x: any) => String(x ?? '').trim())
    .filter((x: string) => x && !nombre.includes(x.toLowerCase()))
  return Array.from(new Set(partes)).join(' · ')
}

async function aDataUrl(url: string): Promise<string | null> {
  try {
    const res = await fetch(url)
    if (!res.ok) return null
    const blob = await res.blob()
    return await new Promise<string | null>((ok) => {
      const lector = new FileReader()
      lector.onload = () => ok(lector.result as string)
      lector.onerror = () => ok(null)
      lector.readAsDataURL(blob)
    })
  } catch {
    return null
  }
}

async function cargarFotos(supabase: any, ventaId: number): Promise<string[]> {
  const { data: filas } = await supabase
    .from('venta_fotos')
    .select('ruta, orden')
    .eq('venta_id', ventaId)
    .order('orden')
  if (!filas?.length) return []
  const { data: firmadas } = await supabase.storage
    .from('fotos-servicio')
    .createSignedUrls(filas.map((f: any) => f.ruta), 600)
  const urls = (firmadas ?? []).map((f: any) => f.signedUrl).filter(Boolean) as string[]
  const fotos = await Promise.all(urls.map(aDataUrl))
  return fotos.filter((x): x is string => !!x)
}

export async function cargarResumenVenta(supabase: any, ventaId: number): Promise<ResumenVenta> {
  const [vRes, orgRes] = await Promise.all([
    supabase
      .from('ventas')
      .select(
        'id, fecha_venta, total, clientes(nombres_apellidos, celular, correo), mantenimientos(fecha_mantenimiento, marca_aceite, viscosidad, filtro_aceite, filtro_aire, filtro_cabina, filtro_combustible, estado_bateria, estado_alternador, estado_frenos, estado_refrigerante, comentarios, vehiculos(vehiculo_modelo, placa, kilometraje_actual, proximo_cambio_km)), detalle_venta(id, tipo_item, cantidad, precio_venta, es_bonificacion, productos(nombre, viscosidad_codigo, codigo, presentacion, marcas(nombre)), servicios(nombre))',
      )
      .eq('id', ventaId)
      .single(),
    supabase.from('organizaciones').select('nombre').single(),
  ])
  if (vRes.error || !vRes.data) throw new Error(vRes.error?.message ?? 'No se encontró la venta')
  const v: any = vRes.data
  const m: any = v.mantenimientos
  const veh: any = m?.vehiculos

  const lineas = [...(v.detalle_venta ?? [])]
    .sort((a: any, b: any) => a.id - b.id)
    .map((d: any) => {
      const esServicio = d.tipo_item === 'servicio'
      return {
        nombre: esServicio
          ? (d.servicios?.nombre ?? 'Servicio')
          : [d.productos?.marcas?.nombre, d.productos?.nombre, d.productos?.viscosidad_codigo]
              .filter(Boolean)
              .join(' · '),
        detalle: esServicio ? undefined : detalleDe(d.productos) || undefined,
        tipo: (esServicio ? 'servicio' : 'producto') as 'producto' | 'servicio',
        cantidad: Number(d.cantidad),
        precio: Number(d.precio_venta),
        bonificacion: !!d.es_bonificacion,
      }
    })

  const [fotos, mediciones] = await Promise.all([
    cargarFotos(supabase, ventaId),
    cargarMediciones(supabase, ventaId),
  ])

  return {
    ventaId: v.id,
    org: (orgRes.data?.nombre ?? 'Lubricentro') as string,
    logo: `${window.location.origin}/logo.png`,
    fecha: fechaHoraLima(v.fecha_venta),
    total: Number(v.total),
    cliente: {
      nombre: v.clientes?.nombres_apellidos ?? 'Cliente',
      celular: v.clientes?.celular ?? '',
      correo: v.clientes?.correo ?? '',
    },
    vehiculo: {
      modelo: veh?.vehiculo_modelo ?? '',
      placa: veh?.placa ?? '',
      kmActual: veh?.kilometraje_actual ?? null,
      kmProximo: veh?.proximo_cambio_km ?? null,
    },
    ficha: {
      marcaAceite: m?.marca_aceite ?? '',
      viscosidad: m?.viscosidad ?? '',
      filtros: FILTROS.map(([c, label]) => ({ label, valor: m?.[c] ?? '' })),
      estados: [],
      comentarios: m?.comentarios ?? '',
      mediciones,
    },
    lineas,
    fotos,
  }
}