import { StyleSheet } from 'react-native';

export const styles = StyleSheet.create({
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
    marginBottom: 16,
  },
  sectionTitle: {
    fontSize: 20,
    fontWeight: '600',
    marginTop: 8,
    marginBottom: 10,
  },
  seccionHeader: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    marginTop: 12,
  },
  agregarText: {
    color: '#4f46e5',
    fontWeight: '600',
    fontSize: 15,
  },
  pendienteCard: {
    borderRadius: 16,
    padding: 16,
    marginBottom: 12,
    backgroundColor: '#fff7ed',
    elevation: 3,
    shadowColor: '#000000',
    shadowOffset: { width: 0, height: 3 },
    shadowOpacity: 0.1,
    shadowRadius: 10,
  },
  pendienteTitulo: {
    fontSize: 16,
    fontWeight: '600',
    marginBottom: 4,
  },
  pendienteDetalle: {
    fontSize: 13,
    marginBottom: 10,
  },
  pendienteBotones: {
    flexDirection: 'row',
    gap: 10,
  },
  pendienteRegistrar: {
    paddingVertical: 8,
    paddingHorizontal: 14,
    borderRadius: 10,
    backgroundColor: '#c2410c',
  },
  pendienteRegistrarText: {
    color: '#ffffff',
    fontWeight: '600',
  },
  pendienteSaltar: {
    paddingVertical: 8,
    paddingHorizontal: 14,
    borderRadius: 10,
  },
  pendienteSaltarText: {
    color: '#c2410c',
    fontWeight: '600',
  },
  card: {
    borderRadius: 16,
    padding: 18,
    marginBottom: 14,
    elevation: 3,
    shadowColor: '#000000',
    shadowOffset: { width: 0, height: 3 },
    shadowOpacity: 0.1,
    shadowRadius: 10,
  },
  chipRow: {
    flexDirection: 'row',
    gap: 8,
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
  input: {
    borderWidth: 1,
    borderRadius: 10,
    paddingHorizontal: 12,
    paddingVertical: 10,
    fontSize: 15,
    marginBottom: 10,
  },
  totalGastoBox: {
    borderWidth: 1,
    borderRadius: 10,
    paddingHorizontal: 12,
    paddingVertical: 8,
    marginBottom: 10,
  },
  totalGastoValor: {
    fontSize: 22,
    fontWeight: '700',
    marginTop: 2,
  },
  fechaText: {
    fontSize: 15,
  },
  labelMini: {
    fontSize: 12,
    fontWeight: '600',
    marginTop: 4,
    marginBottom: 6,
  },
  itemsHeader: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    marginTop: 8,
  },
  itemAyuda: {
    fontSize: 13,
    marginBottom: 8,
  },
  itemCard: {
    borderRadius: 12,
    borderWidth: 1,
    borderColor: '#e5e7eb',
    padding: 12,
    marginBottom: 10,
  },
  itemHeader: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    marginBottom: 8,
  },
  itemHeading: {
    fontSize: 15,
    fontWeight: '600',
  },
  removeText: {
    color: '#b91c1c',
    fontWeight: '600',
    fontSize: 13,
  },
  guardarButton: {
    alignItems: 'center',
    padding: 13,
    borderRadius: 10,
    backgroundColor: '#4f46e5',
    marginTop: 6,
  },
  guardarText: {
    color: '#ffffff',
    fontWeight: '600',
  },
  listaSpinner: {
    marginVertical: 14,
  },
  vacio: {
    fontSize: 15,
    marginBottom: 12,
  },
  recHeader: {
    flexDirection: 'row',
    alignItems: 'flex-start',
    justifyContent: 'space-between',
    gap: 10,
  },
  recInfo: {
    flex: 1,
  },
  recNombre: {
    fontSize: 16,
    fontWeight: '600',
  },
  recDetalle: {
    fontSize: 13,
    marginTop: 3,
  },
  recEstado: {
    fontSize: 13,
    fontWeight: '600',
  },
  recAcciones: {
    flexDirection: 'row',
    flexWrap: 'wrap',
    gap: 8,
    marginTop: 10,
  },
  miniBoton: {
    paddingVertical: 6,
    paddingHorizontal: 10,
    borderRadius: 8,
    borderWidth: 1,
    borderColor: '#c7d2fe',
    backgroundColor: '#e0e7ff',
  },
  miniBotonDisabled: {
    opacity: 0.5,
  },
  miniBotonText: {
    color: '#4338ca',
    fontWeight: '600',
    fontSize: 12,
  },
  miniBotonTextEliminar: {
    color: '#b91c1c',
    fontWeight: '600',
    fontSize: 12,
  },
  message: {
    fontSize: 14,
    fontWeight: '600',
    marginTop: 10,
  },
  error: {
    fontSize: 14,
    marginTop: 10,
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
});
