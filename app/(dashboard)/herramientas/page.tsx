import { createClient } from '@/lib/supabase/server'
import PanelHerramientas, { type ItemHerr } from '@/components/herramientas/PanelHerramientas'
import { fechaHoraLima } from '@/lib/fechas'
import { ETIQUETA_MOTIVO } from '@/lib/herramientas'

export default async function HerramientasPage() {
  const supabase = await createClient()
  const { data: { user } } = await supabase.auth.getUser()
  const { data: perfil } = await supabase.from('usuarios').select('rol').eq('id', user!.id).single()
  const esAdmin = perfil?.rol === 'admin'

  const [hs, ms] = await Promise.all([
    supabase
      .from('herramientas')
      .select('id, nombre, categoria, ubicacion, stock, prestado, stock_minimo, costo_ref')
      .eq('activo', true)
      .order('nombre'),
    supabase
      .from('movimientos_herramienta')
      .select('id, tipo, cantidad, motivo_tipo, justificacion, responsable, creado_en, herramientas(nombre), usuarios(nombre)')
      .order('id', { ascending: false })
      .limit(30),
  ])

  const items: ItemHerr[] = ((hs.data ?? []) as any[]).map((h) => ({
    id: h.id as number,
    nombre: h.nombre as string,
    categoria: h.categoria as string,
    ubicacion: (h.ubicacion ?? null) as string | null,
    stock: Number(h.stock),
    prestado: Number(h.prestado),
    stock_minimo: h.stock_minimo == null ? null : Number(h.stock_minimo),
    costo_ref: Number(h.costo_ref),
  }))
  const movs = (ms.data ?? []) as any[]

  return (
    <div className="space-y-8">
      <div>
        <h1 className="font-display text-4xl uppercase tracking-wide text-[#F1F5F9] md:text-5xl">
          Herramientas y materiales
        </h1>
        <p className="mt-1 text-sm text-[#9FB3C8]">
          Todo ingreso, salida o baja se registra con responsable y justificación.
        </p>
      </div>

      <PanelHerramientas items={items} esAdmin={esAdmin} />

      <section className="space-y-3">
        <h2 className="font-display text-2xl uppercase tracking-wide text-[#F1F5F9]">Últimos movimientos</h2>
        {movs.length === 0 ? (
          <p className="text-sm text-[#9FB3C8]">Aún no hay movimientos.</p>
        ) : (
          <ul className="divide-y divide-[#17496B] rounded-2xl border border-[#17496B] bg-[#09243B] px-5">
            {movs.map((m) => (
              <li key={m.id} className="space-y-0.5 py-3 text-sm">
                <div className="flex justify-between gap-3">
                  <span className="min-w-0 truncate font-semibold text-[#F1F5F9]">
                    <span className={m.tipo === 'ingreso' ? 'text-[#3DDC97]' : 'text-[#FF6B5E]'}>
                      {m.tipo === 'ingreso' ? '+' : '−'}{m.cantidad}
                    </span>{' '}
                    {m.herramientas?.nombre ?? 'Herramienta'} · {ETIQUETA_MOTIVO[m.motivo_tipo] ?? m.motivo_tipo}
                  </span>
                  <span className="shrink-0 text-xs text-[#9FB3C8]">{fechaHoraLima(m.creado_en)}</span>
                </div>
                <p className="text-[#F1F5F9]">{m.justificacion}</p>
                <p className="text-xs text-[#9FB3C8]">
                  {m.responsable} · registró {m.usuarios?.nombre ?? '—'}
                </p>
              </li>
            ))}
          </ul>
        )}
      </section>
    </div>
  )
}