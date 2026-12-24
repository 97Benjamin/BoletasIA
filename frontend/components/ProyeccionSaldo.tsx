import { useEffect, useMemo, useState } from 'react';
import {
  ActivityIndicator,
  StyleSheet,
  TouchableOpacity,
  View,
} from 'react-native';
import type { CuentaGrafico } from '@/components/GraficoEstadoResultado';
import type { MovimientoDesglose } from '@/components/GraficoGastosPorGrupo';
import { Text } from '@/components/Themed';
import { supabase } from '@/src/services/supabase';
import { usePulsoDatos } from '@/src/utils/cambios';
import { formatChileanPesos } from '@/src/utils/currency';
import { calcularPromediosGastos } from '@/src/utils/promedios-gastos';
import {
  fechaPagoDespuesDelCorte,
  periodoFacturacionDeMes,
} from '@/src/utils/facturacion-tarjeta';

type Recurrente = {
  tipo: 'ingreso' | 'gasto';
  nombre: string;
  monto: number;
  frecuencia: string;
  diaDelMes: number | null;
  cuentaId: string | null;
  ultimoPeriodo: string | null;
  fechaInicio: string | null;
  cantidadCuotas: number | null;
  creditoConsumoId: number | null;
};

type CreditoConsumo = {
  id: string;
  cuentaId: string;
  valorCuota: number;
  numeroCuotas: number;
  fechaPrimerPago: string;
  ultimoPeriodo: string | null;
  nombre: string;
};

type MovimientoProyectado = {
  fecha: string;
  tipo: 'ingreso' | 'gasto';
  nombre: string;
  monto: number;
  cuentaTipo: string;
  vencido: boolean;
};

type PagoTarjetaProyectado = {
  cuentaId: string;
  inicio: string;
  fin: string;
  fechaPago: Date;
};

type Props = {
  userId: string;
  cuentas: CuentaGrafico[];
  movimientosHistoricos: MovimientoDesglose[];
  colorScheme: 'light' | 'dark';
};

const DIAS_PROYECCION = 28;

function pad2(value: number) {
  return String(value).padStart(2, '0');
}

function fechaIso(fecha: Date) {
  return `${fecha.getFullYear()}-${pad2(fecha.getMonth() + 1)}-${pad2(fecha.getDate())}`;
}

function numeroDesdeDato(value: unknown) {
  if (typeof value === 'number' && Number.isFinite(value)) return value;
  if (typeof value === 'string' && value.trim() && Number.isFinite(Number(value))) {
    return Number(value);
  }
  return null;
}

function desdeIso(value: string) {
  const [anio, mes, dia] = value.slice(0, 10).split('-').map(Number);
  if (!anio || !mes || !dia) return null;
  const fecha = new Date(anio, mes - 1, dia);
  return fecha.getFullYear() === anio &&
    fecha.getMonth() === mes - 1 &&
    fecha.getDate() === dia
    ? fecha
    : null;
}

function sumarDias(fecha: Date, dias: number) {
  return new Date(fecha.getFullYear(), fecha.getMonth(), fecha.getDate() + dias);
}

function fechaMensual(anio: number, mes: number, dia: number) {
  const inicioMes = new Date(anio, mes, 1);
  const ultimoDia = new Date(anio, mes + 1, 0).getDate();
  return new Date(inicioMes.getFullYear(), inicioMes.getMonth(), Math.min(dia, ultimoDia));
}

function pagosTarjetaEnProyeccion(
  cuentas: CuentaGrafico[],
  hoy: Date,
  fin: Date
): PagoTarjetaProyectado[] {
  const hoyIso = fechaIso(hoy);
  const finIso = fechaIso(fin);
  const pagos: PagoTarjetaProyectado[] = [];
  for (const cuenta of cuentas) {
    if (
      cuenta.tipo !== 'credito' ||
      !Number.isInteger(cuenta.diaCorte) ||
      !Number.isInteger(cuenta.diaPago) ||
      cuenta.diaCorte === null ||
      cuenta.diaCorte === undefined ||
      cuenta.diaPago === null ||
      cuenta.diaPago === undefined
    ) {
      continue;
    }
    for (let desplazamiento = -2; desplazamiento <= 2; desplazamiento += 1) {
      const mes = hoy.getMonth() + desplazamiento;
      const anio = hoy.getFullYear() + Math.floor(mes / 12);
      const mesNormalizado = ((mes % 12) + 12) % 12;
      const periodo = periodoFacturacionDeMes(anio, mesNormalizado, cuenta.diaCorte);
      const fechaPago = fechaPagoDespuesDelCorte(periodo.corte, cuenta.diaPago);
      const fechaPagoIso = fechaIso(fechaPago);
      if (fechaPagoIso < hoyIso || fechaPagoIso > finIso) continue;
      pagos.push({
        cuentaId: cuenta.id,
        inicio: periodo.inicio,
        fin: periodo.fin,
        fechaPago,
      });
    }
  }
  return pagos;
}

