import { styles } from '@/src/styles/grafico-gastos-por-grupo';
import { useMemo, useState } from 'react';
import { Pressable, Text, TouchableOpacity, View } from 'react-native';

import { indicesTransferencias, type MovimientoGrafico } from '@/components/GraficoEstadoResultado';
import { formatChileanPesos } from '@/src/utils/currency';
import { esSubcategoriaPrestamos } from '@/src/utils/movimientos-reales';

export type ItemDesglose = {
  monto: number | null;
  categoria: string | null;
  subcategoria: string | null;
  etiquetas: string[];
};

export type MovimientoDesglose = MovimientoGrafico & {
  categoria: string | null;
  subcategoria: string | null;
  etiquetas: string[];
  items: ItemDesglose[];
};

type Agrupacion = 'categoria' | 'subcategoria' | 'etiqueta';

/**
 * Barra tocada. clave: nombre de la categoría/etiqueta ('' = sin categoría/etiqueta) o
 * "categoría|subcategoría". desde/hasta: primer y último día del mes (YYYY-MM-DD).
 */
export type SeleccionDesglose = {
  agrupacion: Agrupacion;
  clave: string;
  desde: string;
  hasta: string;
};

type Props = {
  movimientos: MovimientoDesglose[];
  colorScheme: 'light' | 'dark';
  onSeleccionar?: (seleccion: SeleccionDesglose) => void;
};

type Grupo = { clave: string; nombre: string; detalle: string | null; monto: number; movimientos: number };

const PALETA = ['#4f46e5', '#0891b2', '#d97706', '#db2777', '#059669', '#7c3aed', '#dc2626', '#65a30d'];
const OPCIONES: Array<{ valor: Agrupacion; texto: string }> = [
  { valor: 'categoria', texto: 'Categoría' },
  { valor: 'subcategoria', texto: 'Subcategoría' },
  { valor: 'etiqueta', texto: 'Etiqueta' },
];

function pad2(n: number) {
  return String(n).padStart(2, '0');
}

