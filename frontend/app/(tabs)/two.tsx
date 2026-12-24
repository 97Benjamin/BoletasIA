import { useEffect, useState, Fragment, useRef } from 'react';
import {
  ActivityIndicator,
  Modal,
  Platform,
  ScrollView,
  StyleSheet,
  TextInput,
  TouchableOpacity,
  type TextStyle,
  type ViewStyle,
} from 'react-native';
import { File, Paths } from 'expo-file-system';
import * as Sharing from 'expo-sharing';
import * as XLSX from '@e965/xlsx';
import { strToU8, zipSync } from 'fflate';
import GraficoEstadoResultado, {
  indicesTransferencias,
  type CuentaGrafico,
  type MovimientoGrafico,
} from '@/components/GraficoEstadoResultado';
import GraficoGastosPorGrupo, {
  type MovimientoDesglose,
  type SeleccionDesglose,
} from '@/components/GraficoGastosPorGrupo';
import PromediosGastos from '@/components/PromediosGastos';
import ProyeccionSaldo from '@/components/ProyeccionSaldo';
import SelectorFecha from '@/components/SelectorFecha';
import type { User } from '@supabase/supabase-js';
import { Redirect } from 'expo-router';

import { Text, View } from '@/components/Themed';
import { useThemeMode } from '@/components/ThemeMode';
import { supabase } from '@/src/services/supabase';
import { notificarCambio, usePulsoDatos } from '@/src/utils/cambios';
import { confirmar } from '@/src/utils/confirmar';
import { formatChileanPesos } from '@/src/utils/currency';
import { iconoNormalizado, textoEtiqueta } from '@/src/utils/etiqueta';
import { esCategoriaIngreso } from '@/src/utils/categorias';

type DatabaseRow = Record<string, unknown>;
type DatabaseId = string | number;

type TransactionItem = {
  product: string;
  price: number | null;
  category: string | null;
  subcategory: string | null;
  tags: string[];
};

type TransactionDetail = {
  id: string;
  date: string | null;
  type: string | null;
  total: number | null;
  frequency: string | null;
  accountId: string | null;
  account: string | null;
  accountType: string | null;
  bank: string | null;
  accountBalance: number | null;
  creditoConsumoId: string | null;
  transferencia: {
    gastoId: string;
    ingresoId: string;
    origenCuentaId: string;
    destinoCuentaId: string;
    origenCuenta: string;
    destinoCuenta: string;
    saldoDestino: number | null;
  } | null;
  merchant: string | null;
  category: string | null;
  subcategory: string | null;
  extraDetails: Array<{ label: string; value: string }>;
  items: TransactionItem[];
  tags: string[];
  // Datos crudos para edición de artículos
  itemRows?: Array<{
    id: number;
    producto: string;
    precio: number | null;
    categoria_id: number | null;
    subcategoria_id: number | null;
    etiqueta_ids: number[];
  }>;
};

type TipoFiltro = 'gasto' | 'ingreso' | 'transferencia';
type CuentaOpt = { id: number; nombre: string; etiqueta: string };
type CategoriaOpt = { id: number; nombre: string };
type SubcatOpt = { id: number; nombre: string; categoryId: number };
type EtiquetaOpt = { id: number; nombre: string; icono?: string | null };

function pad2(value: number) {
  return String(value).padStart(2, '0');
}

function formatFecha(date: Date) {
  return `${date.getFullYear()}-${pad2(date.getMonth() + 1)}-${pad2(date.getDate())}`;
}

function parseFecha(value: string) {
  const [y, m, d] = value.split('-').map(Number);
  if (!y || !m || !d) return new Date();
  return new Date(y, m - 1, d);
}

function inputAmount(value: string) {
  const normalized = value.trim().replace(/\s/g, '');
  if (!normalized) return null;
  let decimalValue = normalized;
  if (normalized.includes(',')) {
    decimalValue = normalized.replace(/\./g, '').replace(',', '.');
  } else if (/^\d{1,3}(\.\d{3})+$/.test(normalized)) {
    decimalValue = normalized.replace(/\./g, '');
  }
  const amount = Number(decimalValue);
  return Number.isFinite(amount) && amount > 0 ? amount : null;
}

function titleCase(value: string) {
  return value
    .trim()
    .replace(/\s+/g, ' ')
    .split(' ')
    .map((word) =>
      word ? word.charAt(0).toUpperCase() + word.slice(1).toLowerCase() : ''
    )
    .join(' ');
}

function rowsOrThrow(data: unknown, error: { message: string } | null) {
  if (error) throw new Error(error.message);
  return Array.isArray(data)
    ? data.filter(
        (row): row is DatabaseRow =>
          typeof row === 'object' && row !== null && !Array.isArray(row)
      )
    : [];
}

function readId(row: DatabaseRow, key: string): DatabaseId | null {
  const value = row[key];
  return typeof value === 'string' || typeof value === 'number'
    ? value
    : null;
}

function readText(row: DatabaseRow, key: string): string | null {
  const value = row[key];
  return typeof value === 'string' && value.trim() ? value.trim() : null;
}

function readAmount(row: DatabaseRow, key: string): number | null {
  const value = row[key];
  if (typeof value === 'number' && Number.isFinite(value)) return value;
  if (typeof value === 'string' && value.trim() && Number.isFinite(Number(value))) {
    return Number(value);
  }
  return null;
}

function formatFieldName(field: string) {
  return field
    .split('_')
    .map((part) => part.charAt(0).toUpperCase() + part.slice(1))
    .join(' ');
}

// Detecta timestamps ISO (ej: 2026-10-20T16:11:28+00:00) y los muestra
// como en Chile: hora 12h + día/mes/año → "1:11 PM 20/10/2026".
function formatFechaHoraLegible(value: string): string | null {
  if (!/^\d{4}-\d{2}-\d{2}T\d{2}:\d{2}/.test(value)) return null;
  const date = new Date(value);
  if (Number.isNaN(date.getTime())) return null;
  const horas = date.getHours();
  const minutos = String(date.getMinutes()).padStart(2, '0');
  const periodo = horas >= 12 ? 'PM' : 'AM';
  const hora12 = horas % 12 === 0 ? 12 : horas % 12;
  return `${hora12}:${minutos} ${periodo} ${date.getDate()}/${
    date.getMonth() + 1
  }/${date.getFullYear()}`;
}

function formatFieldValue(value: unknown) {
  if (typeof value === 'boolean') return value ? 'Sí' : 'No';
  if (typeof value === 'string') {
    return formatFechaHoraLegible(value) ?? value;
  }
  if (typeof value === 'number') {
    return String(value);
  }
  if (value !== null && value !== undefined) {
    return JSON.stringify(value);
  }
  return '';
}

function indexRows(rows: DatabaseRow[]) {
  return new Map(
    rows.flatMap((row) => {
      const id = readId(row, 'id');
      return id === null ? [] : [[String(id), row] as const];
    })
  );
}

function formatDate(date: string | null) {
  if (!date) return 'Fecha no disponible';
  const [year, month, day] = date.slice(0, 10).split('-').map(Number);
  if (!year || !month || !day) return date;
  return new Intl.DateTimeFormat('es-CL', {
    day: '2-digit',
    month: 'long',
    year: 'numeric',
    timeZone: 'UTC',
  }).format(new Date(Date.UTC(year, month - 1, day)));
}

function formatAmount(amount: number | null) {
  if (amount === null) return 'Monto no disponible';
  return formatChileanPesos(amount);
}

const NOMBRES_TIPO_CUENTA: Record<string, string> = {
  efectivo: 'Efectivo',
  debito: 'Débito',
  credito: 'Crédito',
  ahorro: 'Ahorro',
};

// La cuenta se identifica por tipo y banco (ej: "Débito · Mercado Pago"), no por su nombre.
function etiquetaCuenta(t: Pick<TransactionDetail, 'accountType' | 'bank'>) {
  const tipo = t.accountType ? NOMBRES_TIPO_CUENTA[t.accountType] ?? t.accountType : null;
  return [tipo, t.bank].filter(Boolean).join(' · ') || 'Cuenta';
}

function groupRows(rows: DatabaseRow[], foreignKey: string) {
  const grouped = new Map<string, DatabaseRow[]>();
  for (const row of rows) {
    const id = readId(row, foreignKey);
    if (id === null) continue;
    const key = String(id);
    grouped.set(key, [...(grouped.get(key) ?? []), row]);
  }
  return grouped;
}

function agruparTransferencias(transacciones: TransactionDetail[]) {
  const candidatas = new Set(
    indicesTransferencias(
      transacciones.map((tx) => ({
        fecha: tx.date,
        tipo: tx.type,
        total: tx.total,
        cuentaId: tx.accountId,
        comercio: tx.merchant,
        esDesembolsoCredito: tx.creditoConsumoId !== null,
      }))
    )
  );
  const grupos = new Map<string, TransactionDetail[]>();
  transacciones.forEach((tx, indice) => {
    if (
      !candidatas.has(indice) ||
      tx.creditoConsumoId !== null ||
      (tx.type !== 'gasto' && tx.type !== 'ingreso') ||
      tx.date === null ||
      tx.total === null ||
      tx.accountId === null ||
      tx.merchant === null
    ) {
      return;
    }
    const clave = [
      tx.date.slice(0, 10),
      tx.total,
      tx.merchant.trim().replace(/\s+/g, ' ').toLowerCase(),
    ].join('|');
    grupos.set(clave, [...(grupos.get(clave) ?? []), tx]);
  });

  const porTransaccion = new Map<string, TransactionDetail>();
  for (const grupo of grupos.values()) {
    const gastos = grupo.filter((tx) => tx.type === 'gasto');
    const ingresos = grupo.filter((tx) => tx.type === 'ingreso');
    const ingresosLibres = [...ingresos];
    for (const gasto of gastos) {
      const ingresoIndice = ingresosLibres.findIndex(
        (ingreso) => ingreso.accountId !== gasto.accountId
      );
      if (ingresoIndice < 0) continue;
      const [ingreso] = ingresosLibres.splice(ingresoIndice, 1);
      if (
        gasto.id === '—' ||
        ingreso.id === '—' ||
        gasto.accountId === null ||
        ingreso.accountId === null
      ) {
        continue;
      }

      const transferencia: TransactionDetail = {
        ...gasto,
        id: `transferencia:${gasto.id}:${ingreso.id}`,
        type: 'transferencia',
        accountId: null,
        account: null,
        accountType: null,
        bank: null,
        accountBalance: null,
        creditoConsumoId: null,
        transferencia: {
          gastoId: gasto.id,
          ingresoId: ingreso.id,
          origenCuentaId: gasto.accountId,
          destinoCuentaId: ingreso.accountId,
          origenCuenta: etiquetaCuenta(gasto),
          destinoCuenta: etiquetaCuenta(ingreso),
          saldoDestino: ingreso.accountBalance,
        },
        category: null,
        subcategory: null,
        extraDetails: [],
        items: [],
        tags: [],
        itemRows: undefined,
      };
      porTransaccion.set(gasto.id, transferencia);
      porTransaccion.set(ingreso.id, transferencia);
    }
  }

  const emitidas = new Set<string>();
  return transacciones.flatMap((tx) => {
    const transferencia = porTransaccion.get(tx.id);
    if (!transferencia) return [tx];
    if (emitidas.has(transferencia.id)) return [];
    emitidas.add(transferencia.id);
    return [transferencia];
  });
}

function tituloTransaccion(tx: TransactionDetail) {
  if (!tx.transferencia) return tx.merchant ?? 'Comercio no especificado';
  const comercio = tx.merchant?.toLowerCase() ?? '';
  const tipo = comercio.startsWith('pago tarjeta')
    ? 'Pago tarjeta'
    : comercio.startsWith('avance tarjeta')
      ? 'Avance tarjeta'
      : 'Transferencia';
  return `${tipo} ${tx.transferencia.origenCuenta} → ${tx.transferencia.destinoCuenta}`;
}

type ExportValue = string | number | boolean | null;

type ExportTable = {
  name: string;
  headers: string[];
  rows: ExportValue[][];
};

function safeSpreadsheetText(value: string) {
  return /^[\t\r ]*[=+\-@]/.test(value) ? `'${value}` : value;
}

