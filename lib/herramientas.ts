export const CATEGORIAS: Record<string, string> = {
  herramienta: 'Herramienta',
  material: 'Material',
  equipo: 'Equipo',
}

export const MOTIVOS_INGRESO: [string, string][] = [
  ['compra', 'Compra'],
  ['donacion', 'Donación / regalo'],
  ['devolucion_prestamo', 'Devolución de préstamo'],
  ['otro', 'Otro'],
]

export const MOTIVOS_SALIDA: [string, string][] = [
  ['prestamo', 'Préstamo (debe volver)'],
  ['prestamo_perdido', 'Préstamo que no volvió (dar por perdida)'],
  ['danada', 'Dañada / desgastada'],
  ['perdida', 'Perdida'],
  ['robo', 'Robo'],
  ['consumo', 'Consumida (material)'],
  ['otro', 'Otro'],
]

export const ETIQUETA_MOTIVO: Record<string, string> = {
  ...Object.fromEntries(MOTIVOS_INGRESO),
  ...Object.fromEntries(MOTIVOS_SALIDA),
  alta_inicial: 'Alta inicial',
  baja_definitiva: 'Baja del registro',
}