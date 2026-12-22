import { Document, Page, View, Text, Image, StyleSheet } from '@react-pdf/renderer'

export type DatosCotizacion = {
  numero: number
  fecha: string
  fechaVenc: string
  org: string
  logo?: string
  cliente: { nombre: string; doc: string; direccion: string; celular: string }
  items: { descripcion: string; precio: number; cantidad: number; imagen?: string }[]
  total: number
  observaciones: string
}

const AMARILLO = '#FFC107'
const OSCURO = '#1E2A32'

const s = StyleSheet.create({
  page: { padding: 36, fontSize: 10, fontFamily: 'Helvetica', color: '#1E2A32' },
  barra: { height: 5, backgroundColor: AMARILLO, marginBottom: 16 },
  cab: { flexDirection: 'row', justifyContent: 'space-between' },
  logo: { width: 130, height: 36, objectFit: 'contain' },
  num: { fontSize: 13, fontFamily: 'Helvetica-Bold', textAlign: 'right' },
  fechaCab: { fontSize: 9, color: '#666', textAlign: 'right', marginTop: 2 },
  org: { fontSize: 20, fontFamily: 'Helvetica-Bold', marginTop: 8 },
  sub: { fontSize: 9, color: '#666', marginTop: 2, marginBottom: 18 },
  cols: { flexDirection: 'row', marginBottom: 20 },
  col: { width: '50%' },
  colT: { fontSize: 11, fontFamily: 'Helvetica-Bold', marginBottom: 5 },
  linea: { marginBottom: 2.5 },
  th: { flexDirection: 'row', backgroundColor: OSCURO, paddingVertical: 7, paddingHorizontal: 8 },
  thT: { color: '#fff', fontFamily: 'Helvetica-Bold', fontSize: 9.5 },
  tr: { flexDirection: 'row', paddingVertical: 7, paddingHorizontal: 8, borderBottomWidth: 0.7, borderBottomColor: '#DDD' },
  cDesc: { flex: 1, flexDirection: 'row', alignItems: 'center', paddingRight: 8 },
  cCant: { width: 44, textAlign: 'right' },
  cPrecio: { width: 74, textAlign: 'right' },
  cSub: { width: 78, textAlign: 'right' },
  foto: { width: 40, height: 40, objectFit: 'contain', marginRight: 8 },
  desc: { flex: 1 },
  total: { marginTop: 14, textAlign: 'right', fontSize: 15, fontFamily: 'Helvetica-Bold' },
  secT: { fontSize: 11, fontFamily: 'Helvetica-Bold', marginTop: 20, marginBottom: 5 },
  cajaExt: { marginTop: 22, width: 280, backgroundColor: AMARILLO, borderRadius: 8, padding: 8 },
  cajaInt: { borderWidth: 1.4, borderStyle: 'dashed', borderColor: '#222', borderRadius: 6, padding: 12 },
  cajaT: { fontSize: 10, fontFamily: 'Helvetica-Bold' },
  cajaGrande: { fontSize: 24, fontFamily: 'Helvetica-Bold', marginVertical: 4 },
  cajaPie: { fontSize: 8.5 },
  nota: { marginTop: 20, fontSize: 8, color: '#777' },
})

const MESES = ['ene', 'feb', 'mar', 'abr', 'may', 'jun', 'jul', 'ago', 'sep', 'oct', 'nov', 'dic']
const fecha = (iso: string) => {
  const [y, m, d] = iso.slice(0, 10).split('-')
  return `${Number(d)} ${MESES[Number(m) - 1]} ${y}`
}
const soles = (n: number) => `S/ ${n.toFixed(2)}`
const cant = (n: number) => (Number.isInteger(n) ? String(n) : n.toFixed(2))

export default function CotizacionPDF({ datos }: { datos: DatosCotizacion }) {
  const c = datos.cliente
  const numero = String(datos.numero).padStart(5, '0')
  return (
    <Document title={`Cotización ${numero}`}>
      <Page size="A4" style={s.page}>
        <View style={s.barra} />

        <View style={s.cab}>
          <View>{datos.logo ? <Image src={datos.logo} style={s.logo} /> : null}</View>
          <View>
            <Text style={s.num}>N.º {numero}</Text>
            <Text style={s.fechaCab}>{fecha(datos.fecha)}</Text>
          </View>
        </View>
        <Text style={s.org}>{datos.org}</Text>
        <Text style={s.sub}>Cotización</Text>

        <View style={s.cols}>
          <View style={s.col}>
            <Text style={s.colT}>Cliente</Text>
            <Text style={s.linea}>{c.nombre}</Text>
            {c.doc ? <Text style={s.linea}>Doc. {c.doc}</Text> : null}
            {c.direccion ? <Text style={s.linea}>{c.direccion}</Text> : null}
            {c.celular ? <Text style={s.linea}>Cel. {c.celular}</Text> : null}
          </View>
          <View style={s.col}>
            <Text style={s.colT}>Validez</Text>
            <Text style={s.linea}>Emitida: {fecha(datos.fecha)}</Text>
            <Text style={s.linea}>Válida hasta: {fecha(datos.fechaVenc)}</Text>
          </View>
        </View>

        <View style={s.th}>
          <Text style={[s.thT, { flex: 1 }]}>Descripción</Text>
          <Text style={[s.thT, s.cCant]}>Cant.</Text>
          <Text style={[s.thT, s.cPrecio]}>P. unit.</Text>
          <Text style={[s.thT, s.cSub]}>Subtotal</Text>
        </View>
        {datos.items.map((it, i) => (
          <View key={i} style={s.tr} wrap={false}>
            <View style={s.cDesc}>
              {it.imagen ? <Image src={it.imagen} style={s.foto} /> : null}
              <Text style={s.desc}>{it.descripcion}</Text>
            </View>
            <Text style={s.cCant}>{cant(it.cantidad)}</Text>
            <Text style={s.cPrecio}>{soles(it.precio)}</Text>
            <Text style={s.cSub}>{soles(it.precio * it.cantidad)}</Text>
          </View>
        ))}

        <Text style={s.total}>Total {soles(datos.total)}</Text>

        {datos.observaciones ? (
          <View>
            <Text style={s.secT}>Observaciones</Text>
            <Text>{datos.observaciones}</Text>
          </View>
        ) : null}

        <View style={s.cajaExt} wrap={false}>
          <View style={s.cajaInt}>
            <Text style={s.cajaT}>Cotización válida hasta</Text>
            <Text style={s.cajaGrande}>{fecha(datos.fechaVenc)}</Text>
            <Text style={s.cajaPie}>
              N.º {numero} · emitida {fecha(datos.fecha)}
            </Text>
          </View>
        </View>

        <Text style={s.nota}>
          Cotización sujeta a stock y a variación de precios. No reemplaza a la boleta o factura electrónica.
        </Text>
      </Page>
    </Document>
  )
}