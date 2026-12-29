import {
  indicesTransferencias,
  type MovimientoGrafico,
} from '@/components/GraficoEstadoResultado';
import type { MovimientoDesglose } from '@/components/GraficoGastosPorGrupo';
import { esSubcategoriaPrestamos } from '@/src/utils/movimientos-reales';

export type AgrupacionGastos = 'categoria' | 'subcategoria' | 'etiqueta';
export type PeriodicidadGastos = 'diario' | 'semanal' | 'mensual';

export type GrupoPromedioGastos = {
  clave: string;
  nombre: string;
  detalle: string | null;
  total: number;
  periodosConGasto: number;
  promedio: number;
};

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

function clavePeriodo(fecha: string, periodicidad: PeriodicidadGastos) {
  const fechaDia = fecha.slice(0, 10);
  if (periodicidad === 'diario') return fechaDia;
  if (periodicidad === 'mensual') return fechaDia.slice(0, 7);
  const date = diaUtc(fechaDia);
  if (!date) return fechaDia;
  const inicio = inicioSemanaUtc(date);
  return `${inicio.getUTCFullYear()}-${String(inicio.getUTCMonth() + 1).padStart(2, '0')}-${String(inicio.getUTCDate()).padStart(2, '0')}`;
}

function claveSubcategoria(categoria: string | null, subcategoria: string | null) {
  return `${categoria ?? ''}|${subcategoria ?? ''}`;
}

export function calcularPromediosGastos(
  movimientos: MovimientoDesglose[],
  agrupacion: AgrupacionGastos,
  periodicidad: PeriodicidadGastos
): GrupoPromedioGastos[] {
  const movimientosBase: MovimientoGrafico[] = movimientos;
  const transferencias = indicesTransferencias(movimientosBase);
  const hoyIso = hoyLocalIso();
  const grupos = new Map<
    string,
    {
      nombre: string;
      detalle: string | null;
      total: number;
      periodos: Set<string>;
    }
  >();

  const sumar = (
    clave: string,
    nombre: string,
    detalle: string | null,
    monto: number,
    periodo: string
  ) => {
    const grupo = grupos.get(clave) ?? {
      nombre,
      detalle,
      total: 0,
      periodos: new Set<string>(),
    };
    grupo.total += monto;
    grupo.periodos.add(periodo);
    grupos.set(clave, grupo);
  };

  movimientos.forEach((movimiento, indice) => {
    if (
      movimiento.tipo !== 'gasto' ||
      !movimiento.fecha ||
      movimiento.total === null ||
      movimiento.total <= 0 ||
      movimiento.fecha.slice(0, 10) > hoyIso ||
      transferencias.has(indice) ||
      esSubcategoriaPrestamos(movimiento.subcategoria)
    ) {
      return;
    }

    const periodo = clavePeriodo(movimiento.fecha, periodicidad);
    const sumaArticulos = movimiento.items.reduce(
      (suma, item) => suma + (item.monto ?? 0),
      0
    );
    const partesSinPrestamos = (
      sumaArticulos > 0
        ? movimiento.items.map((item) => ({
            monto: ((item.monto ?? 0) * movimiento.total!) / sumaArticulos,
            categoria: item.categoria ?? movimiento.categoria,
            subcategoria: item.categoria
              ? item.subcategoria
              : item.subcategoria ?? movimiento.subcategoria,
            etiquetas: item.etiquetas?.length
              ? item.etiquetas
              : movimiento.etiquetas,
          }))
        : [
            {
              monto: movimiento.total,
              categoria: movimiento.categoria,
              subcategoria: movimiento.subcategoria,
              etiquetas: movimiento.etiquetas,
            },
          ]
    ).filter((parte) => !esSubcategoriaPrestamos(parte.subcategoria));

    for (const parte of partesSinPrestamos) {
      if (parte.monto === null || parte.monto <= 0) continue;
      if (agrupacion === 'categoria') {
        sumar(
          parte.categoria ?? '',
          parte.categoria ?? 'Sin categoría',
          null,
          parte.monto,
          periodo
        );
      } else if (agrupacion === 'subcategoria') {
        sumar(
          claveSubcategoria(parte.categoria, parte.subcategoria),
          parte.subcategoria ?? 'Sin subcategoría',
          parte.categoria ?? 'Sin categoría',
          parte.monto,
          periodo
        );
      } else if (parte.etiquetas?.length) {
        for (const etiqueta of parte.etiquetas) {
          sumar(etiqueta, etiqueta, null, parte.monto, periodo);
        }
      } else {
        sumar('', 'Sin etiqueta', null, parte.monto, periodo);
      }
    }
  });

  return [...grupos.entries()]
    .map(([clave, grupo]) => {
      const periodosConGasto = grupo.periodos.size;
      return {
        clave,
        nombre: grupo.nombre,
        detalle: grupo.detalle,
        total: grupo.total,
        periodosConGasto,
        promedio: grupo.total / periodosConGasto,
      };
    })
    .sort((a, b) => b.promedio - a.promedio);
}
