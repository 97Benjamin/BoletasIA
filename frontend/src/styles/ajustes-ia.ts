import { StyleSheet } from 'react-native';

export const styles = StyleSheet.create({
  cabecera: {
    marginTop: 24,
    marginBottom: 4,
  },
  titulo: {
    fontSize: 20,
    fontWeight: '600',
  },
  intro: {
    fontSize: 13,
    marginBottom: 12,
  },
  tarjeta: {
    borderRadius: 16,
    padding: 16,
    marginBottom: 12,
    gap: 10,
  },
  fila: {
    flexDirection: 'row',
    flexWrap: 'wrap',
    gap: 8,
  },
  modo: {
    flexGrow: 1,
    paddingVertical: 10,
    paddingHorizontal: 12,
    borderRadius: 10,
    alignItems: 'center',
  },
  modoTexto: {
    fontSize: 14,
    fontWeight: '600',
  },
  deshabilitado: {
    opacity: 0.5,
  },
  etiqueta: {
    fontSize: 12,
    fontWeight: '600',
    marginBottom: -4,
  },
  chips: {
    flexDirection: 'row',
    flexWrap: 'wrap',
    gap: 8,
  },
  chip: {
    paddingVertical: 7,
    paddingHorizontal: 12,
    borderRadius: 999,
  },
  chipTexto: {
    fontSize: 13,
    fontWeight: '600',
  },
  input: {
    borderWidth: 1,
    borderRadius: 10,
    paddingHorizontal: 12,
    paddingVertical: 10,
    fontSize: 15,
  },
  textoChico: {
    fontSize: 12,
    lineHeight: 17,
  },
  acciones: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 12,
  },
  boton: {
    backgroundColor: '#4f46e5',
    paddingVertical: 10,
    paddingHorizontal: 18,
    borderRadius: 10,
    minWidth: 150,
    alignItems: 'center',
  },
  botonTexto: {
    color: '#ffffff',
    fontWeight: '600',
  },
  botonSecundario: {
    paddingVertical: 10,
    paddingHorizontal: 6,
  },
  botonSecundarioTexto: {
    fontWeight: '600',
  },
});