function csvCell(value: ExportValue) {
  const text =
    typeof value === 'string' ? safeSpreadsheetText(value) : value == null ? '' : String(value);
  return /[;"\r\n]/.test(text) ? `"${text.replace(/"/g, '""')}"` : text;
}

function csvTable(table: ExportTable) {
  return [
    table.headers.map(csvCell).join(';'),
    ...table.rows.map((row) => row.map(csvCell).join(';')),
  ].join('\r\n');
}

function cuotasCreditoPagadas(
  fechaPrimerPago: string,
  numeroCuotas: number,
  ultimoPeriodo: string | null
) {
  if (!ultimoPeriodo) return 0;
  const [anioInicio, mesInicio] = fechaPrimerPago.slice(0, 7).split('-').map(Number);
  const [anioFin, mesFin] = ultimoPeriodo.slice(0, 7).split('-').map(Number);
  if (!anioInicio || !mesInicio || !anioFin || !mesFin) return 0;
  const meses = (anioFin - anioInicio) * 12 + mesFin - mesInicio;
  return meses < 0 ? 0 : Math.min(meses + 1, numeroCuotas);
}

export default function TransactionsScreen() {
  const { colorScheme } = useThemeMode();
  const [user, setUser] = useState<User | null>(null);
  const [loading, setLoading] = useState(true);
  const [transactions, setTransactions] = useState<TransactionDetail[]>([]);
  const [vista, setVista] = useState<'movimientos' | 'resumen'>('movimientos');

  const [cuentasGrafico, setCuentasGrafico] = useState<CuentaGrafico[]>([]);
  const movimientosGrafico: MovimientoGrafico[] = transactions.map((t) => ({
    fecha: t.date,
    tipo: t.type,
    total: t.total,
    cuentaId: t.accountId,
    comercio: t.merchant,
    esDesembolsoCredito: t.creditoConsumoId !== null,
  }));
  const movimientosDesglose: MovimientoDesglose[] = transactions.map((t, i) => ({
    ...movimientosGrafico[i],
    categoria: t.category,
    subcategoria: t.subcategory,
    etiquetas: t.tags,
    items: t.items.map((item) => ({
      monto: item.price,
      categoria: item.category,
      subcategoria: item.subcategory,
      etiquetas: item.tags,
    })),
  }));

  // --- Filtros de Movimientos ---
  const [filtrosAbiertos, setFiltrosAbiertos] = useState(false);
  const [fDesde, setFDesde] = useState('');
  const [fHasta, setFHasta] = useState('');
  const [fTipo, setFTipo] = useState<TipoFiltro | null>(null);
  const [fCuenta, setFCuenta] = useState<string | null>(null);
  const [fCategoria, setFCategoria] = useState<string | null>(null);
  // Clave "categoría|subcategoría": hay subcategorías con el mismo nombre en distintas categorías.
  const [fSubcategoria, setFSubcategoria] = useState<string | null>(null);
  const [fEtiquetas, setFEtiquetas] = useState<string[]>([]);

  const idsTransferencias = new Set(
    [...indicesTransferencias(movimientosGrafico)].map((i) => transactions[i].id)
  );
  const tipoDe = (t: TransactionDetail): TipoFiltro | null =>
    t.transferencia !== null
      ? 'transferencia'
      : t.creditoConsumoId !== null
      ? null
      : idsTransferencias.has(t.id)
        ? 'transferencia'
        : t.type === 'gasto' || t.type === 'ingreso'
          ? t.type
          : null;
  // Categoría/subcategoría/etiquetas de cada artículo (heredando las de la transacción si
  // no tienen), o de la transacción si no tiene artículos con precio. Es el mismo reparto
  // que usa el Desglose de gastos, para que al tocar una barra salgan los mismos movimientos.
  // En los filtros, '' significa "sin categoría" / "sin etiqueta".
  const clasificacionesDe = (t: TransactionDetail) =>
    t.items.reduce((suma, item) => suma + (item.price ?? 0), 0) > 0
      ? t.items.map((item) => ({
          categoria: item.category ?? t.category,
          subcategoria: item.category ? item.subcategory : item.subcategory ?? t.subcategory,
          etiquetas: item.tags.length ? item.tags : t.tags,
        }))
      : [{ categoria: t.category, subcategoria: t.subcategory, etiquetas: t.tags }];

  const opcionesCuenta = [
    ...new Map(
      transactions.flatMap((t) =>
        t.transferencia
          ? [
              [
                t.transferencia.origenCuentaId,
                { id: t.transferencia.origenCuentaId, nombre: t.transferencia.origenCuenta },
              ] as const,
              [
                t.transferencia.destinoCuentaId,
                { id: t.transferencia.destinoCuentaId, nombre: t.transferencia.destinoCuenta },
              ] as const,
            ]
          : t.accountId === null
            ? []
            : [[t.accountId, { id: t.accountId, nombre: etiquetaCuenta(t) }] as const]
      )
    ).values(),
  ].sort((a, b) => a.nombre.localeCompare(b.nombre, 'es'));
  const ordenarSinAlFinal = (a: string, b: string) =>
    a === '' ? 1 : b === '' ? -1 : a.localeCompare(b, 'es');
  const opcionesCategoria = [
    ...new Set(
      transactions.flatMap((t) => clasificacionesDe(t).map((c) => c.categoria ?? ''))
    ),
  ].sort(ordenarSinAlFinal);
  const opcionesSubcategoria = [
    ...new Map(
      transactions.flatMap((t) =>
        clasificacionesDe(t).flatMap((c) =>
          fCategoria === null || (c.categoria ?? '') === fCategoria
            ? [
                [
                  `${c.categoria ?? ''}|${c.subcategoria ?? ''}`,
                  {
                    clave: `${c.categoria ?? ''}|${c.subcategoria ?? ''}`,
                    nombre: c.subcategoria ?? 'Sin subcategoría',
                    categoria: c.categoria,
                    sin: !c.subcategoria,
                  },
                ] as const,
              ]
            : []
        )
      )
    ).values(),
  ].sort((a, b) => (a.sin !== b.sin ? (a.sin ? 1 : -1) : a.nombre.localeCompare(b.nombre, 'es')));
  const opcionesEtiqueta = [
    ...new Set(
      transactions.flatMap((t) =>
        clasificacionesDe(t).flatMap((c) => (c.etiquetas.length ? c.etiquetas : ['']))
      )
    ),
  ].sort(ordenarSinAlFinal);

  const filtrosActivos =
    (fDesde ? 1 : 0) +
    (fHasta ? 1 : 0) +
    (fTipo ? 1 : 0) +
    (fCuenta !== null ? 1 : 0) +
    (fCategoria !== null ? 1 : 0) +
    (fSubcategoria !== null ? 1 : 0) +
    (fEtiquetas.length ? 1 : 0);

  const scrollRef = useRef<ScrollView>(null);
  // Al tocar una barra del Desglose: ver esos gastos en Movimientos con los filtros puestos.
  function verMovimientosDeGrupo(seleccion: SeleccionDesglose) {
    setFDesde(seleccion.desde);
    setFHasta(seleccion.hasta);
    setFTipo('gasto');
    setFCuenta(null);
    setFCategoria(seleccion.agrupacion === 'categoria' ? seleccion.clave : null);
    setFSubcategoria(seleccion.agrupacion === 'subcategoria' ? seleccion.clave : null);
    setFEtiquetas(seleccion.agrupacion === 'etiqueta' ? [seleccion.clave] : []);
    setFiltrosAbiertos(true);
    setVista('movimientos');
    scrollRef.current?.scrollTo({ y: 0, animated: false });
  }

  function limpiarFiltros() {
    setFDesde('');
    setFHasta('');
    setFTipo(null);
    setFCuenta(null);
    setFCategoria(null);
    setFSubcategoria(null);
    setFEtiquetas([]);
  }

  const transaccionesFiltradas = transactions.filter((t) => {
    const fecha = t.date?.slice(0, 10) ?? '';
    if (fDesde && (!fecha || fecha < fDesde)) return false;
    if (fHasta && (!fecha || fecha > fHasta)) return false;
    if (fTipo && tipoDe(t) !== fTipo) return false;
    if (
      fCuenta !== null &&
      t.accountId !== fCuenta &&
      t.transferencia?.origenCuentaId !== fCuenta &&
      t.transferencia?.destinoCuentaId !== fCuenta
    ) {
      return false;
    }
    if (fCategoria === null && fSubcategoria === null && !fEtiquetas.length) return true;
    // Basta con que la transacción o alguno de sus artículos cumpla todos los filtros.
    return clasificacionesDe(t).some(
      (c) =>
        (fCategoria === null || (c.categoria ?? '') === fCategoria) &&
        (fSubcategoria === null ||
          `${c.categoria ?? ''}|${c.subcategoria ?? ''}` === fSubcategoria) &&
        (!fEtiquetas.length ||
          fEtiquetas.some((e) => (e === '' ? c.etiquetas.length === 0 : c.etiquetas.includes(e))))
    );
  });
  // Totales de lo filtrado (las transferencias van aparte: no son gasto ni ingreso).
  // Son montos completos de cada movimiento: al filtrar por categoría, una boleta con
  // artículos de varias categorías suma entera.
  const totalesFiltrados = transaccionesFiltradas.reduce(
    (suma, t) => {
      const tipo = tipoDe(t);
      if (tipo === 'transferencia') {
        suma.transferencia += t.total ?? 0;
      } else if (tipo && t.creditoConsumoId === null) {
        suma[tipo] += t.total ?? 0;
      }
      return suma;
    },
    { gasto: 0, ingreso: 0, transferencia: 0 }
  );
  const [transactionsLoading, setTransactionsLoading] = useState(false);
  const [error, setError] = useState('');
  const [exportingFormat, setExportingFormat] = useState<'csv' | 'xlsx' | null>(
    null
  );
  const [exportMessage, setExportMessage] = useState('');
  const [exportError, setExportError] = useState('');
  const [reload, setReload] = useState(0);
  // Pulso global: re-carga catálogos y transacciones cuando otra pantalla
  // (Escanear, Rápidos, Mi cuenta) cambia datos, y al volver al tab.
  const pulsoDatos = usePulsoDatos();

  // Catálogos para editar transacciones
  const [cuentaOptions, setCuentaOptions] = useState<CuentaOpt[]>([]);
  const [categoriaOptions, setCategoriaOptions] = useState<CategoriaOpt[]>([]);
  const [subcategoriaOptions, setSubcategoriaOptions] = useState<SubcatOpt[]>([]);
  const [etiquetaOptions, setEtiquetaOptions] = useState<EtiquetaOpt[]>([]);

  const [editOpen, setEditOpen] = useState(false);
  const [editTx, setEditTx] = useState<TransactionDetail | null>(null);
  const [eTipo, setETipo] = useState<'gasto' | 'ingreso'>('gasto');
  const [eNombre, setENombre] = useState('');
  const [eMonto, setEMonto] = useState('');
  const [eFecha, setEFecha] = useState(formatFecha(new Date()));
  const [eCuentaId, setECuentaId] = useState<number | null>(null);
  const [eCategoriaId, setECategoriaId] = useState<number | null>(null);
  const [eSubcatId, setESubcatId] = useState<number | null>(null);
  const [eTagIds, setETagIds] = useState<number[]>([]);
  const [eSaving, setESaving] = useState('');
  const [eMessage, setEMessage] = useState('');
  // Errores al eliminar desde el modal de edición (se muestran dentro del modal).
  const [eDeleteError, setEDeleteError] = useState('');
  const [transferEditOpen, setTransferEditOpen] = useState(false);
  const [transferEdit, setTransferEdit] = useState<TransactionDetail | null>(null);
  const [transferMonto, setTransferMonto] = useState('');
  const [transferFecha, setTransferFecha] = useState(formatFecha(new Date()));
  const [transferCuentaOrigenId, setTransferCuentaOrigenId] = useState<number | null>(null);
  const [transferCuentaDestinoId, setTransferCuentaDestinoId] = useState<number | null>(null);
  const [transferSaving, setTransferSaving] = useState(false);
  const [transferError, setTransferError] = useState('');
  const [datePickerFor, setDatePickerFor] = useState(false);
  const authEventReceived = useRef(false);
  const [itemEdits, setItemEdits] = useState<Array<{
    id: number;
    producto: string;
    precio: string;
    categoriaId: number | null;
    subcategoriaId: number | null;
    etiquetaIds: number[];
  }>>([]);

  // Recalcula el total de la transacción cuando cambia algún artículo
  // (al abrir el modal no pisa el total original)
  const skipTotalPorArticulos = useRef(true);
  useEffect(() => {
    if (!editOpen) {
      skipTotalPorArticulos.current = true;
      return;
    }
    if (skipTotalPorArticulos.current) {
      skipTotalPorArticulos.current = false;
      return;
    }
    const suma = itemEdits.reduce((acc, it) => {
      const n = it.precio ? Number(inputAmount(it.precio)) : 0;
      return acc + (Number.isFinite(n) ? n : 0);
    }, 0);
    setEMonto(String(suma));
  }, [itemEdits, editOpen]);

  useEffect(() => {
    let isMounted = true;
    let authEventReceived = false;
    const {
      data: { subscription },
    } = supabase.auth.onAuthStateChange((_event, session) => {
      authEventReceived = true;
      if (isMounted) {
        setUser(session?.user ?? null);
        setLoading(false);
      }
    });

    supabase.auth
      .getUser()
      .then(({ data: { user: currentUser }, error: authError }) => {
        if (!isMounted || authEventReceived) return;
        if (authError) {
          setError(`No se pudo validar la sesión: ${authError.message}`);
        } else {
          setUser(currentUser);
        }
        setLoading(false);
      })
      .catch((authError: unknown) => {
        if (!isMounted || authEventReceived) return;
        setError(
          `No se pudo validar la sesión: ${
            authError instanceof Error
              ? authError.message
              : 'Error desconocido'
          }`
        );
        setLoading(false);
      });

    return () => {
      isMounted = false;
      subscription.unsubscribe();
    };
  }, []);

  useEffect(() => {
    const userId = user?.id;
    if (!userId) {
      setCuentaOptions([]);
      setCategoriaOptions([]);
      setSubcategoriaOptions([]);
      setEtiquetaOptions([]);
      return;
    }
    let isMounted = true;

    async function loadCatalog() {
      const [cuentaResult, categoriaResult, subcatResult, tagResult] =
        await Promise.all([
          supabase
            .from('cuentas')
            .select('id, nombre, tipo, banco, saldo_actual, dia_corte, dia_pago')
            .eq('user_id', userId)
            .order('nombre'),
          supabase
            .from('categorias')
            .select('id, nombre, user_id')
            .or(`user_id.is.null,user_id.eq.${userId}`)
            .order('nombre'),
          supabase
            .from('subcategorias')
            // subcategorias no tiene user_id: pertenece a su categoría
            .select('id, nombre, categoria_id')
            .order('nombre'),
          supabase
            .from('etiquetas')
            .select('id, nombre, icono, user_id')
            .or(`user_id.is.null,user_id.eq.${userId}`)
            .order('nombre'),
        ]);
      if (!isMounted) return;
      const mapSimple = (rows: unknown[]) =>
        (rows ?? [])
          .map((row) => {
            const record = row as { id: unknown; nombre: unknown };
            if (
              typeof record.id !== 'number' ||
              typeof record.nombre !== 'string'
            ) {
              return null;
            }
            return { id: record.id, nombre: record.nombre.trim() };
          })
          .filter((item): item is CategoriaOpt => item !== null);
      setCuentaOptions(
        ((cuentaResult.data ?? []) as DatabaseRow[])
          .flatMap((row) => {
            const id = readId(row, 'id');
            return typeof id === 'number'
              ? [
                  {
                    id,
                    nombre: readText(row, 'nombre') ?? '',
                    etiqueta: etiquetaCuenta({
                      accountType: readText(row, 'tipo'),
                      bank: readText(row, 'banco'),
                    }),
                  },
                ]
              : [];
          })
          .sort((a, b) => a.etiqueta.localeCompare(b.etiqueta, 'es'))
      );
      setCuentasGrafico(
        ((cuentaResult.data ?? []) as DatabaseRow[]).flatMap((row) => {
          const id = readId(row, 'id');
          return id === null
            ? []
            : [
                {
                  id: String(id),
                  tipo: readText(row, 'tipo'),
                  saldo: readAmount(row, 'saldo_actual'),
                  nombre: readText(row, 'nombre'),
                  banco: readText(row, 'banco'),
                  diaCorte: readAmount(row, 'dia_corte'),
                  diaPago: readAmount(row, 'dia_pago'),
                },
              ];
        })
      );
      setCategoriaOptions(mapSimple(categoriaResult.data ?? []));
      const etiquetasCargadas = (tagResult.data ?? []).flatMap(
        (row): EtiquetaOpt[] => {
          const record = row as {
            id: unknown;
            nombre: unknown;
            icono: unknown;
          };
          if (
            typeof record?.id !== 'number' ||
            typeof record?.nombre !== 'string'
          ) {
            return [];
          }
          return [
            {
              id: record.id,
              nombre: record.nombre.trim(),
              icono: iconoNormalizado(record.icono),
            },
          ];
        }
      );
      setEtiquetaOptions(etiquetasCargadas);
      const subcatRows = (subcatResult.data ?? []) as {
        id: unknown;
        nombre: unknown;
        categoria_id: unknown;
      }[];
      setSubcategoriaOptions(
        subcatRows.flatMap((row) => {
          if (
            typeof row.id !== 'number' ||
            typeof row.nombre !== 'string' ||
            typeof row.categoria_id !== 'number'
          ) {
            return [];
          }
          return [
            {
              id: row.id,
              nombre: row.nombre.trim(),
              categoryId: row.categoria_id,
            },
          ];
        })
      );
    }

    void loadCatalog();
    return () => {
      isMounted = false;
    };
  }, [user?.id, pulsoDatos]);

  useEffect(() => {
    const userId = user?.id;
    if (!userId) {
      setTransactions([]);
      setTransactionsLoading(false);
      return;
    }

    let isMounted = true;
    setError('');
    setTransactions([]);
    setTransactionsLoading(true);

    async function loadTransactions() {
      try {
        const { data: transactionData, error: transactionError } =
          await supabase
            .from('transacciones')
            .select('*')
            .eq('user_id', userId)
            // Orden por fecha; dentro del mismo día gana la creada más reciente
            // (con solo .order('fecha') el empate era aleatorio en cada re-fetch)
            .order('fecha', { ascending: false })
            .order('creado_en', { ascending: false });
        const transactionRows = rowsOrThrow(
          transactionData,
          transactionError
        );

        if (transactionRows.length === 0) {
          if (isMounted) setTransactions([]);
          return;
        }

        const transactionIds = transactionRows
          .map((row) => readId(row, 'id'))
          .filter((id): id is DatabaseId => id !== null);
        const accountIds = [
          ...new Set(
            transactionRows
              .map((row) => readId(row, 'cuenta_id'))
              .filter((id): id is DatabaseId => id !== null)
              .map(String)
          ),
        ];
        const merchantIds = [
          ...new Set(
            transactionRows
              .map((row) => readId(row, 'comercio_id'))
              .filter((id): id is DatabaseId => id !== null)
              .map(String)
          ),
        ];
        const categoryIds = [
          ...new Set(
            transactionRows
              .map((row) => readId(row, 'categoria_id'))
              .filter((id): id is DatabaseId => id !== null)
              .map(String)
          ),
        ];

        const [
          accountResult,
          merchantResult,
          categoryResult,
          itemResult,
          transactionTagResult,
        ] = await Promise.all([
          accountIds.length
            ? supabase.from('cuentas').select('*').in('id', accountIds)
            : Promise.resolve({ data: [], error: null }),
          merchantIds.length
            ? supabase.from('comercios').select('*').in('id', merchantIds)
            : Promise.resolve({ data: [], error: null }),
          categoryIds.length
            ? supabase.from('categorias').select('*').in('id', categoryIds)
            : Promise.resolve({ data: [], error: null }),
          supabase
            .from('transaccion_items')
            .select('*')
            .in('transaccion_id', transactionIds),
          supabase
            .from('transaccion_etiquetas')
            .select('*')
            .in('transaccion_id', transactionIds),
        ]);

        const accountRows = rowsOrThrow(accountResult.data, accountResult.error);
        const merchantRows = rowsOrThrow(
          merchantResult.data,
          merchantResult.error
        );
        const categoryRows = rowsOrThrow(
          categoryResult.data,
          categoryResult.error
        );
        const itemRows = rowsOrThrow(itemResult.data, itemResult.error);
        const transactionTagRows = rowsOrThrow(
          transactionTagResult.data,
          transactionTagResult.error
        );
        const itemIds = itemRows
          .map((row) => readId(row, 'id'))
          .filter((id): id is DatabaseId => id !== null);
        const itemTagResult = itemIds.length
          ? await supabase
              .from('transaccion_item_etiquetas')
              .select('*')
              .in('transaccion_item_id', itemIds)
          : { data: [], error: null };
        const itemTagRows = rowsOrThrow(
          itemTagResult.data,
          itemTagResult.error
        );
        const itemCategoryIds = itemRows
          .map((row) => readId(row, 'categoria_id'))
          .filter((id): id is DatabaseId => id !== null);
        const allCategoryIds = [
          ...new Set([...categoryIds, ...itemCategoryIds.map(String)]),
        ];
        const extraCategoryResult = allCategoryIds.length
          ? await supabase
              .from('categorias')
              .select('*')
              .in('id', allCategoryIds)
          : { data: [], error: null };
        const extraCategoryRows = rowsOrThrow(
          extraCategoryResult.data,
          extraCategoryResult.error
        );
        const itemSubcategoryIds = itemRows
          .map((row) => readId(row, 'subcategoria_id'))
          .filter((id): id is DatabaseId => id !== null);
        const transactionSubcategoryIds = transactionRows
          .map((row) => readId(row, 'subcategoria_id'))
          .filter((id): id is DatabaseId => id !== null);
        const subcategoryIds = [
          ...new Set(
            [...itemSubcategoryIds, ...transactionSubcategoryIds].map(String)
          ),
        ];
        const subcategoryResult = subcategoryIds.length
          ? await supabase
              .from('subcategorias')
              .select('*')
              .in('id', subcategoryIds)
          : { data: [], error: null };
        const subcategoryRows = rowsOrThrow(
          subcategoryResult.data,
          subcategoryResult.error
        );

        const tagIds = [
          ...new Set(
            [...transactionTagRows, ...itemTagRows]
              .map((row) => readId(row, 'etiqueta_id'))
              .filter((id): id is DatabaseId => id !== null)
              .map(String)
          ),
        ];
        const tagResult = tagIds.length
          ? await supabase.from('etiquetas').select('*').in('id', tagIds)
          : { data: [], error: null };
        const tagRows = rowsOrThrow(tagResult.data, tagResult.error);

        const accountsById = indexRows(accountRows);
        const merchantsById = indexRows(merchantRows);
        const categoriesById = indexRows([
          ...categoryRows,
          ...extraCategoryRows,
        ]);
        const subcategoriesById = indexRows(subcategoryRows);
        const tagsById = indexRows(tagRows);
        const itemsByTransaction = groupRows(itemRows, 'transaccion_id');
        const tagsByItem = groupRows(itemTagRows, 'transaccion_item_id');
        const tagsByTransaction = groupRows(
          transactionTagRows,
          'transaccion_id'
        );

        const results = transactionRows.map((row): TransactionDetail => {
          const account = accountsById.get(String(readId(row, 'cuenta_id')));
          const merchant = merchantsById.get(
            String(readId(row, 'comercio_id'))
          );
          const category = categoriesById.get(
            String(readId(row, 'categoria_id'))
          );
          const subcategory = subcategoriesById.get(
            String(readId(row, 'subcategoria_id'))
          );
          const id = readId(row, 'id');
          const creditoConsumoId = readId(row, 'credito_consumo_id');
          const rowItems =
            id === null ? [] : itemsByTransaction.get(String(id)) ?? [];
          const rowTags =
            id === null ? [] : tagsByTransaction.get(String(id)) ?? [];

          return {
            id: id === null ? '—' : String(id),
            date: readText(row, 'fecha'),
            type: readText(row, 'tipo'),
            total: readAmount(row, 'total'),
            frequency: readText(row, 'frecuencia'),
            accountId:
              readId(row, 'cuenta_id') === null
                ? null
                : String(readId(row, 'cuenta_id')),
            account: account ? readText(account, 'nombre') : null,
            accountType: account ? readText(account, 'tipo') : null,
            bank: account ? readText(account, 'banco') : null,
            accountBalance: account
              ? readAmount(account, 'saldo_actual')
              : null,
            creditoConsumoId:
              creditoConsumoId === null ? null : String(creditoConsumoId),
            transferencia: null,
            merchant:
              creditoConsumoId !== null
                ? 'Desembolso de crédito de consumo'
                : merchant
                  ? readText(merchant, 'nombre')
                  : null,
            category: category ? readText(category, 'nombre') : null,
            subcategory: subcategory
              ? readText(subcategory, 'nombre')
              : null,
            extraDetails: Object.entries(row)
              .filter(
                ([key]) =>
                  ![
                    'id',
                    'user_id',
                    'cuenta_id',
                    'comercio_id',
                    'categoria_id',
                    'tipo',
                    'fecha',
                    'total',
                    'frecuencia',
                    'credito_consumo_id',
                  ].includes(key)
              )
              .flatMap(([key, value]) => {
                const formattedValue = formatFieldValue(value);
                return formattedValue
                  ? [{ label: formatFieldName(key), value: formattedValue }]
                  : [];
              }),
            items: rowItems.map((item) => ({
              product: readText(item, 'producto') ?? 'Artículo',
              price: readAmount(item, 'precio'),
              category: categoriesById.has(String(readId(item, 'categoria_id')))
                ? readText(
                    categoriesById.get(String(readId(item, 'categoria_id'))) ??
                      {},
                    'nombre'
                  )
                : null,
              subcategory: subcategoriesById.has(
                String(readId(item, 'subcategoria_id'))
              )
                ? readText(
                    subcategoriesById.get(
                      String(readId(item, 'subcategoria_id'))
                    ) ?? {},
                    'nombre'
                  )
                : null,
              tags: (tagsByItem.get(
                String(readId(item, 'id'))
              ) ?? []).flatMap((tagLink) => {
                const tagId = readId(tagLink, 'etiqueta_id');
                const tag =
                  tagId === null ? null : tagsById.get(String(tagId));
                const name = tag ? readText(tag, 'nombre') : null;
                if (name === null) return [];
                const icono = iconoNormalizado(
                  tag ? readText(tag, 'icono') : null
                );
                return [icono ? `${icono} ${name}` : `#${name}`];
              }),
            })),
            itemRows: rowItems.map((item) => ({
              id: Number(readId(item, 'id') ?? 0),
              producto: readText(item, 'producto') ?? '',
              precio: readAmount(item, 'precio'),
              categoria_id:
                readId(item, 'categoria_id') === null
                  ? null
                  : Number(readId(item, 'categoria_id')),
              subcategoria_id:
                readId(item, 'subcategoria_id') === null
                  ? null
                  : Number(readId(item, 'subcategoria_id')),
              etiqueta_ids: (tagsByItem.get(String(readId(item, 'id'))) ?? [])
                .flatMap((tagLink) => {
                  const tagId = readId(tagLink, 'etiqueta_id');
                  return tagId === null ? [] : [Number(tagId)];
                }),
            })),
            tags: rowTags.flatMap((tagLink) => {
              const tagId = readId(tagLink, 'etiqueta_id');
              if (tagId === null) return [];
              const tag = tagsById.get(String(tagId));
              const name = tag ? readText(tag, 'nombre') : null;
              if (name === null) return [];
              const icono = iconoNormalizado(
                tag ? readText(tag, 'icono') : null
              );
              return [icono ? `${icono} ${name}` : `#${name}`];
            }),
          };
        });

        if (isMounted) setTransactions(agruparTransferencias(results));
      } catch (loadError: unknown) {
        if (isMounted) {
          setError(
            `No se pudieron cargar las transacciones: ${
              loadError instanceof Error
                ? loadError.message
                : 'Error desconocido'
            }`
          );
        }
      } finally {
        if (isMounted) setTransactionsLoading(false);
      }
    }

    void loadTransactions();
    return () => {
      isMounted = false;
    };
  }, [user?.id, reload, pulsoDatos]);

  function toggleTag(list: number[], id: number) {
    return list.includes(id)
      ? list.filter((value) => value !== id)
      : [...list, id];
  }

  async function resolverComercio(nombre: string): Promise<number | null> {
    const limpio = titleCase(nombre);
    if (!limpio) return null;
    const { data: found } = await supabase
      .from('comercios')
      .select('id')
      .ilike('nombre', limpio)
      .limit(1);
    if (found && found.length > 0) {
      const id = (found[0] as { id: unknown }).id;
      return typeof id === 'number' ? id : null;
    }
    const { data: created, error: insertError } = await supabase
      .from('comercios')
      .insert({ nombre: limpio })
      .select('id');
    if (insertError) return null;
    if (created && created.length > 0) {
      const id = (created[0] as { id: unknown }).id;
      return typeof id === 'number' ? id : null;
    }
    return null;
  }

  function abrirEdicion(tx: TransactionDetail) {
    if (tx.transferencia) {
      setTransferEdit(tx);
      setTransferMonto(tx.total !== null ? String(tx.total) : '');
      setTransferFecha(tx.date?.slice(0, 10) ?? formatFecha(new Date()));
      setTransferCuentaOrigenId(Number(tx.transferencia.origenCuentaId));
      setTransferCuentaDestinoId(Number(tx.transferencia.destinoCuentaId));
      setTransferError('');
      setTransferEditOpen(true);
      return;
    }
    if (tx.creditoConsumoId !== null) {
      setError(
        'El desembolso del crédito se administra desde Mi cuenta y no se puede editar aquí.'
      );
      return;
    }
    setEditTx(tx);
    setETipo(tx.type === 'ingreso' ? 'ingreso' : 'gasto');
    setENombre(tx.merchant ?? '');
    setEMonto(tx.total !== null ? String(tx.total) : '');
    setEFecha(tx.date ?? formatFecha(new Date()));
    setECategoriaId(
      tx.category
        ? (categoriaOptions.find((c) => c.nombre === tx.category)?.id ?? null)
        : null
    );
    setESubcatId(
      tx.subcategory
        ? (subcategoriaOptions.find((s) => s.nombre === tx.subcategory)?.id ?? null)
        : null
    );
    setECuentaId(
      tx.accountId !== null
        ? (cuentaOptions.find((c) => String(c.id) === tx.accountId)?.id ?? null)
        : null
    );
    setETagIds(
      etiquetaOptions
        .filter((tag) => tx.tags.includes(tag.nombre))
        .map((tag) => tag.id)
    );
    // Cargar artículos para edición
    const itemIds = (tx as Record<string, unknown>).itemIds as number[] | undefined;
    const itemData = (tx as Record<string, unknown>).itemRows as Array<{ id: number; producto: string; precio: number | null; categoria_id: number | null; subcategoria_id: number | null; etiqueta_ids: number[] }> | undefined;
    setItemEdits(
      (itemData ?? (tx.items || []).map((item, idx) => ({
        id: itemIds?.[idx] ?? idx + 1,
        producto: item.product ?? '',
        precio: item.price !== null ? String(item.price) : '',
        categoriaId: null,
        subcategoriaId: null,
        etiquetaIds: [],
      }))).map((row: any) => ({
        id: row.id ?? 0,
        producto: row.producto ?? (row.product ?? ''),
        precio: row.precio !== null && typeof row.precio === 'number' ? String(row.precio) : (row.precio ?? ''),
        categoriaId: row.categoriaId ?? row.categoria_id ?? null,
        subcategoriaId: row.subcategoriaId ?? row.subcategoria_id ?? null,
        etiquetaIds: row.etiquetaIds ?? row.etiqueta_ids ?? [],
      }))
    );
    setESaving('');
    setEMessage('');
    setEDeleteError('');
    setEditOpen(true);
  }

  async function guardarTransferencia() {
    if (!transferEdit?.transferencia || transferSaving) return;
    const monto = inputAmount(transferMonto);
    if (monto === null) {
      setTransferError('Escribe un monto válido mayor que cero.');
      return;
    }
    if (
      transferCuentaOrigenId === null ||
      transferCuentaDestinoId === null ||
      transferCuentaOrigenId === transferCuentaDestinoId
    ) {
      setTransferError('Elige cuentas de origen y destino diferentes.');
      return;
    }
    const fechaValida =
      /^\d{4}-\d{2}-\d{2}$/.test(transferFecha) &&
      formatFecha(new Date(`${transferFecha}T12:00:00`)) === transferFecha;
    if (!fechaValida) {
      setTransferError('Elige una fecha válida.');
      return;
    }

    setTransferSaving(true);
    setTransferError('');
    try {
      const { error: updateError } = await supabase.rpc(
        'actualizar_transferencia',
        {
          p_gasto_id: Number(transferEdit.transferencia.gastoId),
          p_ingreso_id: Number(transferEdit.transferencia.ingresoId),
          p_cuenta_origen_id: transferCuentaOrigenId,
          p_cuenta_destino_id: transferCuentaDestinoId,
          p_monto: monto,
          p_fecha: transferFecha,
        }
      );
      if (updateError) throw updateError;

      setTransferEditOpen(false);
      setTransferEdit(null);
      setReload((value) => value + 1);
      notificarCambio();
    } catch (saveError: unknown) {
      setTransferError(
        `No se pudo actualizar la transferencia: ${
          saveError instanceof Error ? saveError.message : 'Error desconocido'
        }`
      );
    } finally {
      setTransferSaving(false);
    }
  }

  async function guardarEdicion() {
    if (!editTx || eSaving) return;
    const transaccionId = Number(editTx.id);
    if (!Number.isFinite(transaccionId)) {
      setESaving('ID de transacción inválido.');
      return;
    }
    const monto = inputAmount(eMonto);
    if (monto === null) {
      setESaving('Escribe un monto válido mayor que cero.');
      return;
    }
    if (eCuentaId === null) {
      setESaving(
        'Elige la cuenta asociada (crea una en "Mi cuenta" si aún no tienes).'
      );
      return;
    }
    if (eSubcatId !== null && eCategoriaId === null) {
      setESaving('Para subcategoría primero elige una categoría.');
      return;
    }
    setESaving('Guardando...');
    try {
      const comercioId = await resolverComercio(eNombre);
      const { error: updateError } = await supabase
        .from('transacciones')
        .update({
          tipo: eTipo,
          cuenta_id: eCuentaId,
          comercio_id: comercioId,
          categoria_id: eCategoriaId,
          subcategoria_id: eCategoriaId === null ? null : eSubcatId,
          fecha: eFecha,
          total: String(monto),
          actualizado_en: new Date().toISOString(),
        })
        .eq('id', transaccionId);
      if (updateError) throw updateError;

      // Borrar artículos eliminados de la edición
      const idsOriginales = (editTx.itemRows ?? []).map((r) => r.id);
      const idsActuales = new Set(itemEdits.map((it) => it.id));
      for (const idOrig of idsOriginales) {
        if (!idsActuales.has(idOrig)) {
          await supabase
            .from('transaccion_item_etiquetas')
            .delete()
            .eq('transaccion_item_id', idOrig);
          await supabase
            .from('transaccion_items')
            .delete()
            .eq('id', idOrig);
        }
      }

      // Actualizar / crear artículos y sincronizar sus etiquetas
      for (const item of itemEdits) {
        if (!item.producto.trim()) continue;
        const precioNum = item.precio ? Number(inputAmount(item.precio)) : null;
        if (item.id > 10000 || item.id < 0) {
          // artículo nuevo
          const { data: newItem } = await supabase
            .from('transaccion_items')
            .insert({
              transaccion_id: transaccionId,
              producto: item.producto.trim(),
              precio: precioNum,
              categoria_id: item.categoriaId,
              subcategoria_id: item.subcategoriaId,
            })
            .select('id');
          const newId = (newItem as { id: number }[] | null)?.[0]?.id;
          if (typeof newId === 'number' && (item.etiquetaIds ?? []).length > 0) {
            await supabase.from('transaccion_item_etiquetas').insert(
              item.etiquetaIds.map((etiquetaId) => ({
                transaccion_item_id: newId,
                etiqueta_id: etiquetaId,
              }))
            );
          }
        } else {
          await supabase
            .from('transaccion_items')
            .update({
              producto: item.producto.trim(),
              precio: precioNum,
              categoria_id: item.categoriaId,
              subcategoria_id: item.subcategoriaId,
            })
            .eq('id', item.id);
          await supabase
            .from('transaccion_item_etiquetas')
            .delete()
            .eq('transaccion_item_id', item.id);
          if ((item.etiquetaIds ?? []).length > 0) {
            await supabase.from('transaccion_item_etiquetas').insert(
              item.etiquetaIds.map((etiquetaId) => ({
                transaccion_item_id: item.id,
                etiqueta_id: etiquetaId,
              }))
            );
          }
        }
      }

      // Etiquetas de transacción: reemplazar
      const { error: deleteTagsError } = await supabase
        .from('transaccion_etiquetas')
        .delete()
        .eq('transaccion_id', transaccionId);
      if (deleteTagsError) throw deleteTagsError;
      if (eTagIds.length > 0) {
        const { error: insertTagsError } = await supabase
          .from('transaccion_etiquetas')
          .insert(
            eTagIds.map((etiquetaId) => ({
              transaccion_id: transaccionId,
              etiqueta_id: etiquetaId,
            }))
          );
        if (insertTagsError) throw insertTagsError;
      }

      setEMessage('Transacción actualizada.');
      setEditOpen(false);
      setReload((value) => value + 1);
      // Index recalcula presupuestos con esta transacción actualizada.
      notificarCambio();
    } catch (saveError: unknown) {
      setESaving(
        `No se pudo guardar: ${
          saveError instanceof Error ? saveError.message : 'Error desconocido'
        }`
      );
    }
  }

  function eliminarTransaccion(tx: TransactionDetail) {
    if (tx.transferencia) {
      if (
        tx.total !== null &&
        tx.transferencia.saldoDestino !== null &&
        tx.transferencia.saldoDestino - tx.total < 0
      ) {
        setTransferError(
          `No se puede eliminar: la cuenta de destino quedaría en ${formatChileanPesos(
            tx.transferencia.saldoDestino - tx.total
          )}. Las cuentas no pueden quedar en negativo.`
        );
        return;
      }
      setTransferError('');
      confirmar(
        'Eliminar transferencia',
        `¿Eliminar la transferencia "${tx.transferencia.origenCuenta} → ${tx.transferencia.destinoCuenta}"? Se eliminarán ambos movimientos. Esta acción no se puede deshacer.`,
        () => {
          void (async () => {
            setTransferSaving(true);
            try {
              const { error: deleteError } = await supabase.rpc('eliminar_transferencia', {
                p_gasto_id: Number(tx.transferencia?.gastoId),
                p_ingreso_id: Number(tx.transferencia?.ingresoId),
              });
              if (deleteError) throw deleteError;
              setTransferEditOpen(false);
              setTransferEdit(null);
              setReload((value) => value + 1);
              notificarCambio();
            } catch (deleteError: unknown) {
              setTransferError(
                `No se pudo eliminar la transferencia: ${
                  deleteError instanceof Error
                    ? deleteError.message
                    : 'Error desconocido'
                }`
              );
            } finally {
              setTransferSaving(false);
            }
          })();
        }
      );
      return;
    }
    if (tx.creditoConsumoId !== null) {
      setEDeleteError(
        'El desembolso del crédito se administra desde Mi cuenta y no se puede eliminar aquí.'
      );
      return;
    }
    // Borrar un ingreso le resta ese monto a la cuenta, que no puede quedar en negativo.
    // Se revisa antes de borrar sus artículos/etiquetas, para no dejarlo a medias.
    if (
      tx.type === 'ingreso' &&
      tx.accountBalance !== null &&
      tx.total !== null &&
      tx.accountBalance - tx.total < 0
    ) {
      setEDeleteError(
        `No se puede eliminar: la cuenta "${tx.account ?? 'sin nombre'}" quedaría en ${formatChileanPesos(
          tx.accountBalance - tx.total
        )}. Las cuentas no pueden quedar en negativo.`
      );
      return;
    }
    setEDeleteError('');
    confirmar(
      'Eliminar transacción',
      `¿Eliminar esta transacción${tx.merchant ? ` de "${tx.merchant}"` : ''}? Se borrarán también sus artículos y etiquetas. Esta acción no se puede deshacer.`,
      () => {
        void (async () => {
          const transaccionId = Number(tx.id);
          if (!Number.isFinite(transaccionId)) return;
          await supabase
            .from('transaccion_etiquetas')
            .delete()
            .eq('transaccion_id', transaccionId);
          await supabase
            .from('transaccion_items')
            .delete()
            .eq('transaccion_id', transaccionId);
          const { error: deleteError } = await supabase
            .from('transacciones')
            .delete()
            .eq('id', transaccionId);
          if (deleteError) {
            setEDeleteError(`No se pudo eliminar: ${deleteError.message}`);
            return;
          }
          setEditOpen(false);
          setESaving('');
          setEMessage('Transacción eliminada.');
          setReload((value) => value + 1);
          // Index y presupuestos dejan de contar esta transacción.
          notificarCambio();
        })();
      }
    );
  }

  async function exportarDatos(formato: 'csv' | 'xlsx') {
    if (!user || exportingFormat || transactionsLoading) return;
    if (error) {
      setExportError(`No se puede exportar hasta cargar los movimientos: ${error}`);
      return;
    }

    setExportingFormat(formato);
    setExportMessage('');
    setExportError('');

    try {
      const [cuentasResult, creditosResult] = await Promise.all([
        supabase
          .from('cuentas')
          .select('*')
          .eq('user_id', user.id)
          .order('id'),
        supabase
          .from('creditos_consumo')
          .select(
            'id, cuenta_id, monto, numero_cuotas, tasa_mensual, valor_cuota, fecha_desembolso, fecha_primer_pago, cae_anual'
          )
          .eq('user_id', user.id)
          .order('creado_en', { ascending: false }),
      ]);
      const cuentas = rowsOrThrow(cuentasResult.data, cuentasResult.error);
      const creditos = rowsOrThrow(creditosResult.data, creditosResult.error);
      const creditIds = creditos
        .map((credito) => readId(credito, 'id'))
        .filter((id): id is DatabaseId => id !== null);
      const recurrentesResult = creditIds.length
        ? await supabase
            .from('recurrentes')
            .select('credito_consumo_id, ultimo_periodo')
            .eq('user_id', user.id)
            .in('credito_consumo_id', creditIds)
        : { data: [], error: null };
      const recurrentes = rowsOrThrow(
        recurrentesResult.data,
        recurrentesResult.error
      );
      const ultimoPeriodoPorCredito = new Map(
        recurrentes.flatMap((recurrente) => {
          const creditoId = readId(recurrente, 'credito_consumo_id');
          if (creditoId === null) return [];
          return [
            [
              String(creditoId),
              readText(recurrente, 'ultimo_periodo'),
            ] as const,
          ];
        })
      );
      const cuentasPorId = new Map(
        cuentas.flatMap((cuenta) => {
          const id = readId(cuenta, 'id');
          return id === null ? [] : [[String(id), cuenta] as const];
        })
      );

      const movimientosTable: ExportTable = {
        name: 'Movimientos',
        headers: [
          'ID',
          'Fecha',
          'Tipo',
          'Descripción',
          'Monto',
          'Cuenta',
          'Tipo de cuenta',
          'Banco',
          'Cuenta de origen',
          'Cuenta de destino',
          'Categoría',
          'Subcategoría',
          'Etiquetas',
          'Artículos',
          'Frecuencia',
        ],
        rows: transaccionesFiltradas.map((tx) => [
          tx.transferencia
            ? `${tx.transferencia.gastoId}/${tx.transferencia.ingresoId}`
            : tx.id,
          tx.date?.slice(0, 10) ?? '',
          tx.transferencia ? 'Transferencia' : tx.type ?? '',
          tituloTransaccion(tx),
          tx.total,
          tx.transferencia ? '' : tx.account ?? '',
          tx.transferencia ? '' : tx.accountType ?? '',
          tx.transferencia ? '' : tx.bank ?? '',
          tx.transferencia?.origenCuenta ?? '',
          tx.transferencia?.destinoCuenta ?? '',
          tx.category ?? '',
          tx.subcategory ?? '',
          tx.tags.join(', '),
          tx.items
            .map((item) => {
              const clasificacion = [item.category, item.subcategory]
                .filter(Boolean)
                .join(' > ');
              const precio =
                item.price === null ? '' : ` (${item.price})`;
              const categoria = clasificacion ? ` [${clasificacion}]` : '';
              const etiquetas = item.tags.length
                ? ` ${item.tags.join(' ')}`
                : '';
              return `${item.product}${precio}${categoria}${etiquetas}`;
            })
            .join(' | '),
          tx.frequency ?? '',
        ]),
      };
      const cuentasTable: ExportTable = {
        name: 'Cuentas',
        headers: [
          'ID',
          'Nombre',
          'Tipo',
          'Banco',
          'Saldo actual',
          'Cupo',
          'Día de corte',
          'Día de pago',
          'Tasa de crecimiento',
        ],
        rows: cuentas.map((cuenta) => [
          readId(cuenta, 'id'),
          readText(cuenta, 'nombre') ?? '',
          readText(cuenta, 'tipo') ?? '',
          readText(cuenta, 'banco') ?? '',
          readAmount(cuenta, 'saldo_actual'),
          readAmount(cuenta, 'cupo'),
          readAmount(cuenta, 'dia_corte'),
          readAmount(cuenta, 'dia_pago'),
          readAmount(cuenta, 'tasa_crecimiento'),
        ]),
      };
      const creditosTable: ExportTable = {
        name: 'Creditos',
        headers: [
          'ID',
          'Banco de la cuenta asociada',
          'Monto desembolsado',
          'Fecha de desembolso',
          'Primera cuota',
          'Número de cuotas',
          'Cuota mensual',
          'Costo total',
          'Cuotas pagadas',
          'Cuotas restantes',
          'Tasa mensual',
          'CAE',
        ],
        rows: creditos.map((credito) => {
          const id = readId(credito, 'id');
          const cuentaId = readId(credito, 'cuenta_id');
          const monto = readAmount(credito, 'monto');
          const numeroCuotas = readAmount(credito, 'numero_cuotas');
          const valorCuota = readAmount(credito, 'valor_cuota');
          const fechaDesembolso = readText(credito, 'fecha_desembolso');
          const fechaPrimerPago = readText(credito, 'fecha_primer_pago');
          const pagadas =
            id !== null && fechaPrimerPago !== null && numeroCuotas !== null
              ? cuotasCreditoPagadas(
                  fechaPrimerPago,
                  numeroCuotas,
                  ultimoPeriodoPorCredito.get(String(id)) ?? null
                )
              : null;
          const cuenta =
            cuentaId === null
              ? undefined
              : cuentasPorId.get(String(cuentaId));
          return [
            id,
            readText(cuenta ?? {}, 'banco') ?? '',
            monto,
            fechaDesembolso ?? '',
            fechaPrimerPago ?? '',
            numeroCuotas,
            valorCuota,
            valorCuota !== null && numeroCuotas !== null
              ? valorCuota * numeroCuotas
              : null,
            pagadas,
            pagadas !== null && numeroCuotas !== null
              ? numeroCuotas - pagadas
              : null,
            readAmount(credito, 'tasa_mensual'),
            readAmount(credito, 'cae_anual'),
          ];
        }),
      };
      const tables = [movimientosTable, cuentasTable, creditosTable];
      const fechaArchivo = formatFecha(new Date());
      let fileName: string;
      let fileBytes: Uint8Array;
      let mimeType: string;

      if (formato === 'csv') {
        fileName = `bitacorafin_${fechaArchivo}.zip`;
        mimeType = 'application/zip';
        fileBytes = zipSync(
          Object.fromEntries(
            tables.map((table) => [
              `${table.name
                .toLowerCase()
                .normalize('NFD')
                .replace(/[\u0300-\u036f]/g, '')}.csv`,
              strToU8(`\uFEFF${csvTable(table)}`),
            ])
          ),
          { level: 6 }
        );
      } else {
        fileName = `bitacorafin_${fechaArchivo}.xlsx`;
        mimeType =
          'application/vnd.openxmlformats-officedocument.spreadsheetml.sheet';
        const workbook = XLSX.utils.book_new();
        tables.forEach((table) => {
          const rows = table.rows.map((row) =>
            row.map((value) =>
              typeof value === 'string' ? safeSpreadsheetText(value) : value
            )
          );
          const worksheet = XLSX.utils.aoa_to_sheet([
            table.headers,
            ...rows,
          ]);
          worksheet['!cols'] = table.headers.map((header) => ({
            wch: Math.min(Math.max(header.length + 2, 14), 36),
          }));
          XLSX.utils.book_append_sheet(workbook, worksheet, table.name);
        });
        const workbookData = XLSX.write(workbook, {
          bookType: 'xlsx',
          type: 'array',
        });
        fileBytes =
          workbookData instanceof Uint8Array
            ? workbookData
            : new Uint8Array(workbookData);
      }

      if (Platform.OS === 'web') {
        const buffer = new ArrayBuffer(fileBytes.byteLength);
        new Uint8Array(buffer).set(fileBytes);
        const blob = new Blob([buffer], { type: mimeType });
        const url = URL.createObjectURL(blob);
        const anchor = document.createElement('a');
        anchor.href = url;
        anchor.download = fileName;
        document.body.appendChild(anchor);
        anchor.click();
        anchor.remove();
        window.setTimeout(() => URL.revokeObjectURL(url), 1000);
      } else {
        if (!(await Sharing.isAvailableAsync())) {
          throw new Error('Compartir archivos no está disponible en este dispositivo.');
        }
        const file = new File(Paths.cache, fileName);
        file.create({ intermediates: true, overwrite: true });
        file.write(fileBytes);
        await Sharing.shareAsync(file.uri, {
          mimeType,
          dialogTitle:
            formato === 'csv'
              ? 'Compartir exportación CSV'
              : 'Compartir archivo Excel',
        });
      }

      setExportMessage(
        formato === 'csv'
          ? 'Listo: ZIP con CSV de movimientos, cuentas y créditos generado.'
          : 'Listo: Excel con hojas de movimientos, cuentas y créditos generado.'
      );
    } catch (exportError: unknown) {
      setExportError(
        `No se pudo exportar la información: ${
          exportError instanceof Error
            ? exportError.message
            : 'Error desconocido'
        }`
      );
    } finally {
      setExportingFormat(null);
    }
  }

  const subcategoriaOptionsFiltradas = subcategoriaOptions.filter(
    (sub) => sub.categoryId === eCategoriaId
  );
  const eSubcatOptions = subcategoriaOptionsFiltradas;
  const categoriasEdicion = categoriaOptions.filter((categoria) =>
    eTipo === 'ingreso'
      ? esCategoriaIngreso(categoria.nombre)
      : !esCategoriaIngreso(categoria.nombre)
  );
  const categoriasArticulosEdicion = categoriaOptions.filter(
    (categoria) => !esCategoriaIngreso(categoria.nombre)
  );
  // Chips inactivos con buen contraste en ambos temas (igual que en ingresos-gastos)
  const chipInactivo = [
    styles.chip,
    {
      borderColor: colorScheme === 'dark' ? '#94a3b8' : '#c7d2fe',
      backgroundColor: colorScheme === 'dark' ? '#1e293b' : '#e0e7ff',
    },
  ];
  const chipTextoInactivo = [
    { fontSize: 13, fontWeight: '600' as const },
    { color: colorScheme === 'dark' ? '#e2e8f0' : '#4338ca' },
  ];
  // Tarjeta de artículo: gris azulado que armoniza con los chips y los inputs
  const itemCardStyle = [
    styles.itemEditCard,
    colorScheme === 'dark'
      ? { backgroundColor: '#1e293b', borderColor: '#334155' }
      : { backgroundColor: '#f1f5f9', borderColor: '#e2e8f0' },
  ];
  // Botón "Eliminar artículo": rojo sólido compacto (ocupa solo lo del texto)
  const eliminarItemStyle = [
    styles.miniBotonEliminar,
    { backgroundColor: colorScheme === 'dark' ? '#7f1d1d' : '#b91c1c' },
  ];
  const eliminarItemTextStyle = [
    styles.miniBotonEliminarText,
    { color: colorScheme === 'dark' ? '#fecaca' : '#ffffff' },
  ];
  const inputColors = {
    borderColor: colorScheme === 'dark' ? '#4b5563' : '#d1d5db',
    backgroundColor: colorScheme === 'dark' ? '#111827' : '#ffffff',
    color: colorScheme === 'dark' ? '#f9fafb' : '#111827',
  };
  const inputStyle = [
    styles.input,
    {
      borderColor: inputColors.borderColor,
      backgroundColor: inputColors.backgroundColor,
      color: inputColors.color,
    },
  ];
  const inputBoxStyle = [
    styles.input,
    {
      borderColor: inputColors.borderColor,
      backgroundColor: inputColors.backgroundColor,
    },
  ];

  if (loading) {
    return (
      <View style={styles.centered}>
        <ActivityIndicator size="large" color="#4f46e5" />
      </View>
    );
  }

  if (!user && !error) {
    return <Redirect href="/(auth)/login" />;
  }

  return (
    <ScrollView ref={scrollRef} contentContainerStyle={styles.container}>
      <Text style={styles.heading}>Transacciones</Text>
      <Text style={styles.subtitle} lightColor="#6b7280" darkColor="#9ca3af">
        Historial de movimientos de tu cuenta
      </Text>

      <View
        style={styles.exportActions}
        lightColor="transparent"
        darkColor="transparent"
      >
        <TouchableOpacity
          accessibilityRole="button"
          accessibilityLabel="Exportar CSV de movimientos, cuentas y créditos"
          onPress={() => void exportarDatos('csv')}
          disabled={exportingFormat !== null || transactionsLoading}
          style={[
            styles.exportButton,
            (exportingFormat !== null || transactionsLoading) &&
              styles.exportButtonDisabled,
          ]}
        >
          <Text style={styles.exportButtonText}>
            {exportingFormat === 'csv' ? 'Preparando CSV...' : 'Exportar CSV'}
          </Text>
        </TouchableOpacity>
        <TouchableOpacity
          accessibilityRole="button"
          accessibilityLabel="Exportar Excel de movimientos, cuentas y créditos"
          onPress={() => void exportarDatos('xlsx')}
          disabled={exportingFormat !== null || transactionsLoading}
          style={[
            styles.exportButton,
            styles.exportExcelButton,
            (exportingFormat !== null || transactionsLoading) &&
              styles.exportButtonDisabled,
          ]}
        >
          <Text style={styles.exportButtonText}>
            {exportingFormat === 'xlsx' ? 'Preparando Excel...' : 'Exportar Excel'}
          </Text>
        </TouchableOpacity>
      </View>
      <Text style={styles.exportHint} lightColor="#6b7280" darkColor="#9ca3af">
        Los movimientos respetan los filtros activos. El CSV se descarga como ZIP con tres archivos.
      </Text>
      {exportError ? (
        <Text style={styles.error} lightColor="#b91c1c" darkColor="#fca5a5">
          {exportError}
        </Text>
      ) : exportMessage ? (
        <Text style={styles.exportSuccess} lightColor="#15803d" darkColor="#34d399">
          {exportMessage}
        </Text>
      ) : null}

      {transactionsLoading ? (
        <View style={styles.messageCard} lightColor="#ffffff" darkColor="#1f2937">
          <ActivityIndicator size="large" color="#4f46e5" />
          <Text style={styles.message} lightColor="#6b7280" darkColor="#9ca3af">
            Cargando transacciones...
          </Text>
        </View>
      ) : error ? (
        <View style={styles.messageCard} lightColor="#ffffff" darkColor="#1f2937">
          <Text style={styles.error} lightColor="#b91c1c" darkColor="#fca5a5">
            {error}
          </Text>
          <TouchableOpacity
            accessibilityRole="button"
            onPress={() => setReload((value) => value + 1)}
            style={styles.retryButton}
          >
            <Text style={styles.retryText}>Reintentar</Text>
          </TouchableOpacity>
        </View>
      ) : transactions.length === 0 ? (
        <>
          <View style={styles.toggleContainer}>
            <TouchableOpacity
              onPress={() => setVista('movimientos')}
              style={[styles.toggleButton, vista === 'movimientos' && styles.toggleButtonActive]}
            >
              <Text style={vista === 'movimientos' ? styles.toggleTextActive : styles.toggleText}>
                Movimientos
              </Text>
            </TouchableOpacity>
            <TouchableOpacity
              onPress={() => setVista('resumen')}
              style={[styles.toggleButton, vista === 'resumen' && styles.toggleButtonActive]}
            >
              <Text style={vista === 'resumen' ? styles.toggleTextActive : styles.toggleText}>
                Resumen
              </Text>
            </TouchableOpacity>
          </View>
          {vista === 'resumen' && user?.id ? (
            <>
              <View style={styles.card} lightColor="#ffffff" darkColor="#1f2937">
                <Text style={styles.sectionTitle}>Promedios de gastos</Text>
                <PromediosGastos
                  movimientos={movimientosDesglose}
                  colorScheme={colorScheme === 'dark' ? 'dark' : 'light'}
                />
              </View>
              <View style={styles.card} lightColor="#ffffff" darkColor="#1f2937">
                <Text style={styles.sectionTitle}>Proyección de saldo</Text>
                <ProyeccionSaldo
                  userId={user.id}
                  cuentas={cuentasGrafico}
                  movimientosHistoricos={movimientosDesglose}
                  colorScheme={colorScheme === 'dark' ? 'dark' : 'light'}
                />
              </View>
            </>
          ) : (
            <View style={styles.messageCard} lightColor="#ffffff" darkColor="#1f2937">
              <Text style={styles.message} lightColor="#6b7280" darkColor="#9ca3af">
                Todavía no tienes transacciones registradas.
              </Text>
            </View>
          )}
        </>
      ) : (
        <>
          <View style={styles.toggleContainer}>
            <TouchableOpacity onPress={() => setVista('movimientos')} style={[styles.toggleButton, vista === 'movimientos' && styles.toggleButtonActive]}>
              <Text style={vista === 'movimientos' ? styles.toggleTextActive : styles.toggleText}>Movimientos</Text>
            </TouchableOpacity>
            <TouchableOpacity onPress={() => setVista('resumen')} style={[styles.toggleButton, vista === 'resumen' && styles.toggleButtonActive]}>
              <Text style={vista === 'resumen' ? styles.toggleTextActive : styles.toggleText}>Resumen</Text>
            </TouchableOpacity>
          </View>

          {vista === 'resumen' ? (
            <>
              {([
                { modo: 'resultado', titulo: 'Estado de resultados' },
                { modo: 'ingresos', titulo: 'Ingresos' },
                { modo: 'gastos', titulo: 'Gastos' },
              ] as const).map(({ modo, titulo }) => (
                <View key={modo} style={styles.card} lightColor="#ffffff" darkColor="#1f2937">
                  <Text style={styles.sectionTitle}>{titulo}</Text>
                  <GraficoEstadoResultado
                    modo={modo}
                    movimientos={movimientosGrafico}
                    cuentas={cuentasGrafico}
                    colorScheme={colorScheme === 'dark' ? 'dark' : 'light'}
                  />
                </View>
              ))}
              <View style={styles.card} lightColor="#ffffff" darkColor="#1f2937">
                <Text style={styles.sectionTitle}>Desglose de gastos</Text>
                <GraficoGastosPorGrupo
                  movimientos={movimientosDesglose}
                  colorScheme={colorScheme === 'dark' ? 'dark' : 'light'}
                  onSeleccionar={verMovimientosDeGrupo}
                />
              </View>
              <View style={styles.card} lightColor="#ffffff" darkColor="#1f2937">
                <Text style={styles.sectionTitle}>Promedios de gastos</Text>
                <PromediosGastos
                  movimientos={movimientosDesglose}
                  colorScheme={colorScheme === 'dark' ? 'dark' : 'light'}
                />
              </View>
              {user?.id ? (
                <View style={styles.card} lightColor="#ffffff" darkColor="#1f2937">
                  <Text style={styles.sectionTitle}>Proyección de saldo</Text>
                  <ProyeccionSaldo
                    userId={user.id}
                    cuentas={cuentasGrafico}
                    movimientosHistoricos={movimientosDesglose}
                    colorScheme={colorScheme === 'dark' ? 'dark' : 'light'}
                  />
                </View>
              ) : null}
            </>
          ) : (
            <>
            <View style={styles.card} lightColor="#ffffff" darkColor="#1f2937">
              <TouchableOpacity
                accessibilityRole="button"
                onPress={() => setFiltrosAbiertos((v) => !v)}
                style={styles.filtrosHeader}
              >
                <Text style={styles.sectionTitle}>
                  {filtrosAbiertos ? '▾' : '▸'} Filtros
                  {filtrosActivos ? ` (${filtrosActivos})` : ''}
                </Text>
                <Text style={styles.filtrosConteo} lightColor="#6b7280" darkColor="#9ca3af">
                  {transaccionesFiltradas.length} de {transactions.length}
                </Text>
              </TouchableOpacity>

              <View style={styles.filtroTotales} lightColor="transparent" darkColor="transparent">
                <Text style={styles.filtroTotal} lightColor="#b91c1c" darkColor="#f87171">
                  Gastos {formatChileanPesos(totalesFiltrados.gasto)}
                </Text>
                <Text style={styles.filtroTotal} lightColor="#15803d" darkColor="#34d399">
                  Ingresos {formatChileanPesos(totalesFiltrados.ingreso)}
                </Text>
                {totalesFiltrados.transferencia > 0 ? (
                  <Text style={styles.filtroTotal} lightColor="#6b7280" darkColor="#9ca3af">
                    Transferencias {formatChileanPesos(totalesFiltrados.transferencia)}
                  </Text>
                ) : null}
              </View>

              {filtrosAbiertos ? (
                <View lightColor="transparent" darkColor="transparent">
                  <Text style={styles.filtroLabel} lightColor="#6b7280" darkColor="#9ca3af">
                    Fecha
                  </Text>
                  <View style={styles.filtroFechas} lightColor="transparent" darkColor="transparent">
                    {([
                      { texto: 'Desde', valor: fDesde, cambiar: setFDesde },
                      { texto: 'Hasta', valor: fHasta, cambiar: setFHasta },
                    ] as const).map((campo) => (
                      <View key={campo.texto} style={styles.filtroFecha} lightColor="transparent" darkColor="transparent">
                        <Text style={styles.filtroSubLabel} lightColor="#6b7280" darkColor="#9ca3af">
                          {campo.texto}
                        </Text>
                        <View style={styles.filtroFechaFila} lightColor="transparent" darkColor="transparent">
                          <View style={{ flex: 1 }} lightColor="transparent" darkColor="transparent">
                            <SelectorFecha
                              valor={campo.valor}
                              alCambiar={campo.cambiar}
                              contenedorEstilo={inputBoxStyle}
                              textoEstilo={{ color: inputColors.color }}
                              accesibilidadLabel={`Fecha ${campo.texto.toLowerCase()}`}
                            />
                          </View>
                          {campo.valor ? (
                            <TouchableOpacity
                              accessibilityLabel={`Quitar fecha ${campo.texto.toLowerCase()}`}
                              onPress={() => campo.cambiar('')}
                              style={styles.filtroQuitar}
                            >
                              <Text lightColor="#6b7280" darkColor="#9ca3af">✕</Text>
                            </TouchableOpacity>
                          ) : null}
                        </View>
                      </View>
                    ))}
                  </View>

                  <Text style={styles.filtroLabel} lightColor="#6b7280" darkColor="#9ca3af">
                    Tipo
                  </Text>
                  <ScrollView horizontal showsHorizontalScrollIndicator={false} contentContainerStyle={styles.chipRow} style={styles.chipScroll}>
                    {([
                      { valor: null, texto: 'Todos' },
                      { valor: 'gasto', texto: 'Gasto' },
                      { valor: 'ingreso', texto: 'Ingreso' },
                      { valor: 'transferencia', texto: 'Transferencia' },
                    ] as const).map((o) => (
                      <TouchableOpacity
                        key={o.texto}
                        onPress={() => setFTipo(o.valor)}
                        style={[chipInactivo, fTipo === o.valor && styles.chipActivo]}
                      >
                        <Text style={[chipTextoInactivo, fTipo === o.valor ? styles.chipTextActivo : null]}>
                          {o.texto}
                        </Text>
                      </TouchableOpacity>
                    ))}
                  </ScrollView>

                  <Text style={styles.filtroLabel} lightColor="#6b7280" darkColor="#9ca3af">
                    Cuenta
                  </Text>
                  <ScrollView horizontal showsHorizontalScrollIndicator={false} contentContainerStyle={styles.chipRow} style={styles.chipScroll}>
                    {[null, ...opcionesCuenta].map((cuenta) => {
                      const id = cuenta?.id ?? null;
                      const activo = fCuenta === id;
                      return (
                        <TouchableOpacity
                          key={id ?? '__todas'}
                          onPress={() => setFCuenta(id)}
                          style={[chipInactivo, activo && styles.chipActivo]}
                        >
                          <Text style={[chipTextoInactivo, activo ? styles.chipTextActivo : null]}>
                            {cuenta?.nombre ?? 'Todas'}
                          </Text>
                        </TouchableOpacity>
                      );
                    })}
                  </ScrollView>

                  <Text style={styles.filtroLabel} lightColor="#6b7280" darkColor="#9ca3af">
                    Categoría
                  </Text>
                  <ScrollView horizontal showsHorizontalScrollIndicator={false} contentContainerStyle={styles.chipRow} style={styles.chipScroll}>
                    {[null, ...opcionesCategoria].map((categoria) => (
                      <TouchableOpacity
                        key={categoria ?? '__todas'}
                        onPress={() => {
                          setFCategoria(categoria);
                          setFSubcategoria(null);
                        }}
                        style={[chipInactivo, fCategoria === categoria && styles.chipActivo]}
                      >
                        <Text style={[chipTextoInactivo, fCategoria === categoria ? styles.chipTextActivo : null]}>
                          {categoria === null ? 'Todas' : categoria || 'Sin categoría'}
                        </Text>
                      </TouchableOpacity>
                    ))}
                  </ScrollView>

                  <Text style={styles.filtroLabel} lightColor="#6b7280" darkColor="#9ca3af">
                    Subcategoría
                  </Text>
                  <ScrollView horizontal showsHorizontalScrollIndicator={false} contentContainerStyle={styles.chipRow} style={styles.chipScroll}>
                    {[null, ...opcionesSubcategoria].map((sub) => {
                      const clave = sub?.clave ?? null;
                      const activo = fSubcategoria === clave;
                      return (
                        <TouchableOpacity
                          key={clave ?? '__todas'}
                          onPress={() => setFSubcategoria(clave)}
                          style={[chipInactivo, activo && styles.chipActivo]}
                        >
                          <Text style={[chipTextoInactivo, activo ? styles.chipTextActivo : null]}>
                            {sub === null
                              ? 'Todas'
                              : fCategoria === null && sub.categoria
                                ? `${sub.nombre} · ${sub.categoria}`
                                : sub.nombre}
                          </Text>
                        </TouchableOpacity>
                      );
                    })}
                  </ScrollView>

                  <Text style={styles.filtroLabel} lightColor="#6b7280" darkColor="#9ca3af">
                    Etiquetas
                  </Text>
                  <ScrollView horizontal showsHorizontalScrollIndicator={false} contentContainerStyle={styles.chipRow} style={styles.chipScroll}>
                    <TouchableOpacity
                      onPress={() => setFEtiquetas([])}
                      style={[chipInactivo, fEtiquetas.length === 0 && styles.chipActivo]}
                    >
                      <Text style={[chipTextoInactivo, fEtiquetas.length === 0 ? styles.chipTextActivo : null]}>
                        Todas
                      </Text>
                    </TouchableOpacity>
                    {opcionesEtiqueta.map((etiqueta) => {
                      const activo = fEtiquetas.includes(etiqueta);
                      return (
                        <TouchableOpacity
                          key={etiqueta || '__sin'}
                          onPress={() =>
                            setFEtiquetas((actual) =>
                              activo ? actual.filter((e) => e !== etiqueta) : [...actual, etiqueta]
                            )
                          }
                          style={[chipInactivo, activo && styles.chipActivo]}
                        >
                          <Text style={[chipTextoInactivo, activo ? styles.chipTextActivo : null]}>
                            {etiqueta || 'Sin etiqueta'}
                          </Text>
                        </TouchableOpacity>
                      );
                    })}
                  </ScrollView>

                  {filtrosActivos ? (
                    <TouchableOpacity onPress={limpiarFiltros} style={styles.filtroLimpiar}>
                      <Text style={styles.filtroLimpiarTexto}>Limpiar filtros</Text>
                    </TouchableOpacity>
                  ) : null}
                </View>
              ) : null}
            </View>

            {transaccionesFiltradas.length === 0 ? (
              <View style={styles.messageCard} lightColor="#ffffff" darkColor="#1f2937">
                <Text style={styles.message} lightColor="#6b7280" darkColor="#9ca3af">
                  Ningún movimiento coincide con los filtros.
                </Text>
              </View>
            ) : null}

            {transaccionesFiltradas.map((transaction) => (
          <View
            key={transaction.id}
            style={styles.card}
            lightColor="#ffffff"
            darkColor="#1f2937"
          >
            <View style={styles.cardHeader} lightColor="transparent" darkColor="transparent">
              <View
                style={styles.cardHeaderTitle}
                lightColor="transparent"
                darkColor="transparent"
              >
                <Text style={styles.date} lightColor="#6b7280" darkColor="#9ca3af">
                  {formatDate(transaction.date)}
                </Text>
                <Text style={styles.merchant}>{tituloTransaccion(transaction)}</Text>
              </View>
              <View style={{flexDirection:'row',gap:8}} lightColor="transparent" darkColor="transparent">
                <Text style={styles.total}>
                  {formatAmount(transaction.total)}
                </Text>
                <TouchableOpacity
                  onPress={() => abrirEdicion(transaction)}
                  disabled={transaction.creditoConsumoId !== null}
                  style={[
                    styles.editButton,
                    { backgroundColor: '#4f46e5', borderColor: '#4f46e5' },
                    transaction.creditoConsumoId !== null && { opacity: 0.6 },
                  ]}
                >
                  <Text style={[styles.editButtonText, { color: '#ffffff' }]}>
                    {transaction.creditoConsumoId !== null ? 'Crédito' : '✎ Editar'}
                  </Text>
                </TouchableOpacity>
              </View>
            </View>

            <View
              style={styles.separator}
              lightColor="#e5e7eb"
              darkColor="#374151"
            />

            <View style={styles.detailsGrid} lightColor="transparent" darkColor="transparent">
              <Detail label="Fecha de transacción" value={formatDate(transaction.date)} fullWidth />
              <Detail
                label="Tipo"
                value={
                  transaction.transferencia
                    ? 'Transferencia'
                    : transaction.creditoConsumoId !== null
                      ? 'Desembolso de crédito (no es ingreso)'
                      : transaction.type
                }
              />
              {transaction.transferencia ? (
                <>
                  <Detail
                    label="Cuenta de origen"
                    value={transaction.transferencia.origenCuenta}
                  />
                  <Detail
                    label="Cuenta de destino"
                    value={transaction.transferencia.destinoCuenta}
                  />
                </>
              ) : null}
              <Detail label="Categoría" value={transaction.category} />
              <Detail label="Subcategoría" value={transaction.subcategory} />
              <Detail label="Cuenta" value={transaction.account} />
              <Detail label="Banco" value={transaction.bank} />
              <Detail label="Tipo de cuenta" value={transaction.accountType} />
              <Detail
                label={
                  transaction.accountType === 'credito'
                    ? 'Cupo disponible'
                    : 'Saldo de la cuenta'
                }
                value={
                  transaction.accountBalance === null
                    ? null
                    : formatAmount(transaction.accountBalance)
                }
              />
              <Detail label="Frecuencia" value={transaction.frequency} />
              {transaction.extraDetails.map((detail) => (
                <Detail
                  key={`${transaction.id}-${detail.label}`}
                  label={detail.label}
                  value={detail.value}
                />
              ))}
            </View>

            {transaction.items.length > 0 ? (
              <>
                <Text style={styles.sectionTitle}>Artículos</Text>
                {transaction.items.map((item, index) => (
                  <View
                    key={`${transaction.id}-item-${index}`}
                    style={styles.itemContainer}
                    lightColor="transparent"
                    darkColor="transparent"
                  >
                    <View
                      style={styles.itemRow}
                      lightColor="transparent"
                      darkColor="transparent"
                    >
                      <Text style={styles.itemName}>{item.product}</Text>
                      <Text style={styles.itemPrice}>
                        {formatAmount(item.price)}
                      </Text>
                    </View>
                    {item.category || item.subcategory || item.tags.length > 0 ? (
                      <Text
                        style={styles.itemMetadata}
                        lightColor="#6b7280"
                        darkColor="#9ca3af"
                      >
                        {[item.category, item.subcategory]
                          .filter(Boolean)
                          .join(' · ')}
                        {item.tags.length > 0
                          ? `${item.category || item.subcategory ? ' · ' : ''}${item.tags
                              // Cada string ya trae su "#" o icono propio
                              .join(' ')}`
                          : ''}
                      </Text>
                    ) : null}
                  </View>
                ))}
              </>
            ) : null}

            {transaction.tags.length > 0 ? (
              <View style={styles.tags} lightColor="transparent" darkColor="transparent">
                {transaction.tags.map((tag) => (
                  <Text
                    key={`${transaction.id}-${tag}`}
                    style={[
                      styles.tag,
                      {
                        backgroundColor:
                          colorScheme === 'dark' ? '#3730a3' : '#e0e7ff',
                      },
                    ]}
                    lightColor="#4338ca"
                    darkColor="#c7d2fe"
                  >
                    {tag}
                  </Text>
                ))}
              </View>
            ) : null}
          </View>
        ))}
            </>
      )}
        </>
      )}

      <Modal
        visible={editOpen}
        transparent
        animationType="fade"
        onRequestClose={() => setEditOpen(false)}
      >
        <TouchableOpacity
          style={styles.modalBackdrop}
          activeOpacity={1}
          onPress={() => setEditOpen(false)}
        >
          <TouchableOpacity activeOpacity={1} onPress={() => {}}>
            <View style={{ maxHeight: '85%', overflow: 'hidden' }} lightColor="transparent" darkColor="transparent">
            <ScrollView contentContainerStyle={{ padding: 24, paddingBottom: 36 }} style={{ maxHeight: 600 }} showsVerticalScrollIndicator={false}>
            <View
              style={[
                styles.modalCard,
                colorScheme === 'dark'
                  ? { backgroundColor: '#111827' }
                  : { backgroundColor: '#ffffff' },
              ]}
            >
              <Text style={styles.modalTitle}>Editar transacción</Text>
              <Text
                style={styles.modalSub}
                lightColor="#6b7280"
                darkColor="#9ca3af"
              >
                {editTx?.merchant ?? 'Sin comercio'} ·{' '}
                {formatAmount(editTx?.total ?? null)}
              </Text>

              <View
                style={styles.chipRow}
                lightColor="transparent"
                darkColor="transparent"
              >
                {(['gasto', 'ingreso'] as const).map((tipoOpcion) => (
                  <TouchableOpacity
                    key={tipoOpcion}
                    accessibilityRole="button"
                    onPress={() => {
                      if (eTipo !== tipoOpcion) {
                        setECategoriaId(null);
                        setESubcatId(null);
                      }
                      setETipo(tipoOpcion);
                    }}
                    style={[chipInactivo, eTipo === tipoOpcion && styles.chipActivo]}
                  >
                    <Text
                      style={[
                        chipTextoInactivo,
                        eTipo === tipoOpcion ? styles.chipTextActivo : null,
                      ]}
                    >
                      {tipoOpcion === 'gasto' ? '⬇️ Gasto' : '⬆️ Ingreso'}
                    </Text>
                  </TouchableOpacity>
                ))}
              </View>

              <TextInput
                style={inputStyle}
                value={eNombre}
                onChangeText={setENombre}
                placeholder="Comercio (ej: Panadería La Espiga)"
                placeholderTextColor={
                  colorScheme === 'dark' ? '#9ca3af' : '#6b7280'
                }
                autoCapitalize="sentences"
              />
              <TextInput
                style={inputStyle}
                value={eMonto}
                onChangeText={setEMonto}
                placeholder="Monto (ej: 12.990)"
                placeholderTextColor={
                  colorScheme === 'dark' ? '#9ca3af' : '#6b7280'
                }
                keyboardType={Platform.OS === 'web' ? 'default' : 'numeric'}
              />

              <SelectorFecha
                valor={eFecha}
                alCambiar={setEFecha}
                contenedorEstilo={inputBoxStyle}
                textoEstilo={[
                  { fontSize: 16, color: colorScheme === 'dark' ? '#f9fafb' : '#111827' },
                ]}
                accesibilidadLabel="Fecha de la transacción"
                bloquearFuturo
              />

              <Text style={styles.labelMini} lightColor="#6b7280" darkColor="#9ca3af">
                Cuenta
              </Text>
              <ScrollView
                horizontal
                showsHorizontalScrollIndicator={false}
                contentContainerStyle={styles.chipRow}
                style={styles.chipScroll}
              >
                {cuentaOptions.map((cuenta) => (
                  <TouchableOpacity
                    key={cuenta.id}
                    accessibilityRole="button"
                    onPress={() => setECuentaId(cuenta.id)}
                    style={[chipInactivo, eCuentaId === cuenta.id && styles.chipActivo]}
                  >
                    <Text
                      style={[
                        chipTextoInactivo,
                        eCuentaId === cuenta.id ? styles.chipTextActivo : null,
                      ]}
                    >
                      {cuenta.etiqueta}
                    </Text>
                  </TouchableOpacity>
                ))}
              </ScrollView>

              <Text style={styles.labelMini} lightColor="#6b7280" darkColor="#9ca3af">
                Categoría
              </Text>
              <ScrollView
                horizontal
                showsHorizontalScrollIndicator={false}
                contentContainerStyle={styles.chipRow}
                style={styles.chipScroll}
              >
                <TouchableOpacity
                  accessibilityRole="button"
                  onPress={() => {
                    setECategoriaId(null);
                    setESubcatId(null);
                  }}
                  style={[chipInactivo, eCategoriaId === null && styles.chipActivo]}
                >
                  <Text
                    style={[
                      chipTextoInactivo,
                      eCategoriaId === null ? styles.chipTextActivo : null,
                    ]}
                  >
                    Sin categoría
                  </Text>
                </TouchableOpacity>
                {categoriasEdicion.map((categoria) => (
                  <TouchableOpacity
                    key={categoria.id}
                    accessibilityRole="button"
                    onPress={() => {
                      setECategoriaId(categoria.id);
                      setESubcatId(null);
                    }}
                    style={[
                      chipInactivo,
                      eCategoriaId === categoria.id && styles.chipActivo,
                    ]}
                  >
                    <Text
                      style={[
                        chipTextoInactivo,
                        eCategoriaId === categoria.id
                          ? styles.chipTextActivo
                          : null,
                      ]}
                    >
                      {categoria.nombre}
                    </Text>
                  </TouchableOpacity>
                ))}
              </ScrollView>

              {eCategoriaId !== null && eSubcatOptions.length > 0 ? (
                <>
                  <Text style={styles.labelMini} lightColor="#6b7280" darkColor="#9ca3af">
                    Subcategoría
                  </Text>
                  <ScrollView
                    horizontal
                    showsHorizontalScrollIndicator={false}
                    contentContainerStyle={styles.chipRow}
                    style={styles.chipScroll}
                  >
                    <TouchableOpacity
                      accessibilityRole="button"
                      onPress={() => setESubcatId(null)}
                      style={[chipInactivo, eSubcatId === null && styles.chipActivo]}
                    >
                      <Text
                        style={[
                          chipTextoInactivo,
                          eSubcatId === null ? styles.chipTextActivo : null,
                        ]}
                      >
                        Ninguna
                      </Text>
                    </TouchableOpacity>
                    {eSubcatOptions.map((subcat) => (
                      <TouchableOpacity
                        key={subcat.id}
                        accessibilityRole="button"
                        onPress={() => setESubcatId(subcat.id)}
                        style={[
                          chipInactivo,
                          eSubcatId === subcat.id && styles.chipActivo,
                        ]}
                      >
                        <Text
                          style={[
                            chipTextoInactivo,
                            eSubcatId === subcat.id
                              ? styles.chipTextActivo
                              : null,
                          ]}
                        >
                          {subcat.nombre}
                        </Text>
                      </TouchableOpacity>
                    ))}
                  </ScrollView>
                </>
              ) : null}

              {etiquetaOptions.length > 0 ? (
                <>
                  <Text style={styles.labelMini} lightColor="#6b7280" darkColor="#9ca3af">
                    Etiquetas
                  </Text>
                  <ScrollView
                    horizontal
                    showsHorizontalScrollIndicator={false}
                    contentContainerStyle={styles.chipRow}
                    style={styles.chipScroll}
                  >
                    {etiquetaOptions.map((etiqueta) => (
                      <TouchableOpacity
                        key={etiqueta.id}
                        accessibilityRole="button"
                        onPress={() =>
                          setETagIds((previo) => toggleTag(previo, etiqueta.id))
                        }
                        style={[
                          chipInactivo,
                          eTagIds.includes(etiqueta.id) && styles.chipActivo,
                        ]}
                      >
                        <Text
                          style={[
                            chipTextoInactivo,
                            eTagIds.includes(etiqueta.id)
                              ? styles.chipTextActivo
                              : null,
                          ]}
                        >
                          {textoEtiqueta(etiqueta)}
                        </Text>
                      </TouchableOpacity>
                    ))}
                  </ScrollView>
                </>
              ) : null}

              {itemEdits.length > 0 ? (
                <>
                  <Text style={styles.labelMini} lightColor="#6b7280" darkColor="#9ca3af">
                    Artículos de la transacción
                  </Text>
                  {itemEdits.map((item, idx) => (
                    <View
                      key={item.id}
                      style={itemCardStyle}
                    >
                      <TextInput
                        style={inputStyle}
                        value={item.producto}
                        onChangeText={(text) =>
                          setItemEdits((prev) =>
                            prev.map((it, i) =>
                              i === idx ? { ...it, producto: text } : it
                            )
                          )
                        }
                        placeholder="Nombre del artículo"
                        placeholderTextColor={
                          colorScheme === 'dark' ? '#9ca3af' : '#6b7280'
                        }
                      />
                      <TextInput
                        style={inputStyle}
                        value={item.precio}
                        onChangeText={(text) =>
                          setItemEdits((prev) =>
                            prev.map((it, i) =>
                              i === idx ? { ...it, precio: text } : it
                            )
                          )
                        }
                        placeholder="Precio (ej: 3.500)"
                        placeholderTextColor={
                          colorScheme === 'dark' ? '#9ca3af' : '#6b7280'
                        }
                        keyboardType={Platform.OS === 'web' ? 'default' : 'numeric'}
                      />
                      <ScrollView
                        horizontal
                        showsHorizontalScrollIndicator={false}
                        contentContainerStyle={styles.chipRow}
                        style={styles.chipScroll}
                      >
                        {categoriasArticulosEdicion.map((cat) => (
                          <TouchableOpacity
                            key={cat.id}
                            accessibilityRole="button"
                            onPress={() =>
                              setItemEdits((prev) =>
                                prev.map((it, i) =>
                                  i === idx
                                    ? { ...it, categoriaId: cat.id, subcategoriaId: null }
                                    : it
                                )
                              )
                            }
                            style={[
                              chipInactivo,
                              item.categoriaId === cat.id && styles.chipActivo,
                            ]}
                          >
                            <Text
                              style={[
                                chipTextoInactivo,
                                item.categoriaId === cat.id
                                  ? styles.chipTextActivo
                                  : null,
                              ]}
                            >
                              {cat.nombre}
                            </Text>
                          </TouchableOpacity>
                        ))}
                      </ScrollView>
                      <ScrollView
                        horizontal
                        showsHorizontalScrollIndicator={false}
                        contentContainerStyle={styles.chipRow}
                        style={styles.chipScroll}
                      >
                        {etiquetaOptions.map((tag) => (
                          <TouchableOpacity
                            key={tag.id}
                            accessibilityRole="button"
                            onPress={() =>
                              setItemEdits((prev) =>
                                prev.map((it, i) => {
                                  const ids = it.etiquetaIds ?? [];
                                  const newIds = ids.includes(tag.id)
                                    ? ids.filter((id) => id !== tag.id)
                                    : [...ids, tag.id];
                                  return i === idx
                                    ? { ...it, etiquetaIds: newIds }
                                    : it;
                                })
                              )
                            }
                            style={[
                              chipInactivo,
                              (item.etiquetaIds ?? []).includes(tag.id) &&
                                styles.chipActivo,
                            ]}
                          >
                            <Text
                              style={[
                                chipTextoInactivo,
                                (item.etiquetaIds ?? []).includes(tag.id)
                                  ? styles.chipTextActivo
                                  : null,
                              ]}
                            >
                              {textoEtiqueta(tag)}
                            </Text>
                          </TouchableOpacity>
                        ))}
                      </ScrollView>
                      <TouchableOpacity
                        accessibilityRole="button"
                        onPress={() =>
                          setItemEdits((prev) => prev.filter((_, i) => i !== idx))
                        }
                        style={eliminarItemStyle}
                      >
                        <Text style={eliminarItemTextStyle}>Eliminar artículo</Text>


                      </TouchableOpacity>
                    </View>
                  ))}
                  <TouchableOpacity
                    accessibilityRole="button"
                    onPress={() =>
                      setItemEdits((prev) => [
                        ...prev,
                        {
                          id: Date.now(),
                          producto: '',
                          precio: '',
                          categoriaId: null,
                          subcategoriaId: null,
                          etiquetaIds: [],
                        },
                      ])
                    }
                    style={styles.agregarItemButton}
                  >
                    <Text style={styles.agregarItemText}>＋ Agregar artículo</Text>
                  </TouchableOpacity>
                </>
              ) : null}

              {eSaving ? (
                <Text
                  style={styles.error}
                  lightColor="#b91c1c"
                  darkColor="#fca5a5"
                >
                  {eSaving}
                </Text>
              ) : null}

              {eDeleteError ? (
                <Text
                  style={styles.error}
                  lightColor="#b91c1c"
                  darkColor="#fca5a5"
                >
                  {eDeleteError}
                </Text>
              ) : null}

              <View
                style={styles.nameActions}
                lightColor="transparent"
                darkColor="transparent"
              >
                <TouchableOpacity
                  accessibilityRole="button"
                  onPress={() => void guardarEdicion()}
                  disabled={eSaving !== ''}
                  style={styles.confirmButton}
                >
                  <Text style={styles.confirmText}>
                    {eSaving ? 'Guardando...' : 'Guardar'}
                  </Text>
                </TouchableOpacity>
                <TouchableOpacity
                  accessibilityRole="button"
                  onPress={() => {
                    setEditOpen(false);
                    setESaving('');
                  }}
                  disabled={eSaving !== ''}
                  style={styles.cancelButton}
                >
                  <Text style={styles.cancelText}>Cancelar</Text>
                </TouchableOpacity>
              </View>

              <TouchableOpacity
                accessibilityRole="button"
                accessibilityLabel="Eliminar transacción"
                onPress={() => {
                  if (editTx) eliminarTransaccion(editTx);
                }}
                disabled={eSaving !== ''}
                style={styles.deleteButton}
              >
                <Text
                  style={styles.deleteText}
                  lightColor="#b91c1c"
                  darkColor="#fca5a5"
                >
                  🗑 Eliminar transacción
                </Text>
              </TouchableOpacity>
            </View>
            </ScrollView>
            </View>
          </TouchableOpacity>
        </TouchableOpacity>
      </Modal>

      <Modal
        visible={transferEditOpen}
        transparent
        animationType="fade"
        onRequestClose={() => {
          if (!transferSaving) setTransferEditOpen(false);
        }}
      >
        <TouchableOpacity
          style={styles.modalBackdrop}
          activeOpacity={1}
          onPress={() => {
            if (!transferSaving) setTransferEditOpen(false);
          }}
        >
          <TouchableOpacity activeOpacity={1} onPress={() => {}}>
            <View
              style={[
                styles.modalCard,
                colorScheme === 'dark'
                  ? { backgroundColor: '#111827' }
                  : { backgroundColor: '#ffffff' },
              ]}
            >
              <Text style={styles.modalTitle}>Editar transferencia</Text>
              <Text style={styles.modalSub} lightColor="#6b7280" darkColor="#9ca3af">
                Actualiza ambos movimientos como una sola operación.
              </Text>

              <Text style={styles.labelMini} lightColor="#6b7280" darkColor="#9ca3af">
                Monto
              </Text>
              <TextInput
                style={inputStyle}
                value={transferMonto}
                onChangeText={setTransferMonto}
                placeholder="Monto (ej: 12.990)"
                placeholderTextColor={colorScheme === 'dark' ? '#9ca3af' : '#6b7280'}
                keyboardType={Platform.OS === 'web' ? 'default' : 'numeric'}
              />

              <Text style={styles.labelMini} lightColor="#6b7280" darkColor="#9ca3af">
                Fecha
              </Text>
              <SelectorFecha
                valor={transferFecha}
                alCambiar={setTransferFecha}
                contenedorEstilo={inputBoxStyle}
                textoEstilo={[
                  { fontSize: 16, color: colorScheme === 'dark' ? '#f9fafb' : '#111827' },
                ]}
                accesibilidadLabel="Fecha de la transferencia"
                bloquearFuturo
              />

              <Text style={styles.labelMini} lightColor="#6b7280" darkColor="#9ca3af">
                Cuenta de origen
              </Text>
              <ScrollView
                horizontal
                showsHorizontalScrollIndicator={false}
                contentContainerStyle={styles.chipRow}
                style={styles.chipScroll}
              >
                {cuentaOptions.map((cuenta) => (
                  <TouchableOpacity
                    key={`origen-${cuenta.id}`}
                    accessibilityRole="button"
                    onPress={() => setTransferCuentaOrigenId(cuenta.id)}
                    style={[
                      chipInactivo,
                      transferCuentaOrigenId === cuenta.id && styles.chipActivo,
                    ]}
                  >
                    <Text
                      style={[
                        chipTextoInactivo,
                        transferCuentaOrigenId === cuenta.id
                          ? styles.chipTextActivo
                          : null,
                      ]}
                    >
                      {cuenta.etiqueta}
                    </Text>
                  </TouchableOpacity>
                ))}
              </ScrollView>

              <Text style={styles.labelMini} lightColor="#6b7280" darkColor="#9ca3af">
                Cuenta de destino
              </Text>
              <ScrollView
                horizontal
                showsHorizontalScrollIndicator={false}
                contentContainerStyle={styles.chipRow}
                style={styles.chipScroll}
              >
                {cuentaOptions.map((cuenta) => (
                  <TouchableOpacity
                    key={`destino-${cuenta.id}`}
                    accessibilityRole="button"
                    onPress={() => setTransferCuentaDestinoId(cuenta.id)}
                    style={[
                      chipInactivo,
                      transferCuentaDestinoId === cuenta.id && styles.chipActivo,
                    ]}
                  >
                    <Text
                      style={[
                        chipTextoInactivo,
                        transferCuentaDestinoId === cuenta.id
                          ? styles.chipTextActivo
                          : null,
                      ]}
                    >
                      {cuenta.etiqueta}
                    </Text>
                  </TouchableOpacity>
                ))}
              </ScrollView>

              {transferError ? (
                <Text style={styles.error} lightColor="#b91c1c" darkColor="#fca5a5">
                  {transferError}
                </Text>
              ) : null}

              <View
                style={styles.nameActions}
                lightColor="transparent"
                darkColor="transparent"
              >
                <TouchableOpacity
                  accessibilityRole="button"
                  onPress={() => void guardarTransferencia()}
                  disabled={transferSaving}
                  style={styles.confirmButton}
                >
                  <Text style={styles.confirmText}>
                    {transferSaving ? 'Guardando...' : 'Guardar'}
                  </Text>
                </TouchableOpacity>
                <TouchableOpacity
                  accessibilityRole="button"
                  onPress={() => setTransferEditOpen(false)}
                  disabled={transferSaving}
                  style={styles.cancelButton}
                >
                  <Text style={styles.cancelText}>Cancelar</Text>
                </TouchableOpacity>
              </View>

              <TouchableOpacity
                accessibilityRole="button"
                accessibilityLabel="Eliminar transferencia completa"
                onPress={() => {
                  if (transferEdit) eliminarTransaccion(transferEdit);
                }}
                disabled={transferSaving}
                style={styles.deleteButton}
              >
                <Text style={styles.deleteText} lightColor="#b91c1c" darkColor="#fca5a5">
                  Eliminar transferencia completa
                </Text>
              </TouchableOpacity>
            </View>
          </TouchableOpacity>
        </TouchableOpacity>
      </Modal>
    </ScrollView>
  );
}

