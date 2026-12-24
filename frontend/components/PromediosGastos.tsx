import { useMemo, useState } from 'react';
import { StyleSheet, TouchableOpacity, View } from 'react-native';
import type { MovimientoDesglose } from '@/components/GraficoGastosPorGrupo';
import { Text } from '@/components/Themed';
import { formatChileanPesos } from '@/src/utils/currency';
import {
  calcularPromediosGastos,
  type AgrupacionGastos,
  type PeriodicidadGastos,
} from '@/src/utils/promedios-gastos';

type Agrupacion = AgrupacionGastos;
type Periodicidad = PeriodicidadGastos;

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

  const grupos = useMemo(
    () => calcularPromediosGastos(movimientos, agrupacion, periodicidad),
    [movimientos, agrupacion, periodicidad]
  );

  const maximo = grupos[0]?.promedio ?? 0;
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
        Promedio por grupo, usando solo los días, semanas o meses en que tuvo gastos.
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

      {grupos.length === 0 ? (
        <Text style={[styles.vacio, { color: colores.secundario }]}>
          No hay gastos registrados para calcular promedios.
        </Text>
      ) : (
        <>
          {agrupacion === 'etiqueta' ? (
            <Text style={[styles.nota, { color: colores.secundario }]}>
              Un gasto con varias etiquetas se cuenta en cada etiqueta.
            </Text>
          ) : null}
          {grupos.slice(0, 10).map((grupo) => (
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
              <Text style={[styles.detalle, { color: colores.secundario }]}>
                {grupo.periodosConGasto}{' '}
                {grupo.periodosConGasto === 1 ? textoPeriodo : textoPeriodoPlural} con gasto
              </Text>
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
          {grupos.length > 10 ? (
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
