'use client'

import { useState } from 'react'
import Link from 'next/link'
import { useRouter } from 'next/navigation'
import { Download, Eye, MessageCircle, Pencil } from 'lucide-react'
import { createClient } from '@/lib/supabase/client'
import { cargarCotizacion } from '@/lib/cotizaciones'
import type { DatosCotizacion } from './CotizacionPDF'

type Cot = {
  id: number
  fecha: string
  fecha_venc: string
  cliente: string
  celular: string
  total: number
  estado: string
  venta_id: number | null
}

const soles = (n: number) => 'S/ ' + n.toFixed(2)
const corta = (iso: string) => {
  const [y, m, d] = iso.split('-')
  return `${d}/${m}/${y}`
}

async function generarPdf(datos: DatosCotizacion): Promise<Blob> {
  const [{ pdf }, { default: CotizacionPDF }] = await Promise.all([
    import('@react-pdf/renderer'),
    import('./CotizacionPDF'),
  ])
  return pdf(<CotizacionPDF datos={datos} /> as any).toBlob()
}

function Estado({ c, hoy }: { c: Cot; hoy: string }) {
  if (c.venta_id)
    return <span className="rounded-full bg-[#3DDC97]/15 px-2 py-0.5 text-xs font-semibold text-[#3DDC97]">Vendida</span>
  if (c.estado === 'aceptada')
    return <span className="rounded-full bg-[#3DDC97]/15 px-2 py-0.5 text-xs font-semibold text-[#3DDC97]">Aceptada</span>
  if (c.estado === 'rechazada')
    return <span className="rounded-full bg-[#FF6B5E]/15 px-2 py-0.5 text-xs font-semibold text-[#FF6B5E]">Rechazada</span>
  if (c.fecha_venc < hoy)
    return <span className="rounded-full bg-[#FF6B5E]/15 px-2 py-0.5 text-xs font-semibold text-[#FF6B5E]">Vencida</span>
  return <span className="rounded-full bg-[#FFC107]/15 px-2 py-0.5 text-xs font-semibold text-[#FFC107]">Pendiente</span>
}

