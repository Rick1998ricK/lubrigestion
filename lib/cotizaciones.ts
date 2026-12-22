import type { DatosCotizacion } from '@/components/cotizaciones/CotizacionPDF'

// Descarga la foto y la reduce a JPG pequeño (el PDF solo acepta JPG/PNG y así pesa poco)
async function aImagenPdf(url: string): Promise<string | null> {
  try {
    const res = await fetch(url)
    if (!res.ok) return null
    const bmp = await createImageBitmap(await res.blob())
    const max = 240
    const esc = Math.min(1, max / Math.max(bmp.width, bmp.height))
    const w = Math.max(1, Math.round(bmp.width * esc))
    const h = Math.max(1, Math.round(bmp.height * esc))
    const canvas = document.createElement('canvas')
    canvas.width = w
    canvas.height = h
    const ctx = canvas.getContext('2d')
    if (!ctx) return null
    ctx.fillStyle = '#fff'
    ctx.fillRect(0, 0, w, h)
    ctx.drawImage(bmp, 0, 0, w, h)
    return canvas.toDataURL('image/jpeg', 0.85)
  } catch {
    return null
  }
}

export async function cargarCotizacion(supabase: any, id: number): Promise<DatosCotizacion> {
  const [cRes, oRes] = await Promise.all([
    supabase
      .from('cotizaciones')
      .select(
        'id, fecha, fecha_venc, cliente_nombre, cliente_doc, cliente_direccion, cliente_celular, observaciones, total, detalle_cotizacion(id, producto_id, descripcion, cantidad, precio)',
      )
      .eq('id', id)
      .single(),
    supabase.from('organizaciones').select('nombre').single(),
  ])
  if (cRes.error || !cRes.data) throw new Error(cRes.error?.message ?? 'No se encontró la cotización')
  const c: any = cRes.data
  const lineas: any[] = [...(c.detalle_cotizacion ?? [])].sort((a, b) => a.id - b.id)

  // Fotos de los productos
  const ids = Array.from(new Set(lineas.map((d) => d.producto_id).filter(Boolean))) as number[]
  const fotos = new Map<number, string | null>()
  if (ids.length) {
    const { data: ps } = await supabase.from('productos').select('id, imagen_url').in('id', ids)
    await Promise.all(
      ((ps ?? []) as any[])
        .filter((p) => p.imagen_url)
        .map(async (p) => {
          let url: string = p.imagen_url
          if (!/^https?:\/\//i.test(url)) {
            url = supabase.storage.from('productos').getPublicUrl(url).data.publicUrl
          }
          fotos.set(p.id, await aImagenPdf(url))
        }),
    )
  }

  return {
    numero: c.id,
    fecha: c.fecha,
    fechaVenc: c.fecha_venc,
    org: (oRes.data?.nombre ?? 'Lubricentro') as string,
    logo: `${window.location.origin}/logo.png`,
    cliente: {
      nombre: c.cliente_nombre ?? '',
      doc: c.cliente_doc ?? '',
      direccion: c.cliente_direccion ?? '',
      celular: c.cliente_celular ?? '',
    },
    items: lineas.map((d) => ({
      descripcion: d.descripcion as string,
      precio: Number(d.precio),
      cantidad: Number(d.cantidad),
      imagen: (d.producto_id ? fotos.get(d.producto_id) : null) ?? undefined,
    })),
    total: Number(c.total),
    observaciones: c.observaciones ?? '',
  }
}