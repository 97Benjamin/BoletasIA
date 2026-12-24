import { useMemo, useState } from 'react';
import { StyleSheet, TouchableOpacity, View } from 'react-native';
import {
  indicesTransferencias,
  type MovimientoGrafico,
} from '@/components/GraficoEstadoResultado';
import type { MovimientoDesglose } from '@/components/GraficoGastosPorGrupo';
import { Text } from '@/components/Themed';
import { formatChileanPesos } from '@/src/utils/currency';

type Agrupacion = 'categoria' | 'subcategoria' | 'etiqueta';
type Periodicidad = 'diario' | 'semanal' | 'mensual';

type Props = {
  movimientos: MovimientoDesglose[];
  colorScheme: 'light' | 'dark';
};

const AGRUPACIONES: Array<{ value: Agrupacion; label: string }> = [
  { value: 'categoria', label: 'Categoría' },
  { value: 'subcategoria', label: 'Subcategoría' },
  { value: 'etiqueta', label: 'Etiqueta' },
];

const PERIODICIDADES: Array<{ value: Periodicidad; label: string }> = [
  { value: 'diario', label: 'Diario' },
  { value: 'semanal', label: 'Semanal' },
  { value: 'mensual', label: 'Mensual' },
];

function diaUtc(fecha: string) {
  const [anio, mes, dia] = fecha.slice(0, 10).split('-').map(Number);
  if (!anio || !mes || !dia) return null;
  const date = new Date(Date.UTC(anio, mes - 1, dia));
  return Number.isNaN(date.getTime()) ? null : date;
}

function hoyLocalIso() {
  const hoy = new Date();
  const pad2 = (value: number) => String(value).padStart(2, '0');
  return `${hoy.getFullYear()}-${pad2(hoy.getMonth() + 1)}-${pad2(hoy.getDate())}`;
}

function inicioSemanaUtc(fecha: Date) {
  const inicio = new Date(fecha);
  const desplazamiento = (inicio.getUTCDay() + 6) % 7;
  inicio.setUTCDate(inicio.getUTCDate() - desplazamiento);
  return inicio;
}

function claveSubcategoria(categoria: string | null, subcategoria: string | null) {
  return `${categoria ?? ''}|${subcategoria ?? ''}`;
}