function diferenciaMeses(inicio: string, fin: string) {
  const [anioInicio, mesInicio] = inicio.slice(0, 7).split('-').map(Number);
  const [anioFin, mesFin] = fin.slice(0, 7).split('-').map(Number);
  if (!anioInicio || !mesInicio || !anioFin || !mesFin) return null;
  return (anioFin - anioInicio) * 12 + mesFin - mesInicio;
}

function cuotasPagadasCredito(
  fechaPrimerPago: string,
  numeroCuotas: number,
  ultimoPeriodo: string | null
) {
  if (!ultimoPeriodo) return 0;
  const meses = diferenciaMeses(fechaPrimerPago, ultimoPeriodo);
  return meses === null || meses < 0
    ? 0
    : Math.min(meses + 1, numeroCuotas);
}

function parsearRecurrente(row: Record<string, unknown>): Recurrente | null {
  const tipo = row.tipo;
  const nombre = row.nombre;
  const monto = Number(row.monto);
  const cuentaId = row.cuenta_id;
  if (
    (tipo !== 'ingreso' && tipo !== 'gasto') ||
    typeof nombre !== 'string' ||
    !nombre.trim() ||
    !Number.isFinite(monto) ||
    monto <= 0 ||
    (typeof cuentaId !== 'number' && typeof cuentaId !== 'string' && cuentaId !== null)
  ) {
    return null;
  }
  const numero = (value: unknown) => {
    if (typeof value === 'number' && Number.isFinite(value)) return value;
    if (typeof value === 'string' && value.trim() && Number.isFinite(Number(value))) {
      return Number(value);
    }
    return null;
  };
  const texto = (value: unknown) =>
    typeof value === 'string' && value.trim() ? value.trim() : null;

  return {
    tipo,
    nombre: nombre.trim(),
    monto,
    frecuencia: texto(row.frecuencia) ?? '',
    diaDelMes: numero(row.dia_del_mes),
    cuentaId: cuentaId === null ? null : String(cuentaId),
    ultimoPeriodo: texto(row.ultimo_periodo),
    fechaInicio: texto(row.fecha_inicio),
    cantidadCuotas: numero(row.cantidad_cuotas),
    creditoConsumoId: numero(row.credito_consumo_id),
  };
}

function parsearCreditoConsumo(
  row: Record<string, unknown>
): Omit<CreditoConsumo, 'ultimoPeriodo' | 'nombre'> | null {
  const numero = (value: unknown) => {
    if (typeof value === 'number' && Number.isFinite(value)) return value;
    if (typeof value === 'string' && value.trim() && Number.isFinite(Number(value))) {
      return Number(value);
    }
    return null;
  };
  const id = numero(row.id);
  const cuentaId = numero(row.cuenta_id);
  const valorCuota = numero(row.valor_cuota);
  const numeroCuotas = numero(row.numero_cuotas);
  const fechaPrimerPago = row.fecha_primer_pago;
  if (
    id === null ||
    cuentaId === null ||
    valorCuota === null ||
    valorCuota <= 0 ||
    numeroCuotas === null ||
    numeroCuotas <= 0 ||
    typeof fechaPrimerPago !== 'string' ||
    desdeIso(fechaPrimerPago) === null
  ) {
    return null;
  }
  return {
    id: String(id),
    cuentaId: String(cuentaId),
    valorCuota,
    numeroCuotas,
    fechaPrimerPago,
  };
}

