import { useMemo, useState } from 'react';
import {
  Platform,
  StyleSheet,
  Text,
  TouchableOpacity,
  View,
  type GestureResponderEvent,
  type LayoutChangeEvent,
} from 'react-native';
import Svg, { Circle, Line, Polyline, Text as SvgText } from 'react-native-svg';

import { formatChileanPesos } from '@/src/utils/currency';

export type MovimientoGrafico = {
  fecha: string | null;
  tipo: string | null;
  total: number | null;
  cuentaId: string | null;
  comercio: string | null;
  esDesembolsoCredito?: boolean;
};

export type ModoGrafico = 'resultado' | 'ingresos' | 'gastos';

export type CuentaGrafico = {
  id: string;
  tipo: string | null;
  saldo: number | null;
  nombre?: string | null;
  banco?: string | null;
  diaCorte?: number | null;
  diaPago?: number | null;
};

type Props = {
  movimientos: MovimientoGrafico[];
  cuentas: CuentaGrafico[];
  colorScheme: 'light' | 'dark';
  modo?: ModoGrafico;
};

// Las transferencias se guardan como un par gasto+ingreso (ver ingresos-gastos.tsx) con
// comercio "Transferencia …", "Pago Tarjeta · …" o "Avance Tarjeta · …" (pasado por
// titleCase). No son ingresos ni gastos reales, así que ningún gráfico las cuenta.
const PREFIJOS_TRANSFERENCIA = ['transferencia', 'pago tarjeta', 'avance tarjeta'];

export function indicesTransferencias(movimientos: MovimientoGrafico[]) {
  const indices = new Set<number>();
  const pares = new Map<string, { gastos: number[]; ingresos: number[] }>();
  movimientos.forEach((m, i) => {
    if (m.esDesembolsoCredito) return;
    if (m.tipo === 'transferencia') {
      indices.add(i);
      return;
    }
    const comercio = (m.comercio ?? '').trim().replace(/\s+/g, ' ').toLowerCase();
    if (PREFIJOS_TRANSFERENCIA.some((p) => comercio.startsWith(p))) {
      indices.add(i);
      return;
    }
    // Respaldo: gasto e ingreso del mismo comercio, día y monto en cuentas distintas.
    if (!comercio || !m.fecha || m.total === null) return;
    const clave = `${m.fecha.slice(0, 10)}|${m.total}|${comercio}`;
    const grupo = pares.get(clave) ?? { gastos: [], ingresos: [] };
    if (m.tipo === 'gasto') grupo.gastos.push(i);
    else if (m.tipo === 'ingreso') grupo.ingresos.push(i);
    pares.set(clave, grupo);
  });
  for (const { gastos, ingresos } of pares.values()) {
    const libres = [...ingresos];
    for (const g of gastos) {
      const k = libres.findIndex((ing) => movimientos[ing].cuentaId !== movimientos[g].cuentaId);
      if (k === -1) continue;
      indices.add(g);
      indices.add(libres[k]);
      libres.splice(k, 1);
    }
  }
  return indices;
}

const ALTO = 220;
const MARGEN = { izq: 64, der: 16, arriba: 16, abajo: 28 };
const DIAS_CON_ETIQUETA = [1, 5, 10, 15, 20, 25];

function pad2(n: number) {
  return String(n).padStart(2, '0');
}

function fechaLocal(date: Date) {
  return `${date.getFullYear()}-${pad2(date.getMonth() + 1)}-${pad2(date.getDate())}`;
}

function formatCorto(valor: number) {
  const abs = Math.abs(valor);
  const signo = valor < 0 ? '-' : '';
  const num = (n: number) =>
    new Intl.NumberFormat('es-CL', { maximumFractionDigits: 1 }).format(n);
  if (abs >= 1_000_000) return `${signo}$${num(abs / 1_000_000)}M`;
  if (abs >= 1_000) return `${signo}$${num(abs / 1_000)}k`;
  return `${signo}$${num(abs)}`;
}