function Detail({ label, value, fullWidth = false }: { label: string; value: string | null; fullWidth?: boolean }) {
  if (!value) return null;
  return (
    <View style={[styles.detail, fullWidth && { width: '100%', minWidth: '100%' }]} lightColor="transparent" darkColor="transparent">
      <Text style={styles.detailLabel} lightColor="#6b7280" darkColor="#9ca3af">
        {label}
      </Text>
      <Text style={styles.detailValue} lightColor="#111827" darkColor="#f9fafb">{value}</Text>
    </View>
  );
}

const styles = StyleSheet.create({
  centered: {
    flex: 1,
    alignItems: 'center',
    justifyContent: 'center',
  },
  container: {
    flexGrow: 1,
    padding: 24,
    paddingBottom: 36,
  },
  heading: {
    fontSize: 28,
    fontWeight: 'bold',
  },
  subtitle: {
    fontSize: 16,
    marginTop: 6,
    marginBottom: 24,
  },
  exportActions: {
    flexDirection: 'row',
    flexWrap: 'wrap',
    gap: 10,
    marginBottom: 8,
  },
  exportButton: {
    alignItems: 'center',
    backgroundColor: '#4f46e5',
    borderRadius: 10,
    flexGrow: 1,
    paddingHorizontal: 16,
    paddingVertical: 12,
  },
  exportExcelButton: {
    backgroundColor: '#15803d',
  },
  exportButtonDisabled: {
    opacity: 0.55,
  },
  exportButtonText: {
    color: '#ffffff',
    fontSize: 14,
    fontWeight: '600',
  },
  exportHint: {
    fontSize: 13,
    lineHeight: 18,
    marginBottom: 12,
  },
  exportSuccess: {
    fontSize: 14,
    marginBottom: 12,
    textAlign: 'center',
  },
  card: {
    borderRadius: 16,
    padding: 20,
    marginBottom: 16,
    elevation: 3,
    shadowColor: '#000000',
    shadowOffset: { width: 0, height: 3 },
    shadowOpacity: 0.1,
    shadowRadius: 10,
  },
  cardHeader: {
    flexDirection: 'row',
    alignItems: 'flex-start',
    justifyContent: 'space-between',
    gap: 12,
  },
  cardHeaderTitle: {
    flex: 1,
    minWidth: 0,
  },
  date: {
    fontSize: 13,
    marginBottom: 4,
  },
  merchant: {
    fontSize: 20,
    fontWeight: '600',
    flexShrink: 1,
  },
  total: {
    fontSize: 20,
    fontWeight: 'bold',
    textAlign: 'right',
  },
  separator: {
    height: 1,
    marginVertical: 16,
  },
  detailsGrid: {
    flexDirection: 'row',
    flexWrap: 'wrap',
    gap: 14,
  },
  detail: {
    minWidth: '42%',
    flexGrow: 1,
  },
  detailLabel: {
    fontSize: 12,
    marginBottom: 3,
  },
  detailValue: {
    fontSize: 15,
    fontWeight: '500',
  },
  sectionTitle: {
    fontSize: 16,
    fontWeight: '600',
    marginTop: 18,
    marginBottom: 8,
  },
  itemContainer: {
    paddingVertical: 6,
  },
  itemRow: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    gap: 12,
  },
  itemName: {
    flex: 1,
    fontSize: 14,
  },
  itemMetadata: {
    fontSize: 12,
    marginTop: 4,
  },
  itemPrice: {
    fontSize: 14,
    fontWeight: '500',
  },
  tags: {
    flexDirection: 'row',
    flexWrap: 'wrap',
    gap: 8,
    marginTop: 14,
  },
  tag: {
    overflow: 'hidden',
    borderRadius: 12,
    paddingVertical: 5,
    paddingHorizontal: 9,
    backgroundColor: '#e0e7ff',
    fontSize: 12,
    fontWeight: '600',
  },
  messageCard: {
    alignItems: 'center',
    borderRadius: 16,
    padding: 24,
    gap: 12,
  },
  message: {
    fontSize: 15,
    textAlign: 'center',
  },
  error: {
    fontSize: 15,
    textAlign: 'center',
  },
  cardActions: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 8,
  },
  retryButton: {
    paddingVertical: 8,
    paddingHorizontal: 12,
  },
  retryText: {
    color: '#4f46e5',
    fontWeight: '600',
  },
  editButton: {
    paddingVertical: 6,
    paddingHorizontal: 10,
    borderRadius: 8,
    borderWidth: 1,
    borderColor: '#c7d2fe',
    backgroundColor: '#e0e7ff',
  },
  itemEditCard: {
    borderWidth: 1,
    borderRadius: 10,
    padding: 10,
    marginBottom: 8,
  },
  miniBotonEliminar: {
    alignSelf: 'flex-start',
    paddingVertical: 4,
    paddingHorizontal: 14,
    borderRadius: 8,
    marginTop: 6,
  },
  miniBotonEliminarText: {
    fontWeight: '600',
    fontSize: 12,
  },
  agregarItemButton: {
    alignItems: 'center',
    paddingVertical: 10,
    borderRadius: 10,
    borderWidth: 1,
    borderColor: '#c7d2fe',
    backgroundColor: '#e0e7ff',
    marginTop: 4,
  },
  agregarItemText: {
    color: '#4338ca',
    fontWeight: '600',
  },
  editButtonText: {
    color: '#4338ca',
    fontWeight: '600',
    fontSize: 12,
  },
  modalBackdrop: {
    flex: 1,
    backgroundColor: 'rgba(2, 6, 23, 0.6)',
    alignItems: 'center',
    justifyContent: 'center',
    padding: 24,
  },
  modalCard: {
    width: '100%',
    borderRadius: 18,
    padding: 24,
    elevation: 8,
    shadowColor: '#000000',
    shadowOffset: { width: 0, height: 4 },
    shadowOpacity: 0.2,
    shadowRadius: 16,
  },
  modalTitle: {
    fontSize: 20,
    fontWeight: '600',
    textAlign: 'center',
    marginBottom: 8,
  },
  modalSub: {
    fontSize: 13,
    textAlign: 'center',
    marginBottom: 12,
  },
  nameActions: {
    flexDirection: 'row',
    justifyContent: 'center',
    gap: 12,
    marginTop: 8,
  },
  confirmButton: {
    paddingVertical: 8,
    paddingHorizontal: 18,
    borderRadius: 10,
    backgroundColor: '#4f46e5',
  },
  confirmText: {
    color: '#ffffff',
    fontWeight: '600',
  },
  cancelButton: {
    paddingVertical: 8,
    paddingHorizontal: 18,
    borderRadius: 10,
  },
  cancelText: {
    fontWeight: '600',
  },
  deleteButton: {
    marginTop: 14,
    paddingVertical: 9,
    paddingHorizontal: 18,
    borderRadius: 10,
    borderWidth: 1,
    borderColor: '#dc2626',
    alignSelf: 'center',
  },
  deleteText: {
    fontWeight: '600',
  },
  chipRow: {
    flexDirection: 'row',
    gap: 8,
  },
  filtrosHeader: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'center',
  },
  filtrosConteo: {
    fontSize: 13,
  },
  filtroTotales: {
    flexDirection: 'row',
    flexWrap: 'wrap',
    columnGap: 16,
    rowGap: 4,
    marginTop: 6,
  },
  filtroTotal: {
    fontSize: 14,
    fontWeight: '700',
  },
  filtroLabel: {
    fontSize: 13,
    fontWeight: '600',
    marginTop: 12,
    marginBottom: 6,
  },
  filtroSubLabel: {
    fontSize: 12,
    marginBottom: 4,
  },
  filtroFechas: {
    flexDirection: 'row',
    flexWrap: 'wrap',
    gap: 12,
  },
  filtroFecha: {
    flex: 1,
    minWidth: 140,
  },
  filtroFechaFila: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 6,
  },
  filtroQuitar: {
    padding: 6,
  },
  filtroLimpiar: {
    alignSelf: 'flex-start',
    marginTop: 8,
    paddingVertical: 8,
    paddingHorizontal: 14,
    borderRadius: 10,
    backgroundColor: '#4f46e5',
  },
  filtroLimpiarTexto: {
    color: '#ffffff',
    fontWeight: '600',
  },
  chipScroll: {
    flexGrow: 0,
    marginBottom: 8,
  },
  chip: {
    paddingVertical: 7,
    paddingHorizontal: 12,
    borderRadius: 999,
    borderWidth: 1,
    borderColor: '#c7d2fe',
    backgroundColor: '#e0e7ff',
  },
  chipActivo: {
    backgroundColor: '#4f46e5',
    borderColor: '#4f46e5',
  },
  chipText: {
    fontSize: 13,
    fontWeight: '600',
  },
  chipTextActivo: {
    color: '#ffffff',
  },
  toggleContainer: {
    flexDirection: 'row',
    marginBottom: 16,
    backgroundColor: '#374151',
    borderRadius: 8,
    padding: 4,
  },
  toggleButton: {
    flex: 1,
    paddingVertical: 8,
    alignItems: 'center',
    borderRadius: 6,
  },
  toggleButtonActive: {
    backgroundColor: '#4f46e5',
  },
  toggleText: {
    color: '#9ca3af',
  },
  toggleTextActive: {
    color: '#ffffff',
    fontWeight: '600',
  },
  fechaText: {
    fontSize: 15,
  },
  input: {
    borderWidth: 1,
    borderRadius: 10,
    paddingHorizontal: 12,
    paddingVertical: 10,
    fontSize: 15,
    marginBottom: 10,
  },
  labelMini: {
    fontSize: 12,
    fontWeight: '600',
    marginTop: 4,
    marginBottom: 6,
  },
});