export default function ListaCotizaciones({
  cotizaciones,
  hoy,
  orgId,
  orgNombre,
}: {
  cotizaciones: Cot[]
  hoy: string
  orgId: string
  orgNombre: string
}) {
  const router = useRouter()
  const [trabajando, setTrabajando] = useState<number | null>(null)
  const [error, setError] = useState('')

  async function ver(id: number) {
    const w = window.open('', '_blank') // se abre antes para que no lo bloquee el navegador
    setTrabajando(id)
    setError('')
    try {
      const datos = await cargarCotizacion(createClient(), id)
      const url = URL.createObjectURL(await generarPdf(datos))
      if (w) w.location.href = url
      else setError('El navegador bloqueó la ventana. Usa Descargar.')
    } catch (e: any) {
      w?.close()
      setError(e.message)
    } finally {
      setTrabajando(null)
    }
  }

  async function descargar(id: number) {
    setTrabajando(id)
    setError('')
    try {
      const datos = await cargarCotizacion(createClient(), id)
      const url = URL.createObjectURL(await generarPdf(datos))
      const a = document.createElement('a')
      a.href = url
      a.download = `cotizacion-${String(id).padStart(5, '0')}.pdf`
      a.click()
      URL.revokeObjectURL(url)
    } catch (e: any) {
      setError(e.message)
    } finally {
      setTrabajando(null)
    }
  }

  async function enviar(id: number) {
    setError('')
    const w = window.open('', '_blank')
    setTrabajando(id)
    try {
      const supabase = createClient()
      const datos = await cargarCotizacion(supabase, id)
      const tel = datos.cliente.celular.replace(/\D/g, '')
      if (!tel) throw new Error('Esta cotización no tiene celular de contacto. Edítala y agrégalo.')

      const blob = await generarPdf(datos)
      const ruta = `${orgId}/cotizaciones/cotizacion-${id}-${Date.now()}.pdf`
      const { error: e1 } = await supabase.storage
        .from('constancias')
        .upload(ruta, blob, { contentType: 'application/pdf' })
      if (e1) throw e1
      const { data: firmada, error: e2 } = await supabase.storage
        .from('constancias')
        .createSignedUrl(ruta, 60 * 60 * 24 * 30)
      if (e2 || !firmada) throw e2 ?? new Error('No se pudo crear el enlace')

      const msg =
        `Hola ${datos.cliente.nombre}, te enviamos la cotización N° ${String(id).padStart(5, '0')} de ${orgNombre} ` +
        `por ${soles(datos.total)}, válida hasta el ${corta(datos.fechaVenc)}. Puedes verla aquí: ${firmada.signedUrl}`
      const num = tel.length === 9 ? '51' + tel : tel
      const link = `https://wa.me/${num}?text=${encodeURIComponent(msg)}`
      if (w) w.location.href = link
      else window.location.href = link
    } catch (e: any) {
      w?.close()
      setError(e.message)
    } finally {
      setTrabajando(null)
    }
  }

  async function cambiarEstado(id: number, estado: string) {
    setTrabajando(id)
    setError('')
    const { error } = await createClient().rpc('estado_cotizacion', { p_id: id, p_estado: estado })
    setTrabajando(null)
    if (error) return setError(error.message)
    router.refresh()
  }

  const btn =
    'inline-flex items-center gap-1 rounded-lg border px-3 py-1.5 text-sm font-semibold disabled:opacity-50'

  return (
    <section className="space-y-3">
      {error && <p className="text-sm text-[#FF6B5E]">{error}</p>}
      {cotizaciones.length === 0 && <p className="text-sm text-[#9FB3C8]">No hay cotizaciones para mostrar.</p>}
      {cotizaciones.map((c) => {
        const pendiente = c.estado === 'pendiente' && !c.venta_id
        return (
          <div key={c.id} className="space-y-3 rounded-xl border border-[#17496B] bg-[#09243B] p-4">
            <div className="flex flex-wrap items-center justify-between gap-3">
              <div className="min-w-0">
                <p className="truncate font-semibold text-[#F1F5F9]">{c.cliente}</p>
                <p className="text-xs text-[#9FB3C8]">
                  N° {String(c.id).padStart(5, '0')} · {corta(c.fecha)} · válida hasta {corta(c.fecha_venc)}
                  {c.celular ? ` · ${c.celular}` : ''}
                </p>
              </div>
              <div className="flex items-center gap-3">
                <Estado c={c} hoy={hoy} />
                <span className="font-display text-2xl text-[#FFC107]">{soles(c.total)}</span>
              </div>
            </div>
            <div className="flex flex-wrap gap-2">
              <button
                onClick={() => ver(c.id)}
                disabled={trabajando === c.id}
                className={`${btn} border-[#17496B] text-[#F1F5F9] hover:border-[#FFC107]`}
              >
                <Eye size={15} /> Ver PDF
              </button>
              <button
                onClick={() => descargar(c.id)}
                disabled={trabajando === c.id}
                className={`${btn} border-[#17496B] text-[#F1F5F9] hover:border-[#FFC107]`}
              >
                <Download size={15} /> Descargar
              </button>
              <button
                onClick={() => enviar(c.id)}
                disabled={trabajando === c.id}
                className={`${btn} border-[#3DDC97] text-[#3DDC97] hover:bg-[#3DDC97] hover:text-[#061626]`}
              >
                <MessageCircle size={15} /> Enviar por WhatsApp
              </button>
              {pendiente && (
                <>
                  <Link
                    href={`/cotizaciones/nueva?editar=${c.id}`}
                    className={`${btn} border-[#17496B] text-[#F1F5F9] hover:border-[#FFC107]`}
                  >
                    <Pencil size={15} /> Editar
                  </Link>
                  <button
                    onClick={() => cambiarEstado(c.id, 'aceptada')}
                    disabled={trabajando === c.id}
                    className={`${btn} border-[#FFC107] text-[#FFC107] hover:bg-[#FFC107] hover:text-[#061626]`}
                  >
                    Marcar aceptada
                  </button>
                  <button
                    onClick={() => cambiarEstado(c.id, 'rechazada')}
                    disabled={trabajando === c.id}
                    className={`${btn} border-[#FF6B5E] text-[#FF6B5E] hover:bg-[#FF6B5E] hover:text-[#061626]`}
                  >
                    Rechazada
                  </button>
                </>
              )}
            </div>
          </div>
        )
      })}
    </section>
  )
}