function pasoBonito(rango: number) {
  const bruto = rango / 4;
  const potencia = 10 ** Math.floor(Math.log10(bruto));
  const fraccion = bruto / potencia;
  const factor = fraccion <= 1 ? 1 : fraccion <= 2 ? 2 : fraccion <= 5 ? 5 : 10;
  return factor * potencia;
}

export default function GraficoEstadoResultado({
  movimientos,
  cuentas,
  colorScheme,
  modo = 'resultado',
}: Props) {
  const oscuro = colorScheme === 'dark';
  const verde = oscuro ? '#34d399' : '#15803d';
  const rojo = oscuro ? '#f87171' : '#b91c1c';
  const colores = {
    texto: oscuro ? '#f9fafb' : '#111827',
    secundario: oscuro ? '#9ca3af' : '#6b7280',
    grilla: oscuro ? '#374151' : '#e5e7eb',
    linea: modo === 'ingresos' ? verde : modo === 'gastos' ? rojo : oscuro ? '#818cf8' : '#4f46e5',
    verde,
    rojo,
    fondoTooltip: oscuro ? '#111827' : '#ffffff',
    bordeTooltip: oscuro ? '#4b5563' : '#d1d5db',
  };
  const esFlujo = modo !== 'resultado';

  const hoy = new Date();
  const hoyStr = fechaLocal(hoy);
  const [mes, setMes] = useState({ anio: hoy.getFullYear(), mes: hoy.getMonth() });
  const [ancho, setAncho] = useState(0);
  const [seleccion, setSeleccion] = useState<number | null>(null);

  // Estado de resultado = suma de saldos de efectivo y débito (igual que en Inicio).
  const cuentasIncluidas = useMemo(
    () => new Set(cuentas.filter((c) => c.tipo !== 'credito' && c.tipo !== 'ahorro').map((c) => c.id)),
    [cuentas]
  );
  const totalActual = useMemo(
    () =>
      cuentas.reduce(
        (suma, c) => (cuentasIncluidas.has(c.id) && typeof c.saldo === 'number' ? suma + c.saldo : suma),
        0
      ),
    [cuentas, cuentasIncluidas]
  );

  // Monto por día, con la fecha como texto YYYY-MM-DD, sin contar transferencias.
  // resultado: neto de las cuentas incluidas. ingresos/gastos: monto real de ese
  // tipo en todas las cuentas (incluye tarjeta de crédito).
  const netoPorDia = useMemo(() => {
    const transferencias = indicesTransferencias(movimientos);
    const mapa = new Map<string, number>();
    movimientos.forEach((m, i) => {
      if (
        !m.fecha ||
        m.total === null ||
        transferencias.has(i)
      ) return;
      if (m.esDesembolsoCredito && modo !== 'resultado') return;
      let monto = 0;
      if (modo === 'resultado') {
        if (m.cuentaId === null || !cuentasIncluidas.has(m.cuentaId)) return;
        monto = m.tipo === 'ingreso' ? m.total : m.tipo === 'gasto' ? -m.total : 0;
      } else if (m.tipo === (modo === 'ingresos' ? 'ingreso' : 'gasto')) {
        monto = m.total;
      }
      if (!monto) return;
      const dia = m.fecha.slice(0, 10);
      mapa.set(dia, (mapa.get(dia) ?? 0) + monto);
    });
    return mapa;
  }, [movimientos, cuentasIncluidas, modo]);

  const mesMinimo = useMemo(() => {
    let min = hoyStr.slice(0, 7);
    for (const dia of netoPorDia.keys()) if (dia.slice(0, 7) < min) min = dia.slice(0, 7);
    return min;
  }, [netoPorDia, hoyStr]);

  const claveMes = `${mes.anio}-${pad2(mes.mes + 1)}`;
  const diasDelMes = new Date(mes.anio, mes.mes + 1, 0).getDate();
  const esMesActual = claveMes === hoyStr.slice(0, 7);
  const puedeRetroceder = claveMes > mesMinimo;
  const comparacionMensual = useMemo(() => {
    if (!esFlujo) return null;

    const mesAnterior = new Date(mes.anio, mes.mes - 1, 1);
    const claveMesAnterior = `${mesAnterior.getFullYear()}-${pad2(
      mesAnterior.getMonth() + 1
    )}`;
    const diasMesAnterior = new Date(
      mesAnterior.getFullYear(),
      mesAnterior.getMonth() + 1,
      0
    ).getDate();
    const diaFinalActual = esMesActual
      ? Number(hoyStr.slice(8, 10))
      : diasDelMes;
    const diaFinalAnterior = esMesActual
      ? Math.min(diaFinalActual, diasMesAnterior)
      : diasMesAnterior;
    const totalHastaDia = (clave: string, diaFinal: number) => {
      let total = 0;
      for (let dia = 1; dia <= diaFinal; dia++) {
        total += netoPorDia.get(`${clave}-${pad2(dia)}`) ?? 0;
      }
      return total;
    };
    const totalActual = totalHastaDia(claveMes, diaFinalActual);
    const totalAnterior = totalHastaDia(claveMesAnterior, diaFinalAnterior);
    const nombreMesAnterior = new Intl.DateTimeFormat('es-CL', {
      month: 'long',
      year: 'numeric',
    }).format(mesAnterior);

    return {
      totalActual,
      totalAnterior,
      diferencia: totalActual - totalAnterior,
      diaFinalActual,
      diaFinalAnterior,
      esMesActual,
      nombreMesAnterior:
        nombreMesAnterior.charAt(0).toUpperCase() +
        nombreMesAnterior.slice(1),
    };
  }, [
    claveMes,
    diasDelMes,
    esFlujo,
    esMesActual,
    mes.anio,
    mes.mes,
    netoPorDia,
    hoyStr,
  ]);

  // resultado: total al cierre de cada día, reconstruido hacia atrás desde el saldo actual.
  // Como se ignoran las transferencias, solo el punto de hoy coincide con el total de Inicio.
  // ingresos/gastos: acumulado del mes, partiendo en 0 el día 1.
  const puntos = useMemo(() => {
    const lista: Array<{ dia: number; fecha: string; valor: number; neto: number }> = [];
    let acumulado = 0;
    for (let d = 1; d <= diasDelMes; d++) {
      const fecha = `${claveMes}-${pad2(d)}`;
      if (fecha > hoyStr) break;
      const neto = netoPorDia.get(fecha) ?? 0;
      if (esFlujo) {
        acumulado += neto;
        lista.push({ dia: d, fecha, valor: acumulado, neto });
        continue;
      }
      let posterior = 0;
      for (const [dia, monto] of netoPorDia) if (dia > fecha) posterior += monto;
      lista.push({ dia: d, fecha, valor: totalActual - posterior, neto });
    }
    return lista;
  }, [claveMes, diasDelMes, hoyStr, netoPorDia, totalActual, esFlujo]);

  const valores = puntos.map((p) => p.valor);
  let minY = valores.length ? Math.min(...valores) : 0;
  let maxY = valores.length ? Math.max(...valores) : 0;
  if (esFlujo) {
    minY = 0;
    if (maxY <= 0) maxY = 1000;
  } else if (minY === maxY) {
    const holgura = Math.max(1000, Math.abs(minY) * 0.1);
    minY -= holgura;
    maxY += holgura;
  }
  const paso = pasoBonito(maxY - minY);
  const yMin = Math.floor(minY / paso) * paso;
  const yMax = Math.ceil(maxY / paso) * paso;
  const ticks: number[] = [];
  for (let v = yMin; v <= yMax + paso / 2; v += paso) ticks.push(v);

  const anchoPlot = Math.max(1, ancho - MARGEN.izq - MARGEN.der);
  const altoPlot = ALTO - MARGEN.arriba - MARGEN.abajo;
  const xDe = (dia: number) => MARGEN.izq + ((dia - 1) / Math.max(1, diasDelMes - 1)) * anchoPlot;
  const yDe = (valor: number) => MARGEN.arriba + ((yMax - valor) / (yMax - yMin)) * altoPlot;

  function elegirPorX(x: number) {
    if (!puntos.length) return;
    const dia = Math.round(((x - MARGEN.izq) / anchoPlot) * (diasDelMes - 1)) + 1;
    const indice = Math.min(puntos.length - 1, Math.max(0, dia - 1));
    setSeleccion(indice);
  }

  function cambiarMes(delta: number) {
    setSeleccion(null);
    setMes((actual) => {
      const fecha = new Date(actual.anio, actual.mes + delta, 1);
      return { anio: fecha.getFullYear(), mes: fecha.getMonth() };
    });
  }

  const puntoActivo = seleccion !== null ? puntos[seleccion] : puntos[puntos.length - 1];
  const nombreMes = new Intl.DateTimeFormat('es-CL', { month: 'long', year: 'numeric' }).format(
    new Date(mes.anio, mes.mes, 1)
  );
  const etiquetaDia = (p: { dia: number }) =>
    new Intl.DateTimeFormat('es-CL', { weekday: 'short', day: 'numeric', month: 'short' }).format(
      new Date(mes.anio, mes.mes, p.dia)
    );
  const colorValor = (v: number) =>
    esFlujo ? colores.linea : v >= 0 ? colores.verde : colores.rojo;
  const textoDelDia = (neto: number) =>
    modo === 'gastos'
      ? `${formatChileanPesos(neto)} gastado ese día`
      : `${neto > 0 ? '+' : ''}${formatChileanPesos(neto)} ese día`;
  const prefijoResumen = modo === 'resultado' ? 'Al' : 'Acumulado del mes al';

  const eventosHover =
    Platform.OS === 'web'
      ? {
          onPointerMove: (e: { nativeEvent: { offsetX?: number; pointerType?: string } }) => {
            if (e.nativeEvent.pointerType === 'mouse' && typeof e.nativeEvent.offsetX === 'number') {
              elegirPorX(e.nativeEvent.offsetX);
            }
          },
          onPointerLeave: (e: { nativeEvent: { pointerType?: string } }) => {
            if (e.nativeEvent.pointerType === 'mouse') setSeleccion(null);
          },
        }
      : {};

  const tooltip = seleccion !== null && puntoActivo ? puntoActivo : null;
  const anchoTooltip = 150;
  const tooltipX = tooltip
    ? Math.min(Math.max(0, xDe(tooltip.dia) - anchoTooltip / 2), Math.max(0, ancho - anchoTooltip))
    : 0;

  return (
    <View>
      <View style={styles.cabecera}>
        <TouchableOpacity
          onPress={() => cambiarMes(-1)}
          disabled={!puedeRetroceder}
          style={[styles.flecha, !puedeRetroceder && styles.flechaInactiva]}
        >
          <Text style={[styles.flechaTexto, { color: colores.texto }]}>‹</Text>
        </TouchableOpacity>
        <Text style={[styles.mes, { color: colores.texto }]}>
          {nombreMes.charAt(0).toUpperCase() + nombreMes.slice(1)}
        </Text>
        <TouchableOpacity
          onPress={() => cambiarMes(1)}
          disabled={esMesActual}
          style={[styles.flecha, esMesActual && styles.flechaInactiva]}
        >
          <Text style={[styles.flechaTexto, { color: colores.texto }]}>›</Text>
        </TouchableOpacity>
      </View>

      {puntoActivo ? (
        <View style={styles.resumen}>
          <Text style={[styles.resumenEtiqueta, { color: colores.secundario }]}>
            {seleccion !== null
              ? etiquetaDia(puntoActivo)
              : `${prefijoResumen} ${etiquetaDia(puntoActivo)}`}
          </Text>
          <Text style={[styles.resumenValor, { color: colorValor(puntoActivo.valor) }]}>
            {formatChileanPesos(puntoActivo.valor)}
          </Text>
        </View>
      ) : null}

      {comparacionMensual ? (
        <View
          accessibilityLabel={
            modo === 'ingresos'
              ? 'Comparación mensual de ingresos'
              : 'Comparación mensual de gastos'
          }
          style={styles.comparacion}
        >
          <Text style={[styles.comparacionPeriodo, { color: colores.secundario }]}>
            Comparación mensual
          </Text>
          <Text style={[styles.comparacionAnterior, { color: colores.secundario }]}>
            {nombreMes.charAt(0).toUpperCase() + nombreMes.slice(1)}{' '}
            {comparacionMensual.esMesActual
              ? `(1–${comparacionMensual.diaFinalActual}):`
              : '(mes completo):'}
            {' '}
            {formatChileanPesos(comparacionMensual.totalActual)}
          </Text>
          <Text style={[styles.comparacionAnterior, { color: colores.secundario }]}>
            {comparacionMensual.nombreMesAnterior}{' '}
            {comparacionMensual.esMesActual
              ? `(1–${comparacionMensual.diaFinalAnterior}):`
              : '(mes completo):'}
            {' '}
            {formatChileanPesos(comparacionMensual.totalAnterior)}
          </Text>
          {comparacionMensual.totalAnterior === 0 ? (
            <Text style={[styles.comparacionCambio, { color: colores.secundario }]}>
              {comparacionMensual.totalActual === 0
                ? 'Sin movimientos en ambos períodos'
                : 'Sin base anterior para calcular la variación'}
            </Text>
          ) : (
            <Text
              style={[
                styles.comparacionCambio,
                {
                  color:
                    comparacionMensual.diferencia === 0
                      ? colores.secundario
                      : (modo === 'ingresos'
                          ? comparacionMensual.diferencia > 0
                          : comparacionMensual.diferencia < 0)
                        ? colores.verde
                        : colores.rojo,
                },
              ]}
            >
              {comparacionMensual.diferencia === 0
                ? 'Sin cambio'
                : `${modo === 'ingresos' ? 'Ingresos' : 'Gastos'} ${
                    comparacionMensual.diferencia > 0 ? 'subieron' : 'bajaron'
                  } ${formatChileanPesos(
                    Math.abs(comparacionMensual.diferencia)
                  )} (${comparacionMensual.diferencia > 0 ? '+' : '-'}${new Intl.NumberFormat(
                    'es-CL',
                    { maximumFractionDigits: 1 }
                  ).format(
                    Math.abs(
                      (comparacionMensual.diferencia /
                        comparacionMensual.totalAnterior) *
                        100
                    )
                  )}%)`}
            </Text>
          )}
        </View>
      ) : null}

      <View style={{ height: ALTO }} onLayout={(e: LayoutChangeEvent) => setAncho(e.nativeEvent.layout.width)}>
        {ancho > 0 ? (
          <Svg width={ancho} height={ALTO}>
            {ticks.map((t) => (
              <Line
                key={`g${t}`}
                x1={MARGEN.izq}
                x2={ancho - MARGEN.der}
                y1={yDe(t)}
                y2={yDe(t)}
                stroke={colores.grilla}
                strokeWidth={t === 0 ? 1.5 : 1}
                strokeDasharray={t === 0 ? undefined : '4 4'}
              />
            ))}
            {ticks.map((t) => (
              <SvgText
                key={`t${t}`}
                x={MARGEN.izq - 8}
                y={yDe(t) + 4}
                fontSize={11}
                fill={colores.secundario}
                textAnchor="end"
              >
                {formatCorto(t)}
              </SvgText>
            ))}
            {[...DIAS_CON_ETIQUETA, diasDelMes].map((d) => (
              <SvgText
                key={`x${d}`}
                x={xDe(d)}
                y={ALTO - 8}
                fontSize={11}
                fill={colores.secundario}
                textAnchor="middle"
              >
                {String(d)}
              </SvgText>
            ))}
            {tooltip ? (
              <Line
                x1={xDe(tooltip.dia)}
                x2={xDe(tooltip.dia)}
                y1={MARGEN.arriba}
                y2={MARGEN.arriba + altoPlot}
                stroke={colores.secundario}
                strokeWidth={1}
              />
            ) : null}
            {puntos.length > 1 ? (
              <Polyline
                points={puntos.map((p) => `${xDe(p.dia)},${yDe(p.valor)}`).join(' ')}
                fill="none"
                stroke={colores.linea}
                strokeWidth={2}
                strokeLinejoin="round"
              />
            ) : null}
            {puntos.map((p, i) => (
              <Circle
                key={p.fecha}
                cx={xDe(p.dia)}
                cy={yDe(p.valor)}
                r={seleccion === i ? 6 : 3}
                fill={colorValor(p.valor)}
                stroke={seleccion === i ? colores.fondoTooltip : 'none'}
                strokeWidth={2}
              />
            ))}
          </Svg>
        ) : null}

        {tooltip ? (
          <View
            pointerEvents="none"
            style={[
              styles.tooltip,
              {
                left: tooltipX,
                width: anchoTooltip,
                backgroundColor: colores.fondoTooltip,
                borderColor: colores.bordeTooltip,
              },
            ]}
          >
            <Text style={[styles.tooltipFecha, { color: colores.secundario }]}>{etiquetaDia(tooltip)}</Text>
            <Text style={[styles.tooltipValor, { color: colorValor(tooltip.valor) }]}>
              {formatChileanPesos(tooltip.valor)}
            </Text>
            {tooltip.neto !== 0 ? (
              <Text style={[styles.tooltipNeto, { color: colorValor(tooltip.neto) }]}>
                {textoDelDia(tooltip.neto)}
              </Text>
            ) : (
              <Text style={[styles.tooltipNeto, { color: colores.secundario }]}>Sin movimientos</Text>
            )}
          </View>
        ) : null}

        <View
          style={StyleSheet.absoluteFill}
          onStartShouldSetResponder={() => true}
          onMoveShouldSetResponder={() => true}
          onResponderTerminationRequest={() => false}
          onResponderGrant={(e: GestureResponderEvent) => elegirPorX(e.nativeEvent.locationX)}
          onResponderMove={(e: GestureResponderEvent) => elegirPorX(e.nativeEvent.locationX)}
          {...eventosHover}
        />
      </View>
    </View>
  );
}

