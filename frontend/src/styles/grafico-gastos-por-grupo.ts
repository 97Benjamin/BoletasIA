import { StyleSheet } from 'react-native';

export const styles = StyleSheet.create({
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
  inactivo: {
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
  toggle: {
    flexDirection: 'row',
    borderRadius: 10,
    padding: 3,
    marginBottom: 12,
  },
  toggleBoton: {
    flex: 1,
    paddingVertical: 8,
    borderRadius: 8,
    alignItems: 'center',
  },
  toggleTexto: {
    fontSize: 13,
    fontWeight: '600',
  },
  totalEtiqueta: {
    fontSize: 12,
  },
  totalValor: {
    fontSize: 22,
    fontWeight: '700',
    marginBottom: 8,
  },
  nota: {
    fontSize: 11,
    marginBottom: 8,
  },
  vacio: {
    fontSize: 13,
    paddingVertical: 16,
    textAlign: 'center',
  },
  fila: {
    paddingVertical: 8,
    paddingHorizontal: 6,
    borderRadius: 8,
  },
  filaTextos: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'flex-end',
    gap: 8,
    marginBottom: 4,
  },
  filaNombre: {
    flex: 1,
  },
  nombre: {
    fontSize: 14,
    fontWeight: '600',
  },
  detalle: {
    fontSize: 11,
  },
  monto: {
    fontSize: 14,
    fontWeight: '600',
  },
  pista: {
    height: 10,
    borderRadius: 5,
    overflow: 'hidden',
    marginBottom: 4,
  },
  barra: {
    height: '100%',
    borderRadius: 5,
  },
});
