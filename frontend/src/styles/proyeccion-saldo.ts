import { StyleSheet } from 'react-native';

export const styles = StyleSheet.create({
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