export default function GraficoGastosPorGrupo({ movimientos, colorScheme, onSeleccionar }: Props) {
  const oscuro = colorScheme === 'dark';
  const colores = {
    texto: oscuro ? '#f9fafb' : '#111827',
    secundario: oscuro ? '#9ca3af' : '#6b7280',
    pista: oscuro ? '#374151' : '#f3f4f6',
    toggle: oscuro ? '#111827' : '#f3f4f6',
    activo: '#4f46e5',
    seleccion: oscuro ? '#111827' : '#f9fafb',
  };

  const hoy = new Date();
  const mesActual = `${hoy.getFullYear()}-${pad2(hoy.getMonth() + 1)}`;
  const [mes, setMes] = useState({ anio: hoy.getFullYear(), mes: hoy.getMonth() });
  const [agrupacion, setAgrupacion] = useState<Agrupacion>('categoria');
  const [seleccion, setSeleccion] = useState<string | null>(null);

  const claveMes = `${mes.anio}-${pad2(mes.mes + 1)}`;

  const gastos = useMemo(() => {
    const transferencias = indicesTransferencias(movimientos);
    return movimientos.filter((m, i) => {
      if (
        m.tipo !== 'gasto' ||
        !m.fecha ||
        m.total === null ||
        transferencias.has(i) ||
        esSubcategoriaPrestamos(m.subcategoria)
      ) {
        return false;
      }
      const items = m.items ?? [];
      const sumaItems = items.reduce((suma, item) => suma + (item.monto ?? 0), 0);
      return (
        sumaItems <= 0 ||
        items.some(
          (item) =>
            item.monto !== null &&
            item.monto > 0 &&
            !esSubcategoriaPrestamos(
              item.categoria
                ? item.subcategoria
                : item.subcategoria ?? m.subcategoria
            )
        )
      );
    });
  }, [movimientos]);

  const mesMinimo = useMemo(() => {
    let min = mesActual;
    for (const m of gastos) if (m.fecha && m.fecha.slice(0, 7) < min) min = m.fecha.slice(0, 7);
    return min;
  }, [gastos, mesActual]);

  // Cada gasto se reparte entre sus artículos (escalados para que sumen el total del
  // gasto). Un artículo sin categoría/etiquetas hereda las de la transacción.
  const { grupos, totalMes } = useMemo(() => {
    const mapa = new Map<string, Grupo & { ids: Set<number> }>();
    let total = 0;
    const sumar = (clave: string, nombre: string, detalle: string | null, monto: number, id: number) => {
      const grupo = mapa.get(clave) ?? { clave, nombre, detalle, monto: 0, movimientos: 0, ids: new Set<number>() };
      grupo.monto += monto;
      grupo.ids.add(id);
      mapa.set(clave, grupo);
    };

    gastos.forEach((m, id) => {
      if (m.fecha?.slice(0, 7) !== claveMes || m.total === null) return;
      const sumaItems = m.items.reduce((s, it) => s + (it.monto ?? 0), 0);
      const partesSinPrestamos = (
        sumaItems > 0
          ? m.items.map((it) => ({
              monto: ((it.monto ?? 0) * (m.total ?? 0)) / sumaItems,
              categoria: it.categoria ?? m.categoria,
              subcategoria: it.categoria ? it.subcategoria : it.subcategoria ?? m.subcategoria,
              etiquetas: it.etiquetas?.length ? it.etiquetas : m.etiquetas,
            }))
          : [{ monto: m.total, categoria: m.categoria, subcategoria: m.subcategoria, etiquetas: m.etiquetas }]
      ).filter((parte) => !esSubcategoriaPrestamos(parte.subcategoria));
      total += partesSinPrestamos.reduce((suma, parte) => suma + parte.monto, 0);

      for (const p of partesSinPrestamos) {
        if (!p.monto) continue;
        if (agrupacion === 'categoria') {
          sumar(p.categoria ?? '', p.categoria ?? 'Sin categoría', null, p.monto, id);
        } else if (agrupacion === 'subcategoria') {
          const nombre = p.subcategoria ?? 'Sin subcategoría';
          sumar(`${p.categoria ?? ''}|${p.subcategoria ?? ''}`, nombre, p.categoria, p.monto, id);
        } else if (p.etiquetas?.length) {
          for (const etiqueta of p.etiquetas) sumar(etiqueta, etiqueta, null, p.monto, id);
        } else {
          sumar('', 'Sin etiqueta', null, p.monto, id);
        }
      }
    });

    const lista = [...mapa.values()]
      .map(({ ids, ...g }) => ({ ...g, movimientos: ids.size }))
      .sort((a, b) => b.monto - a.monto);
    return { grupos: lista, totalMes: total };
  }, [gastos, claveMes, agrupacion]);

  const maximo = grupos.length ? grupos[0].monto : 0;
  const esMesActual = claveMes === mesActual;
  const puedeRetroceder = claveMes > mesMinimo;
  const nombreMes = new Intl.DateTimeFormat('es-CL', { month: 'long', year: 'numeric' }).format(
    new Date(mes.anio, mes.mes, 1)
  );

  function cambiarMes(delta: number) {
    setSeleccion(null);
    setMes((actual) => {
      const fecha = new Date(actual.anio, actual.mes + delta, 1);
      return { anio: fecha.getFullYear(), mes: fecha.getMonth() };
    });
  }

  return (
    <View>
      <View style={styles.cabecera}>
        <TouchableOpacity
          onPress={() => cambiarMes(-1)}
          disabled={!puedeRetroceder}
          style={[styles.flecha, !puedeRetroceder && styles.inactivo]}
        >
          <Text style={[styles.flechaTexto, { color: colores.texto }]}>‹</Text>
        </TouchableOpacity>
        <Text style={[styles.mes, { color: colores.texto }]}>
          {nombreMes.charAt(0).toUpperCase() + nombreMes.slice(1)}
        </Text>
        <TouchableOpacity
          onPress={() => cambiarMes(1)}
          disabled={esMesActual}
          style={[styles.flecha, esMesActual && styles.inactivo]}
        >
          <Text style={[styles.flechaTexto, { color: colores.texto }]}>›</Text>
        </TouchableOpacity>
      </View>

      <View style={[styles.toggle, { backgroundColor: colores.toggle }]}>
        {OPCIONES.map((o) => {
          const activo = agrupacion === o.valor;
          return (
            <TouchableOpacity
              key={o.valor}
              onPress={() => {
                setAgrupacion(o.valor);
                setSeleccion(null);
              }}
              style={[styles.toggleBoton, activo && { backgroundColor: colores.activo }]}
            >
              <Text style={[styles.toggleTexto, { color: activo ? '#ffffff' : colores.secundario }]}>
                {o.texto}
              </Text>
            </TouchableOpacity>
          );
        })}
      </View>

      <Text style={[styles.totalEtiqueta, { color: colores.secundario }]}>Gastos del mes</Text>
      <Text style={[styles.totalValor, { color: colores.texto }]}>{formatChileanPesos(totalMes)}</Text>
      {agrupacion === 'etiqueta' && grupos.length > 1 ? (
        <Text style={[styles.nota, { color: colores.secundario }]}>
          Un gasto con varias etiquetas suma en cada una, por eso los porcentajes pueden pasar de 100%.
        </Text>
      ) : null}

      {onSeleccionar && grupos.length > 0 ? (
        <Text style={[styles.nota, { color: colores.secundario }]}>
          Toca una barra para ver sus movimientos.
        </Text>
      ) : null}
      {grupos.length === 0 ? (
        <Text style={[styles.vacio, { color: colores.secundario }]}>No hay gastos este mes.</Text>
      ) : (
        grupos.map((g, i) => {
          const color = PALETA[i % PALETA.length];
          const porcentaje = totalMes > 0 ? (g.monto / totalMes) * 100 : 0;
          const activo = seleccion === g.clave;
          return (
            <Pressable
              key={g.clave}
              accessibilityRole="button"
              accessibilityLabel={`Ver gastos de ${g.nombre}`}
              onPress={() =>
                onSeleccionar
                  ? onSeleccionar({
                      agrupacion,
                      clave: g.clave,
                      desde: `${claveMes}-01`,
                      hasta: `${claveMes}-${pad2(new Date(mes.anio, mes.mes + 1, 0).getDate())}`,
                    })
                  : setSeleccion(activo ? null : g.clave)
              }
              onHoverIn={() => setSeleccion(g.clave)}
              onHoverOut={() => setSeleccion((s) => (s === g.clave ? null : s))}
              style={[styles.fila, activo && { backgroundColor: colores.seleccion }]}
            >
              <View style={styles.filaTextos}>
                <View style={styles.filaNombre}>
                  <Text style={[styles.nombre, { color: colores.texto }]} numberOfLines={1}>
                    {g.nombre}
                  </Text>
                  {g.detalle ? (
                    <Text style={[styles.detalle, { color: colores.secundario }]} numberOfLines={1}>
                      {g.detalle}
                    </Text>
                  ) : null}
                </View>
                <Text style={[styles.monto, { color: colores.texto }]}>{formatChileanPesos(g.monto)}</Text>
              </View>
              <View style={[styles.pista, { backgroundColor: colores.pista }]}>
                <View
                  style={[
                    styles.barra,
                    { backgroundColor: color, width: `${maximo > 0 ? (g.monto / maximo) * 100 : 0}%` },
                  ]}
                />
              </View>
              <Text style={[styles.detalle, { color: colores.secundario }]}>
                {porcentaje.toLocaleString('es-CL', { maximumFractionDigits: 1 })}% del total
                {activo ? ` · ${g.movimientos} ${g.movimientos === 1 ? 'gasto' : 'gastos'}` : ''}
                {activo && onSeleccionar ? ' · Ver movimientos ›' : ''}
              </Text>
            </Pressable>
          );
        })
      )}
    </View>
  );
}