const styles = StyleSheet.create({
  cabecera: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    marginBottom: 8,
  },
  flecha: {
    paddingHorizontal: 14,
    paddingVertical: 4,
  },
  flechaInactiva: {
    opacity: 0.3,
  },
  flechaTexto: {
    fontSize: 24,
    fontWeight: '600',
  },
  mes: {
    fontSize: 15,
    fontWeight: '600',
  },
  resumen: {
    marginBottom: 8,
  },
  resumenEtiqueta: {
    fontSize: 12,
  },
  resumenValor: {
    fontSize: 22,
    fontWeight: '700',
  },
  comparacion: {
    marginBottom: 8,
  },
  comparacionPeriodo: {
    fontSize: 12,
    fontWeight: '600',
  },
  comparacionAnterior: {
    fontSize: 12,
    marginTop: 2,
  },
  comparacionCambio: {
    fontSize: 13,
    fontWeight: '600',
    marginTop: 2,
  },
  tooltip: {
    position: 'absolute',
    top: 0,
    borderWidth: 1,
    borderRadius: 8,
    paddingHorizontal: 8,
    paddingVertical: 6,
  },
  tooltipFecha: {
    fontSize: 11,
  },
  tooltipValor: {
    fontSize: 14,
    fontWeight: '700',
  },
  tooltipNeto: {
    fontSize: 11,
  },
});