function crearMovimientos(
  recurrentes: Recurrente[],
  creditos: CreditoConsumo[],
  cuentasIncluidas: Map<string, CuentaGrafico>,
  hoy: Date,
  fin: Date
) {
  const hoyIso = fechaIso(hoy);
  const finIso = fechaIso(fin);
  const movimientos: MovimientoProyectado[] = [];
  const agregarMovimiento = (
    fechaProgramada: Date,
    tipo: 'ingreso' | 'gasto',
    nombre: string,
    monto: number,
    cuentaId: string
  ) => {
    const fechaProgramadaIso = fechaIso(fechaProgramada);
    const vencido = fechaProgramadaIso < hoyIso;
    const fecha = vencido ? hoyIso : fechaProgramadaIso;
    const cuenta = cuentasIncluidas.get(cuentaId);
    if (fecha > finIso || !cuenta) return;
    movimientos.push({
      fecha,
      tipo,
      nombre,
      monto,
      cuentaTipo: cuenta.tipo ?? '',
      vencido,
    });
  };

  for (const recurrente of recurrentes) {
    if (
      recurrente.frecuencia !== 'mensual' ||
      recurrente.creditoConsumoId !== null ||
      recurrente.cuentaId === null ||
      !cuentasIncluidas.has(recurrente.cuentaId)
    ) {
      continue;
    }

    if (recurrente.fechaInicio && recurrente.cantidadCuotas !== null) {
      const inicio = recurrente.fechaInicio
        ? desdeIso(recurrente.fechaInicio)
        : null;
      const cantidad = recurrente.cantidadCuotas;
      if (!inicio || cantidad === null || cantidad <= 0) continue;

      const cuotasPagadas = cuotasPagadasCredito(
        recurrente.fechaInicio,
        cantidad,
        recurrente.ultimoPeriodo
      );
      for (let numeroCuota = cuotasPagadas + 1; numeroCuota <= cantidad; numeroCuota += 1) {
        const fecha = fechaMensual(
          inicio.getFullYear(),
          inicio.getMonth() + numeroCuota - 1,
          inicio.getDate()
        );
        agregarMovimiento(
          fecha,
          recurrente.tipo,
          recurrente.nombre,
          recurrente.monto,
          recurrente.cuentaId
        );
      }
      continue;
    }

    const dia = Math.max(1, Math.min(31, recurrente.diaDelMes ?? 1));
    const primerMes = new Date(hoy.getFullYear(), hoy.getMonth(), 1);
    const ultimoMes = new Date(fin.getFullYear(), fin.getMonth(), 1);
    const primerPeriodo = `${fechaIso(primerMes).slice(0, 7)}-01`;
    const fechaInicio = recurrente.fechaInicio
      ? desdeIso(recurrente.fechaInicio)
      : null;
    for (
      let mes = new Date(primerMes);
      mes <= ultimoMes;
      mes = new Date(mes.getFullYear(), mes.getMonth() + 1, 1)
    ) {
      const periodo = `${fechaIso(mes).slice(0, 7)}-01`;
      if (
        (recurrente.ultimoPeriodo !== null &&
          periodo <= recurrente.ultimoPeriodo.slice(0, 7) + '-01') ||
        (fechaInicio !== null && periodo < `${fechaIso(fechaInicio).slice(0, 7)}-01`)
      ) {
        continue;
      }
      const fecha = fechaMensual(mes.getFullYear(), mes.getMonth(), dia);
      if (fechaInicio !== null && fecha < fechaInicio) continue;
      if (periodo < primerPeriodo) continue;
      agregarMovimiento(
        fecha,
        recurrente.tipo,
        recurrente.nombre,
        recurrente.monto,
        recurrente.cuentaId
      );
    }
  }

  for (const credito of creditos) {
    if (!cuentasIncluidas.has(credito.cuentaId)) continue;
    const inicio = desdeIso(credito.fechaPrimerPago);
    if (!inicio) continue;
    const cuotasPagadas = cuotasPagadasCredito(
      credito.fechaPrimerPago,
      credito.numeroCuotas,
      credito.ultimoPeriodo
    );
    for (let numeroCuota = cuotasPagadas + 1; numeroCuota <= credito.numeroCuotas; numeroCuota += 1) {
      const fecha = fechaMensual(
        inicio.getFullYear(),
        inicio.getMonth() + numeroCuota - 1,
        inicio.getDate()
      );
      agregarMovimiento(
        fecha,
        'gasto',
        `${credito.nombre} · cuota ${numeroCuota}/${credito.numeroCuotas}`,
        credito.valorCuota,
        credito.cuentaId
      );
    }
  }

  return movimientos.sort((a, b) => a.fecha.localeCompare(b.fecha));
}

function etiquetaFecha(fecha: string, hoy: string, vencido: boolean) {
  if (vencido) return 'Vencido';
  if (fecha === hoy) return 'Hoy';
  const date = desdeIso(fecha);
  return date
    ? date.toLocaleDateString('es-CL', { day: 'numeric', month: 'short' })
    : fecha;
}