export default function PromediosGastos({
  movimientos,
  colorScheme,
}: Props) {
  const oscuro = colorScheme === 'dark';
  const [agrupacion, setAgrupacion] = useState<Agrupacion>('categoria');
  const [periodicidad, setPeriodicidad] = useState<Periodicidad>('mensual');
  const colores = {
    texto: oscuro ? '#f9fafb' : '#111827',
    secundario: oscuro ? '#9ca3af' : '#6b7280',
    fondoToggle: oscuro ? '#111827' : '#f3f4f6',
    fondoFila: oscuro ? '#111827' : '#f9fafb',
    activo: '#4f46e5',
    barraFondo: oscuro ? '#374151' : '#e5e7eb',
  };

  const datos = useMemo(() => {
    const movimientosBase: MovimientoGrafico[] = movimientos;
    const transferencias = indicesTransferencias(movimientosBase);
    const hoyIso = hoyLocalIso();
    const gastos = movimientos.flatMap((movimiento, indice) => {
      if (
        movimiento.tipo !== 'gasto' ||
        !movimiento.fecha ||
        movimiento.total === null ||
        movimiento.total <= 0 ||
        movimiento.fecha.slice(0, 10) > hoyIso ||
        transferencias.has(indice)
      ) {
        return [];
      }
      return [{ movimiento, indice }];
    });

    if (gastos.length === 0) {
      return { grupos: [], periodosObservados: 0 };
    }

    const fechas = gastos
      .map(({ movimiento }) => diaUtc(movimiento.fecha!))
      .filter((fecha): fecha is Date => fecha !== null)
      .sort((a, b) => a.getTime() - b.getTime());
    const fechaInicio = fechas[0];
    const fechaFin = diaUtc(hoyIso);
    if (!fechaInicio || !fechaFin) return { grupos: [], periodosObservados: 0 };

    let periodosObservados = 1;
    if (periodicidad === 'diario') {
      periodosObservados =
        Math.floor((fechaFin.getTime() - fechaInicio.getTime()) / 86400000) + 1;
    } else if (periodicidad === 'semanal') {
      const inicioSemana = inicioSemanaUtc(fechaInicio);
      const finSemana = inicioSemanaUtc(fechaFin);
      periodosObservados =
        Math.floor((finSemana.getTime() - inicioSemana.getTime()) / (7 * 86400000)) + 1;
    } else {
      periodosObservados =
        (fechaFin.getUTCFullYear() - fechaInicio.getUTCFullYear()) * 12 +
        fechaFin.getUTCMonth() -
        fechaInicio.getUTCMonth() +
        1;
    }

    const montos = new Map<string, { nombre: string; detalle: string | null; total: number }>();
    const sumar = (
      clave: string,
      nombre: string,
      detalle: string | null,
      monto: number
    ) => {
      const grupo = montos.get(clave) ?? { nombre, detalle, total: 0 };
      grupo.total += monto;
      montos.set(clave, grupo);
    };

    for (const { movimiento } of gastos) {
      const sumaArticulos = movimiento.items.reduce(
        (suma, item) => suma + (item.monto ?? 0),
        0
      );
      const partes =
        sumaArticulos > 0
          ? movimiento.items.map((item) => ({
              monto: ((item.monto ?? 0) * movimiento.total!) / sumaArticulos,
              categoria: item.categoria ?? movimiento.categoria,
              subcategoria: item.categoria
                ? item.subcategoria
                : item.subcategoria ?? movimiento.subcategoria,
              etiquetas: item.etiquetas.length
                ? item.etiquetas
                : movimiento.etiquetas,
            }))
          : [
              {
                monto: movimiento.total!,
                categoria: movimiento.categoria,
                subcategoria: movimiento.subcategoria,
                etiquetas: movimiento.etiquetas,
              },
            ];

      for (const parte of partes) {
        if (parte.monto <= 0) continue;
        if (agrupacion === 'categoria') {
          sumar(
            parte.categoria ?? '',
            parte.categoria ?? 'Sin categoría',
            null,
            parte.monto
          );
        } else if (agrupacion === 'subcategoria') {
          sumar(
            claveSubcategoria(parte.categoria, parte.subcategoria),
            parte.subcategoria ?? 'Sin subcategoría',
            parte.categoria ?? 'Sin categoría',
            parte.monto
          );
        } else if (parte.etiquetas.length > 0) {
          for (const etiqueta of parte.etiquetas) {
            sumar(etiqueta, etiqueta, null, parte.monto);
          }
        } else {
          sumar('', 'Sin etiqueta', null, parte.monto);
        }
      }
    }

    return {
      grupos: [...montos.entries()]
        .map(([clave, grupo]) => ({
          clave,
          ...grupo,
          promedio: grupo.total / periodosObservados,
        }))
        .sort((a, b) => b.promedio - a.promedio),
      periodosObservados,
    };
  }, [movimientos, agrupacion, periodicidad]);

  const maximo = datos.grupos[0]?.promedio ?? 0;
  const textoPeriodo = periodicidad === 'diario'
    ? 'día'
    : periodicidad === 'semanal'
      ? 'semana'
      : 'mes';
  const textoPeriodoPlural = periodicidad === 'diario'
    ? 'días'
    : periodicidad === 'semanal'
      ? 'semanas'
      : 'meses';

  return (
    <View style={styles.contenido}>
      <Text style={[styles.descripcion, { color: colores.secundario }]}>
        Promedio de gastos por período, calculado desde tu primer gasto registrado hasta hoy.
      </Text>
      <View style={[styles.selector, { backgroundColor: colores.fondoToggle }]}>
        {AGRUPACIONES.map((opcion) => {
          const activo = agrupacion === opcion.value;
          return (
            <TouchableOpacity
              key={opcion.value}
              accessibilityRole="button"
              accessibilityState={{ selected: activo }}
              onPress={() => setAgrupacion(opcion.value)}
              style={[styles.opcion, activo && { backgroundColor: colores.activo }]}
            >
              <Text
                style={[
                  styles.textoOpcion,
                  { color: activo ? '#ffffff' : colores.secundario },
                ]}
              >
                {opcion.label}
              </Text>
            </TouchableOpacity>
          );
        })}
      </View>
      <View style={[styles.selector, { backgroundColor: colores.fondoToggle }]}>
        {PERIODICIDADES.map((opcion) => {
          const activo = periodicidad === opcion.value;
          return (
            <TouchableOpacity
              key={opcion.value}
              accessibilityRole="button"
              accessibilityState={{ selected: activo }}
              onPress={() => setPeriodicidad(opcion.value)}
              style={[styles.opcion, activo && { backgroundColor: colores.activo }]}
            >
              <Text
                style={[
                  styles.textoOpcion,
                  { color: activo ? '#ffffff' : colores.secundario },
                ]}
              >
                {opcion.label}
              </Text>
            </TouchableOpacity>
          );
        })}
      </View>

      {datos.grupos.length === 0 ? (
        <Text style={[styles.vacio, { color: colores.secundario }]}>
          No hay gastos registrados para calcular promedios.
        </Text>
      ) : (
        <>
          <Text style={[styles.nota, { color: colores.secundario }]}>
            Promedio basado en {datos.periodosObservados}{' '}
            {datos.periodosObservados === 1 ? textoPeriodo : textoPeriodoPlural} observados.
            {agrupacion === 'etiqueta'
              ? ' Un gasto con varias etiquetas se cuenta en cada etiqueta.'
              : ''}
          </Text>
          {datos.grupos.slice(0, 10).map((grupo) => (
            <View
              key={grupo.clave}
              style={[styles.fila, { backgroundColor: colores.fondoFila }]}
            >
              <View style={styles.filaCabecera}>
                <View style={styles.nombreGrupo}>
                  <Text style={[styles.nombre, { color: colores.texto }]} numberOfLines={1}>
                    {grupo.nombre}
                  </Text>
                  {grupo.detalle ? (
                    <Text
                      style={[styles.detalle, { color: colores.secundario }]}
                      numberOfLines={1}
                    >
                      {grupo.detalle}
                    </Text>
                  ) : null}
                </View>
                <Text style={[styles.monto, { color: colores.texto }]}>
                  {formatChileanPesos(grupo.promedio)}
                </Text>
              </View>
              <View style={[styles.pista, { backgroundColor: colores.barraFondo }]}>
                <View
                  style={[
                    styles.barra,
                    {
                      backgroundColor: colores.activo,
                      width: `${maximo > 0 ? (grupo.promedio / maximo) * 100 : 0}%`,
                    },
                  ]}
                />
              </View>
            </View>
          ))}
          {datos.grupos.length > 10 ? (
            <Text style={[styles.nota, { color: colores.secundario }]}>
              Mostrando las 10 categorías con mayor promedio.
            </Text>
          ) : null}
        </>
      )}
    </View>
  );
}

