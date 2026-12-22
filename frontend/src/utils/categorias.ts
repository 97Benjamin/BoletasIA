const categoriasIngreso = new Set(['sueldo', 'prestamo', 'venta']);

export function esCategoriaIngreso(nombre: string) {
  const normalizado = nombre
    .normalize('NFD')
    .replace(/[\u0300-\u036f]/g, '')
    .trim()
    .toLowerCase();
  return categoriasIngreso.has(normalizado);
}
