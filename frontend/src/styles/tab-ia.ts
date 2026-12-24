import { StyleSheet } from 'react-native';

export const styles = StyleSheet.create({
  flex: {
    flex: 1,
  },
  centered: {
    flex: 1,
    alignItems: 'center',
    justifyContent: 'center',
  },
  container: {
    flexGrow: 1,
    padding: 24,
    paddingBottom: 12,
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
  welcomeCard: {
    borderRadius: 16,
    padding: 20,
    marginBottom: 16,
    elevation: 3,
    shadowColor: '#000000',
    shadowOffset: { width: 0, height: 3 },
    shadowOpacity: 0.1,
    shadowRadius: 10,
  },
  welcomeTitle: {
    fontSize: 18,
    fontWeight: '600',
    marginBottom: 6,
  },
  welcomeText: {
    fontSize: 15,
  },
  iaRow: {
    flexDirection: 'row',
    justifyContent: 'flex-start',
    marginBottom: 12,
  },
  userRow: {
    flexDirection: 'row',
    justifyContent: 'flex-end',
    marginBottom: 12,
  },
  iaBubble: {
    maxWidth: '88%',
    borderRadius: 16,
    padding: 14,
    elevation: 2,
    shadowColor: '#000000',
    shadowOffset: { width: 0, height: 2 },
    shadowOpacity: 0.08,
    shadowRadius: 6,
  },
  userBubble: {
    maxWidth: '88%',
    borderRadius: 16,
    padding: 14,
    backgroundColor: '#4f46e5',
  },
  iaText: {
    fontSize: 15,
  },
  userText: {
    fontSize: 15,
    color: '#ffffff',
    fontWeight: '500',
  },
  thinking: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 10,
  },
  thinkingText: {
    fontSize: 14,
  },
  error: {
    fontSize: 14,
    marginBottom: 10,
  },
  chipsScroll: {
    flexGrow: 0,
    marginTop: 4,
  },
  chips: {
    gap: 8,
    paddingVertical: 6,
    paddingHorizontal: 2,
  },
  chip: {
    paddingVertical: 8,
    paddingHorizontal: 14,
    borderRadius: 999,
    backgroundColor: '#e0e7ff',
  },
  chipText: {
    fontSize: 13,
    fontWeight: '600',
  },
  inputRow: {
    flexDirection: 'row',
    alignItems: 'flex-end',
    gap: 10,
    padding: 14,
    borderTopWidth: 1,
    borderTopColor: '#37415166',
  },
  input: {
    flex: 1,
    borderWidth: 1,
    borderRadius: 12,
    paddingHorizontal: 14,
    paddingVertical: 10,
    fontSize: 15,
    maxHeight: 110,
  },
  sendButton: {
    width: 46,
    height: 46,
    borderRadius: 23,
    alignItems: 'center',
    justifyContent: 'center',
    backgroundColor: '#4f46e5',
  },
  sendDisabled: {
    opacity: 0.4,
  },
  sendText: {
    color: '#ffffff',
    fontSize: 18,
    fontWeight: 'bold',
  },
  accionesRow: {
    flexDirection: 'row',
    gap: 10,
    marginBottom: 16,
  },
  accionBoton: {
    paddingVertical: 8,
    paddingHorizontal: 14,
    borderRadius: 999,
    backgroundColor: '#1e293b',
    borderWidth: 1,
    borderColor: '#94a3b8',
  },
  accionBotonNuevo: {
    backgroundColor: '#4f46e5',
    borderColor: '#4f46e5',
  },
  accionTexto: {
    color: '#ffffff',
    fontSize: 13,
    fontWeight: '600',
  },
  menuBackdrop: {
    flex: 1,
    backgroundColor: 'rgba(2, 6, 23, 0.6)',
    alignItems: 'center',
    justifyContent: 'center',
    padding: 24,
  },
  menuCard: {
    width: '100%',
    borderRadius: 16,
    padding: 20,
    maxHeight: '85%',
  },
  menuTitulo: {
    fontSize: 18,
    fontWeight: '600',
    textAlign: 'center',
    marginBottom: 12,
  },
  menuLista: {
    maxHeight: 380,
  },
  menuVacio: {
    fontSize: 14,
    textAlign: 'center',
    paddingVertical: 20,
    lineHeight: 20,
  },
  chatItemRow: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 8,
    paddingVertical: 10,
    borderBottomWidth: 1,
  },
  chatItemPrincipal: {
    flex: 1,
  },
  chatTitulo: {
    fontSize: 15,
    fontWeight: '500',
  },
  chatFecha: {
    fontSize: 12,
    marginTop: 2,
  },
  chatEliminar: {
    padding: 8,
  },
  chatEliminarTexto: {
    fontSize: 16,
  },
  menuCerrar: {
    marginTop: 14,
    alignSelf: 'center',
    paddingVertical: 8,
    paddingHorizontal: 24,
    borderRadius: 999,
    backgroundColor: '#4f46e5',
  },
  menuCerrarTexto: {
    color: '#ffffff',
    fontSize: 14,
    fontWeight: '600',
  },
});