const styles = StyleSheet.create({
  contenido: {
    gap: 10,
  },
  descripcion: {
    fontSize: 13,
  },
  selector: {
    borderRadius: 10,
    flexDirection: 'row',
    gap: 3,
    padding: 3,
  },
  opcion: {
    alignItems: 'center',
    borderRadius: 8,
    flex: 1,
    justifyContent: 'center',
    minHeight: 34,
    paddingHorizontal: 5,
    paddingVertical: 6,
  },
  textoOpcion: {
    fontSize: 12,
    fontWeight: '600',
  },
  vacio: {
    fontSize: 14,
    paddingVertical: 8,
  },
  nota: {
    fontSize: 12,
    lineHeight: 17,
  },
  fila: {
    borderRadius: 8,
    gap: 7,
    padding: 10,
  },
  filaCabecera: {
    alignItems: 'center',
    flexDirection: 'row',
    gap: 8,
    justifyContent: 'space-between',
  },
  nombreGrupo: {
    flex: 1,
  },
  nombre: {
    fontSize: 14,
    fontWeight: '600',
  },
  detalle: {
    fontSize: 11,
    marginTop: 2,
  },
  monto: {
    fontSize: 14,
    fontWeight: '700',
  },
  pista: {
    borderRadius: 4,
    height: 7,
    overflow: 'hidden',
  },
  barra: {
    borderRadius: 4,
    height: '100%',
  },
});
