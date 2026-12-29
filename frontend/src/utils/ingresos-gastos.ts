import { limpiarMontoParaEstado } from '@/src/utils/moneda-formato';

export type CuentaOpt = {
  id: number;
  nombre: string;
  tipo: string | null;
  banco: string | null;
  // saldo_actual (en tarjetas de crédito: cupo disponible)
  saldo: number | null;
};

export type Recurrente = {
  id: number;
  tipo: 'gasto' | 'ingreso';
  nombre: string;
  monto: number;
  diaDelMes: number | null;
  cuentaId: number | null;
  categoriaId: number | null;
  subcategoriaId: number | null;
  etiquetaIds: number[];
  activo: boolean;
  ultimoPeriodo: string | null;
  fechaInicio: string | null;
  cantidadCuotas: number | null;
  creditoConsumoId: number | null;
};

export type PendienteInfo = {
  rec: Recurrente;
  periodo: string;
  fechaBase: string;
  diaVencimiento: number;
  cuotaNumero: number | null;
};

export type CategoriaOpt = { id: number; nombre: string };
export type SubcatOpt = { id: number; nombre: string; categoryId: number };
export type EtiquetaOpt = { id: number; nombre: string; icono?: string | null };
export type MetaAhorroOpt = {
  id: number;
  cuentaId: number;
  nombre: string;
  emoticon: string;
};

export type QuickItem = {
  producto: string;
  precio: string;
  categoriaId: number | null;
  subcategoriaId: number | null;
  etiquetaIds: number[];
  nuevaEtiqueta: string;
};

export function chipTexto(cuenta: CuentaOpt) {
  const tipoLbl =
    cuenta.tipo === 'debito'
      ? 'Débito'
      : cuenta.tipo === 'credito'
        ? 'Crédito'
        : cuenta.tipo === 'ahorro'
          ? 'Ahorro'
          : cuenta.tipo === 'efectivo'
            ? 'Efectivo'
            : cuenta.tipo || 'Cuenta';
  return cuenta.banco ? `${tipoLbl} · ${cuenta.banco}` : tipoLbl;
}

export function sumaItems(items: { precio: string }[]) {
  return items.reduce(
    (total, item) =>
      total + (inputAmount(limpiarMontoParaEstado(item.precio)) ?? 0),
    0
  );
}

export function pad2(value: number) {
  return String(value).padStart(2, '0');
}

export function formatFecha(date: Date) {
  return `${date.getFullYear()}-${pad2(date.getMonth() + 1)}-${pad2(date.getDate())}`;
}

export function parseFecha(value: string) {
  const [y, m, d] = value.split('-').map(Number);
  if (!y || !m || !d) return new Date();
  return new Date(y, m - 1, d);
}

export function inputAmount(value: string) {
  const normalized = value.trim().replace(/\s/g, '');
  if (!normalized) return null;
  let decimalValue = normalized;
  if (normalized.includes(',')) {
    // coma = decimales; los puntos eran separadores de miles
    decimalValue = normalized.replace(/\./g, '').replace(',', '.');
  } else if (/^\d{1,3}(\.\d{3})+$/.test(normalized)) {
    // puntos como separador de miles (ej: 12.990 -> 12990)
    decimalValue = normalized.replace(/\./g, '');
  }
  const amount = Number(decimalValue);
  return Number.isFinite(amount) && amount > 0 ? amount : null;
}

export function titleCase(value: string) {
  return value
    .trim()
    .replace(/\s+/g, ' ')
    .split(' ')
    .map((word) =>
      word ? word.charAt(0).toUpperCase() + word.slice(1).toLowerCase() : ''
    )
    .join(' ');
}

export function inputAmountText(value: unknown) {
  if (typeof value === 'number' && Number.isFinite(value)) return value;
  if (typeof value === 'string' && value.trim()) {
    const normalized = value.trim().replace(/\s/g, '').replace(',', '.');
    const amount = Number(normalized);
    return Number.isFinite(amount) ? amount : null;
  }
  return null;
}

export function readText(value: unknown) {
  return typeof value === 'string' && value.trim() ? value.trim() : null;
}

export function readNumber(value: unknown) {
  if (typeof value === 'number' && Number.isFinite(value)) return value;
  if (typeof value === 'string' && Number.isFinite(Number(value))) {
    return Number(value);
  }
  return null;
}