export default function ProyeccionSaldo({
  userId,
  cuentas,
  movimientosHistoricos,
  colorScheme,
}: Props) {
  const pulsoDatos = usePulsoDatos();
  const [recurrentes, setRecurrentes] = useState<Recurrente[]>([]);
  const [creditos, setCreditos] = useState<CreditoConsumo[]>([]);
  const [pagosTarjeta, setPagosTarjeta] = useState<MovimientoProyectado[]>([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState('');
  const [reloadKey, setReloadKey] = useState(0);
  const [descontarPromedios, setDescontarPromedios] = useState(false);

  useEffect(() => {
    let isMounted = true;
    setLoading(true);
    setError('');

    async function cargarRecurrentes() {
      try {
        const ahora = new Date();
        const hoyCarga = new Date(
          ahora.getFullYear(),
          ahora.getMonth(),
          ahora.getDate()
        );
        const finCarga = sumarDias(hoyCarga, DIAS_PROYECCION);
        const pagosCandidatos = pagosTarjetaEnProyeccion(
          cuentas,
          hoyCarga,
          finCarga
        );
        const accountIds = [
          ...new Set(
            pagosCandidatos
              .map((pago) => Number(pago.cuentaId))
              .filter((id) => Number.isSafeInteger(id) && id > 0)
          ),
        ];
        const fechaInicioGastos = pagosCandidatos
          .map((pago) => pago.inicio)
          .sort()[0];
        const fechaFinConsulta = pagosCandidatos
          .map((pago) => fechaIso(pago.fechaPago))
          .sort()
          .slice(-1)[0];
        const gastosTarjetaQuery =
          accountIds.length > 0 && fechaInicioGastos && fechaFinConsulta
            ? supabase
                .from('transacciones')
                .select('cuenta_id, fecha, total, tipo')
                .eq('user_id', userId)
                .in('cuenta_id', accountIds)
                .in('tipo', ['gasto', 'ingreso'])
                .gte('fecha', fechaInicioGastos)
                .lte('fecha', fechaFinConsulta)
            : Promise.resolve({ data: [], error: null });
        const [recurrentesResult, creditosResult, gastosTarjetaResult] = await Promise.all([
          supabase
            .from('recurrentes')
            .select(
              'tipo, nombre, monto, frecuencia, dia_del_mes, cuenta_id, ultimo_periodo, fecha_inicio, cantidad_cuotas, credito_consumo_id'
            )
            .eq('user_id', userId)
            .eq('activo', true),
          supabase
            .from('creditos_consumo')
            .select('id, cuenta_id, valor_cuota, numero_cuotas, fecha_primer_pago')
            .eq('user_id', userId),
          gastosTarjetaQuery,
        ]);
        if (recurrentesResult.error) throw recurrentesResult.error;
        if (creditosResult.error) throw creditosResult.error;
        if (gastosTarjetaResult.error) throw gastosTarjetaResult.error;
        if (!isMounted) return;
        setRecurrentes(
          (recurrentesResult.data ?? []).flatMap((row) => {
            const recurrente = parsearRecurrente(row as Record<string, unknown>);
            return recurrente ? [recurrente] : [];
          })
        );
        const creditosBase = (creditosResult.data ?? []).flatMap((row) => {
          const credito = parsearCreditoConsumo(row as Record<string, unknown>);
          return credito ? [credito] : [];
        });
        const creditIds = creditosBase.map((credito) => Number(credito.id));
        const recurrentesCreditoResult =
          creditIds.length > 0
            ? await supabase
                .from('recurrentes')
                .select('credito_consumo_id, ultimo_periodo, nombre')
                .eq('user_id', userId)
                .in('credito_consumo_id', creditIds)
            : { data: [], error: null };
        if (recurrentesCreditoResult.error) {
          throw recurrentesCreditoResult.error;
        }
        if (!isMounted) return;
        const detallesCredito = new Map(
          (recurrentesCreditoResult.data ?? []).flatMap((row) => {
            const record = row as Record<string, unknown>;
            const id = Number(record.credito_consumo_id);
            if (!Number.isFinite(id) || id <= 0) return [];
            return [[
              String(id),
              {
                ultimoPeriodo:
                  typeof record.ultimo_periodo === 'string'
                    ? record.ultimo_periodo
                    : null,
                nombre:
                  typeof record.nombre === 'string' && record.nombre.trim()
                    ? record.nombre.trim()
                    : 'Cuota crédito de consumo',
              },
            ] as const];
          })
        );
        setCreditos(
          creditosBase.map((credito) => {
            const detalle = detallesCredito.get(credito.id);
            return {
              ...credito,
              ultimoPeriodo: detalle?.ultimoPeriodo ?? null,
              nombre: detalle?.nombre ?? 'Cuota crédito de consumo',
            };
          })
        );
        const gastosTarjeta = (gastosTarjetaResult.data ?? []).flatMap((row) => {
          const record = row as Record<string, unknown>;
          const cuentaId = numeroDesdeDato(record.cuenta_id);
          const fecha = typeof record.fecha === 'string' ? record.fecha.slice(0, 10) : null;
          const monto = numeroDesdeDato(record.total);
          return cuentaId !== null &&
            fecha &&
            monto !== null &&
            (record.tipo === 'gasto' || record.tipo === 'ingreso')
            ? [{ cuentaId: String(cuentaId), fecha, monto, tipo: record.tipo }]
            : [];
        });
        const pagosProyectados = pagosCandidatos.flatMap((pago) => {
          const cuenta = cuentas.find((item) => item.id === pago.cuentaId);
          const montoFacturado = gastosTarjeta.reduce((total, movimiento) =>
            movimiento.cuentaId === pago.cuentaId &&
            movimiento.tipo === 'gasto' &&
            movimiento.fecha > pago.inicio &&
            movimiento.fecha <= pago.fin
              ? total + movimiento.monto
              : total, 0
          );
          const montoAbonado = gastosTarjeta.reduce((total, movimiento) =>
            movimiento.cuentaId === pago.cuentaId &&
            movimiento.tipo === 'ingreso' &&
            movimiento.fecha > pago.fin &&
            movimiento.fecha <= fechaIso(pago.fechaPago)
              ? total + movimiento.monto
              : total, 0
          );
          const monto = Math.max(0, montoFacturado - montoAbonado);
          if (monto <= 0 || !cuenta) return [];
          return [
            {
              fecha: fechaIso(pago.fechaPago),
              tipo: 'gasto' as const,
              nombre: `Pago tarjeta de crédito · ${cuenta.banco || cuenta.nombre || 'Tarjeta'}`,
              monto,
              cuentaTipo: 'credito',
              vencido: false,
            },
          ];
        });
        setPagosTarjeta(pagosProyectados);
      } catch (loadError: unknown) {
        if (isMounted) {
          setRecurrentes([]);
          setCreditos([]);
          setPagosTarjeta([]);
          setError(
            `No se pudieron cargar las recurrencias, cuotas o pagos de tarjetas: ${
              loadError instanceof Error ? loadError.message : 'Error desconocido'
            }`
          );
        }
      } finally {
        if (isMounted) setLoading(false);
      }
    }

    void cargarRecurrentes();
    return () => {
      isMounted = false;
    };
  }, [userId, pulsoDatos, reloadKey, cuentas]);

  const hoy = useMemo(() => {
    const ahora = new Date();
    return new Date(ahora.getFullYear(), ahora.getMonth(), ahora.getDate());
  }, [pulsoDatos, reloadKey]);
  const fin = useMemo(() => sumarDias(hoy, DIAS_PROYECCION), [hoy]);
  const promediosSemanales = useMemo(
    () =>
      calcularPromediosGastos(
        movimientosHistoricos,
        'categoria',
        'semanal'
      ),
    [movimientosHistoricos]
  );
  const gastosPromedioSemanal = useMemo(() => {
    if (!descontarPromedios) return [];
    const categorias = ['alimentos', 'transporte'];
    const promedios = categorias.flatMap((categoriaNombre) => {
      const grupo = promediosSemanales.find(
        (item) => item.nombre.trim().toLocaleLowerCase('es-CL') === categoriaNombre
      );
      return grupo && grupo.promedio > 0
        ? [{ nombre: grupo.nombre, monto: grupo.promedio }]
        : [];
    });
    return Array.from({ length: 4 }, (_, semana) =>
      promedios.map((grupo) => ({
        fecha: fechaIso(sumarDias(hoy, (semana + 1) * 7)),
        tipo: 'gasto' as const,
        nombre: `${grupo.nombre} · promedio semanal`,
        monto: grupo.monto,
        cuentaTipo: 'promedio',
        vencido: false,
      }))
    ).flat();
  }, [descontarPromedios, promediosSemanales, hoy]);

  const cuentasIncluidas = useMemo(
    () =>
      new Map(
        cuentas
          .filter(
            (cuenta) => cuenta.tipo === 'efectivo' || cuenta.tipo === 'debito'
          )
          .map((cuenta) => [cuenta.id, cuenta])
      ),
    [cuentas]
  );
  const movimientos = useMemo(
    () =>
      [
        ...crearMovimientos(recurrentes, creditos, cuentasIncluidas, hoy, fin),
        ...pagosTarjeta,
        ...gastosPromedioSemanal,
      ]
        .sort((a, b) => a.fecha.localeCompare(b.fecha)),
    [recurrentes, creditos, cuentasIncluidas, hoy, fin, pagosTarjeta, gastosPromedioSemanal]
  );
  const cuentasConSaldo = [...cuentasIncluidas.values()].filter(
    (cuenta) => cuenta.saldo !== null
  );
  const saldoActual = cuentasConSaldo.reduce(
    (total, cuenta) => total + (cuenta.saldo ?? 0),
    0
  );
  const cuentasSinSaldo = cuentasIncluidas.size - cuentasConSaldo.length;
  const sumaHasta = (fecha: string) =>
    movimientos.reduce(
      (total, movimiento) =>
        movimiento.fecha <= fecha
          ? total + (movimiento.tipo === 'ingreso' ? movimiento.monto : -movimiento.monto)
          : total,
      0
    );
  const fechasPuntos = [0, 7, 14, 21, 28].map((dia) =>
    fechaIso(sumarDias(hoy, dia))
  );
  const puntos = fechasPuntos.map((fecha, indice) => ({
    fecha,
    etiqueta: indice === 0 ? 'Hoy' : `Semana ${indice}`,
    saldo: saldoActual + sumaHasta(fecha),
  }));
  const saldoFinal = puntos[puntos.length - 1]?.saldo ?? saldoActual;
  const saldoMinimo = Array.from({ length: DIAS_PROYECCION + 1 }, (_, dia) =>
    saldoActual + sumaHasta(fechaIso(sumarDias(hoy, dia)))
  ).reduce((minimo, saldo) => Math.min(minimo, saldo), saldoActual);
  const ingresos = movimientos
    .filter((movimiento) => movimiento.tipo === 'ingreso')
    .reduce((total, movimiento) => total + movimiento.monto, 0);
  const gastos = movimientos
    .filter((movimiento) => movimiento.tipo === 'gasto')
    .reduce((total, movimiento) => total + movimiento.monto, 0);
  const saldoMaximo = Math.max(1, ...puntos.map((punto) => Math.abs(punto.saldo)));
  const hoyIso = fechaIso(hoy);
  const estiloSecundario = {
    color: colorScheme === 'dark' ? '#9ca3af' : '#6b7280',
  };

  return (
    <View style={styles.contenido}>
      {loading ? (
        <View style={styles.estado}>
          <ActivityIndicator color={colorScheme === 'dark' ? '#93c5fd' : '#2563eb'} />
          <Text style={[styles.textoSecundario, estiloSecundario]}>
            Calculando próximas 4 semanas...
          </Text>
        </View>
      ) : error ? (
        <View style={styles.estado}>
          <Text style={styles.error}>{error}</Text>
          <TouchableOpacity
            accessibilityRole="button"
            onPress={() => setReloadKey((key) => key + 1)}
            style={styles.botonReintentar}
          >
            <Text style={styles.textoBoton}>Reintentar</Text>
          </TouchableOpacity>
        </View>
      ) : cuentasIncluidas.size === 0 ? (
        <Text style={[styles.textoSecundario, estiloSecundario]}>
          Agrega una cuenta de efectivo o débito para calcular la proyección.
        </Text>
      ) : cuentasConSaldo.length === 0 ? (
        <Text style={[styles.aviso, estiloSecundario]}>
          Registra el saldo actual de al menos una cuenta de efectivo o débito para estimar la
          proyección.
        </Text>
      ) : (
        <>
          <Text style={[styles.textoSecundario, estiloSecundario]}>
            Estimación para los próximos 28 días, basada en saldos, recurrencias y pagos de tarjetas.
          </Text>
          <TouchableOpacity
            accessibilityRole="switch"
            accessibilityState={{ checked: descontarPromedios }}
            onPress={() => setDescontarPromedios((activo) => !activo)}
            style={[
              styles.opcionPromedios,
              {
                backgroundColor: colorScheme === 'dark' ? '#111827' : '#f9fafb',
                borderColor: colorScheme === 'dark' ? '#374151' : '#e5e7eb',
              },
            ]}
          >
            <View
              style={[
                styles.checkbox,
                {
                  backgroundColor: descontarPromedios ? '#4f46e5' : 'transparent',
                  borderColor: descontarPromedios ? '#4f46e5' : estiloSecundario.color,
                },
              ]}
            >
              {descontarPromedios ? (
                <Text style={styles.checkboxMarca}>✓</Text>
              ) : null}
            </View>
            <View style={styles.detalleOpcion}>
              <Text style={styles.nombreOpcion}>
                Descontar promedios semanales
              </Text>
              <Text style={[styles.textoSecundario, estiloSecundario]}>
                Alimentos {formatChileanPesos(
                  promediosSemanales.find(
                    (grupo) =>
                      grupo.nombre.trim().toLocaleLowerCase('es-CL') === 'alimentos'
                  )?.promedio ?? 0
                )}{' '}
                · Transporte{' '}
                {formatChileanPesos(
                  promediosSemanales.find(
                    (grupo) =>
                      grupo.nombre.trim().toLocaleLowerCase('es-CL') === 'transporte'
                  )?.promedio ?? 0
                )}{' '}
                por semana
              </Text>
            </View>
          </TouchableOpacity>
          <View style={styles.resumen}>
            <View style={styles.indicador}>
              <Text style={[styles.etiqueta, estiloSecundario]}>
                {cuentasSinSaldo > 0 ? 'Saldo conocido hoy' : 'Saldo actual'}
              </Text>
              <Text style={styles.valor}>{formatChileanPesos(saldoActual)}</Text>
            </View>
            <View style={styles.indicador}>
              <Text style={[styles.etiqueta, estiloSecundario]}>
                {cuentasSinSaldo > 0 ? 'Saldo conocido en 4 semanas' : 'En 4 semanas'}
              </Text>
              <Text style={[styles.valor, saldoFinal < 0 && styles.valorNegativo]}>
                {formatChileanPesos(saldoFinal)}
              </Text>
            </View>
            <View style={styles.indicador}>
              <Text style={[styles.etiqueta, estiloSecundario]}>Mínimo estimado</Text>
              <Text style={[styles.valor, saldoMinimo < 0 && styles.valorNegativo]}>
                {formatChileanPesos(saldoMinimo)}
              </Text>
            </View>
          </View>

          <Text style={styles.subtitulo}>Evolución estimada</Text>
          {puntos.map((punto) => {
            const ancho = Math.max(3, (Math.abs(punto.saldo) / saldoMaximo) * 100);
            return (
              <View key={punto.fecha} style={styles.filaProyeccion}>
                <Text style={[styles.etiquetaSemana, estiloSecundario]}>
                  {punto.etiqueta}
                </Text>
                <View style={styles.fondoBarra}>
                  <View
                    style={[
                      styles.barra,
                      {
                        width: `${ancho}%`,
                        backgroundColor: punto.saldo < 0 ? '#dc2626' : '#2563eb',
                      },
                    ]}
                  />
                </View>
                <Text style={[styles.valorSemana, punto.saldo < 0 && styles.valorNegativo]}>
                  {formatChileanPesos(punto.saldo)}
                </Text>
              </View>
            );
          })}

          <View style={styles.totales}>
            <Text style={styles.textoTotal}>
              Ingresos previstos: {formatChileanPesos(ingresos)}
            </Text>
            <Text style={styles.textoTotal}>
              Gastos previstos: {formatChileanPesos(gastos)}
            </Text>
          </View>

          <Text style={styles.subtitulo}>Próximos movimientos</Text>
          {movimientos.length === 0 ? (
            <Text style={[styles.textoSecundario, estiloSecundario]}>
              No hay movimientos recurrentes ni pagos de tarjetas dentro de este período.
            </Text>
          ) : (
            movimientos.slice(0, 8).map((movimiento, indice) => (
              <View
                key={`${movimiento.fecha}-${movimiento.nombre}-${indice}`}
                style={styles.filaMovimiento}
              >
                <View style={styles.detalleMovimiento}>
                  <Text style={styles.nombreMovimiento} numberOfLines={1}>
                    {movimiento.nombre}
                  </Text>
                  <Text style={[styles.textoSecundario, estiloSecundario]}>
                    {etiquetaFecha(movimiento.fecha, hoyIso, movimiento.vencido)} ·{' '}
                    {movimiento.cuentaTipo === 'credito'
                      ? 'Pago de tarjeta'
                      : movimiento.cuentaTipo === 'promedio'
                        ? 'Promedio semanal'
                      : movimiento.cuentaTipo === 'debito'
                        ? 'Débito'
                        : 'Efectivo'}
                  </Text>
                </View>
                <Text
                  style={[
                    styles.montoMovimiento,
                    movimiento.tipo === 'ingreso' ? styles.ingreso : styles.egreso,
                  ]}
                >
                  {movimiento.tipo === 'ingreso' ? '+' : '−'}
                  {formatChileanPesos(movimiento.monto)}
                </Text>
              </View>
            ))
          )}
          {movimientos.length > 8 ? (
            <Text style={[styles.textoSecundario, estiloSecundario]}>
              Y {movimientos.length - 8} movimientos más en el período.
            </Text>
          ) : null}
          {cuentasSinSaldo > 0 ? (
            <Text style={[styles.aviso, estiloSecundario]}>
              No se incluyeron {cuentasSinSaldo}{' '}
              {cuentasSinSaldo === 1 ? 'cuenta sin saldo registrado' : 'cuentas sin saldo registrado'}.
            </Text>
          ) : null}
          <Text style={[styles.aviso, estiloSecundario]}>
            El saldo inicial solo suma efectivo y débito. La proyección incluye recurrencias
            mensuales, cuotas de créditos de consumo y pagos de facturación de tarjetas que vencen
            dentro del período; excluye ahorro. Los promedios semanales de alimentos y transporte
            son opcionales.
          </Text>
          <Text style={[styles.aviso, estiloSecundario]}>
            Para proyectar un pago de tarjeta, configura sus días de corte y de pago. El vencimiento
            del pago no se desplaza por fines de semana.
          </Text>
        </>
      )}
    </View>
  );
}

const styles = StyleSheet.create({
  contenido: {
    gap: 12,
  },
  estado: {
    alignItems: 'center',
    gap: 10,
    paddingVertical: 12,
  },
  textoSecundario: {
    fontSize: 13,
  },
  error: {
    color: '#dc2626',
    fontSize: 14,
    textAlign: 'center',
  },
  botonReintentar: {
    backgroundColor: '#2563eb',
    borderRadius: 8,
    paddingHorizontal: 14,
    paddingVertical: 8,
  },
  textoBoton: {
    color: '#ffffff',
    fontSize: 14,
    fontWeight: '600',
  },
  resumen: {
    flexDirection: 'row',
    flexWrap: 'wrap',
    gap: 10,
  },
  opcionPromedios: {
    alignItems: 'center',
    borderRadius: 10,
    borderWidth: StyleSheet.hairlineWidth,
    flexDirection: 'row',
    gap: 10,
    padding: 10,
  },
  checkbox: {
    alignItems: 'center',
    borderRadius: 4,
    borderWidth: 1.5,
    height: 20,
    justifyContent: 'center',
    width: 20,
  },
  checkboxMarca: {
    color: '#ffffff',
    fontSize: 14,
    fontWeight: '700',
    lineHeight: 17,
  },
  detalleOpcion: {
    flex: 1,
    gap: 3,
  },
  nombreOpcion: {
    fontSize: 14,
    fontWeight: '600',
  },
  indicador: {
    backgroundColor: 'rgba(107, 114, 128, 0.1)',
    borderRadius: 10,
    flexGrow: 1,
    minWidth: 105,
    padding: 10,
  },
  etiqueta: {
    fontSize: 12,
  },
  valor: {
    fontSize: 16,
    fontWeight: '700',
    marginTop: 4,
  },
  valorNegativo: {
    color: '#dc2626',
  },
  subtitulo: {
    fontSize: 15,
    fontWeight: '700',
    marginTop: 4,
  },
  filaProyeccion: {
    alignItems: 'center',
    flexDirection: 'row',
    gap: 8,
  },
  etiquetaSemana: {
    fontSize: 12,
    width: 58,
  },
  fondoBarra: {
    backgroundColor: 'rgba(107, 114, 128, 0.12)',
    borderRadius: 5,
    flex: 1,
    height: 9,
    overflow: 'hidden',
  },
  barra: {
    borderRadius: 5,
    height: '100%',
  },
  valorSemana: {
    fontSize: 12,
    fontWeight: '600',
    textAlign: 'right',
    width: 100,
  },
  totales: {
    borderBottomColor: 'rgba(107, 114, 128, 0.2)',
    borderBottomWidth: StyleSheet.hairlineWidth,
    borderTopColor: 'rgba(107, 114, 128, 0.2)',
    borderTopWidth: StyleSheet.hairlineWidth,
    gap: 4,
    paddingVertical: 8,
  },
  textoTotal: {
    fontSize: 13,
  },
  filaMovimiento: {
    alignItems: 'center',
    borderBottomColor: 'rgba(107, 114, 128, 0.15)',
    borderBottomWidth: StyleSheet.hairlineWidth,
    flexDirection: 'row',
    gap: 10,
    justifyContent: 'space-between',
    paddingBottom: 8,
  },
  detalleMovimiento: {
    flex: 1,
  },
  nombreMovimiento: {
    fontSize: 14,
    fontWeight: '600',
  },
  montoMovimiento: {
    fontSize: 14,
    fontWeight: '600',
  },
  ingreso: {
    color: '#16a34a',
  },
  egreso: {
    color: '#dc2626',
  },
  aviso: {
    fontSize: 12,
    lineHeight: 18,
  },
});
