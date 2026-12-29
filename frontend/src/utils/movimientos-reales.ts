function normalizarNombre(value: string | null | undefined) {
  return (value ?? '')
    .normalize('NFD')
    .replace(/[\u0300-\u036f]/g, '')
    .trim()
    .toLowerCase();
}

function esPrestamo(value: string | null | undefined) {
  const nombre = normalizarNombre(value);
  return nombre === 'prestamo' || nombre === 'prestamos';
}

export function esSubcategoriaPrestamos(value: string | null | undefined) {
  return esPrestamo(value);
}

export function esIngresoPrestamo(value: string | null | undefined) {
  return esPrestamo(value);
}

export type ItemMontoGasto = {
  monto: number | null;
  categoria?: string | null;
  subcategoria: string | null;
};

export function montoGastoSinPrestamos(
  total: number | null,
  subcategoria: string | null,
  items: ItemMontoGasto[]
) {
  if (total === null || esSubcategoriaPrestamos(subcategoria)) return 0;

  const sumaItems = items.reduce((suma, item) => suma + (item.monto ?? 0), 0);
  if (sumaItems <= 0) return total;

  const sumaPrestamos = items.reduce((suma, item) => {
    const subcategoriaItem = item.categoria
      ? item.subcategoria
      : item.subcategoria ?? subcategoria;
    return esSubcategoriaPrestamos(subcategoriaItem)
      ? suma + (item.monto ?? 0)
      : suma;
  }, 0);
  if (sumaPrestamos <= 0) return total;

  return total * Math.max(0, sumaItems - sumaPrestamos) / sumaItems;
}

export function montoMovimientoReal(
  tipo: string | null,
  total: number | null,
  categoria: string | null,
  subcategoria: string | null,
  items: ItemMontoGasto[]
) {
  if (tipo === 'ingreso' && esIngresoPrestamo(categoria)) return 0;
  if (tipo === 'gasto') return montoGastoSinPrestamos(total, subcategoria, items);
  return total ?? 0;
}