function mesesEntre(periodoInicio: string, periodoFin: string) {
  const [anioInicio, mesInicio] = periodoInicio.slice(0, 7).split('-').map(Number);
  const [anioFin, mesFin] = periodoFin.slice(0, 7).split('-').map(Number);
  if (!anioInicio || !mesInicio || !anioFin || !mesFin) return null;
  return (anioFin - anioInicio) * 12 + mesFin - mesInicio;
}

function fechaCuota(rec: Recurrente, numero: number) {
  if (!rec.fechaInicio) return null;
  const [anioInicio, mesInicio, diaInicio] = rec.fechaInicio.split('-').map(Number);
  if (!anioInicio || !mesInicio || !diaInicio) return null;
  const mes = new Date(anioInicio, mesInicio - 1 + numero - 1, 1);
  const ultimoDia = new Date(mes.getFullYear(), mes.getMonth() + 1, 0).getDate();
  return formatFecha(
    new Date(mes.getFullYear(), mes.getMonth(), Math.min(diaInicio, ultimoDia))
  );
}

export function cuotasResueltas(rec: Recurrente) {
  if (rec.fechaInicio === null || rec.cantidadCuotas === null || rec.ultimoPeriodo === null) {
    return 0;
  }
  const meses = mesesEntre(rec.fechaInicio, rec.ultimoPeriodo);
  if (meses === null || meses < 0) return 0;
  return Math.min(meses + 1, rec.cantidadCuotas);
}

export function recurrenteFinalizado(rec: Recurrente) {
  return (
    rec.cantidadCuotas !== null &&
    cuotasResueltas(rec) >= rec.cantidadCuotas
  );
}

// Calcula el periodo (mes) pendiente de confirmar para un recurrente.
export function pendienteDe(
  rec: Recurrente,
  hoy: Date
): PendienteInfo | null {
  if (!rec.activo) return null;
  const hoyIso = formatFecha(hoy);
  if (rec.fechaInicio !== null && rec.cantidadCuotas !== null) {
    const numero = cuotasResueltas(rec) + 1;
    if (numero > rec.cantidadCuotas) return null;
    const fechaBase = fechaCuota(rec, numero);
    if (fechaBase === null || hoyIso < fechaBase) return null;
    return {
      rec,
      periodo: `${fechaBase.slice(0, 7)}-01`,
      fechaBase,
      diaVencimiento: Number(fechaBase.slice(8, 10)),
      cuotaNumero: numero,
    };
  }

  const y = hoy.getFullYear();
  const m = hoy.getMonth();
  const ultimoDia = new Date(y, m + 1, 0).getDate();
  const diaVencimiento = rec.diaDelMes ?? 1;
  const dia = Math.min(diaVencimiento, ultimoDia);
  if (hoy.getDate() < dia) return null;
  const periodo = `${y}-${pad2(m + 1)}-01`;
  if (rec.ultimoPeriodo && rec.ultimoPeriodo >= periodo) return null;
  return {
    rec,
    periodo,
    fechaBase: `${y}-${pad2(m + 1)}-${pad2(dia)}`,
    diaVencimiento,
    cuotaNumero: null,
  };
}

export function pagoAnticipadoDe(
  rec: Recurrente,
  hoy: Date
): PendienteInfo | null {
  if (!rec.activo || rec.creditoConsumoId !== null) return null;

  const hoyIso = formatFecha(hoy);
  const periodo = `${hoyIso.slice(0, 7)}-01`;
  if (rec.ultimoPeriodo && rec.ultimoPeriodo >= periodo) return null;

  let fechaBase: string;
  let cuotaNumero: number | null = null;
  if (rec.fechaInicio !== null && rec.cantidadCuotas !== null) {
    cuotaNumero = cuotasResueltas(rec) + 1;
    if (cuotaNumero > rec.cantidadCuotas) return null;
    const fechaProgramada = fechaCuota(rec, cuotaNumero);
    if (!fechaProgramada || fechaProgramada.slice(0, 7) !== hoyIso.slice(0, 7)) {
      return null;
    }
    fechaBase = fechaProgramada;
  } else {
    const ultimoDia = new Date(hoy.getFullYear(), hoy.getMonth() + 1, 0).getDate();
    const diaVencimiento = rec.diaDelMes ?? 1;
    fechaBase = `${hoyIso.slice(0, 7)}-${pad2(Math.min(diaVencimiento, ultimoDia))}`;
  }

  if (fechaBase <= hoyIso) return null;
  return {
    rec,
    periodo,
    fechaBase,
    diaVencimiento: Number(fechaBase.slice(8, 10)),
    cuotaNumero,
  };
}
