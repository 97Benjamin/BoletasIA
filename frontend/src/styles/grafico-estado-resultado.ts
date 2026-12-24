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
