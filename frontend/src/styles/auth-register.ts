import { StyleSheet } from 'react-native';
import { COLORES_AUTH as C } from '@/src/styles/auth-colors';

export const styles = StyleSheet.create({
  pantalla: { flex: 1, backgroundColor: '#0f172a' },
  flex: { flex: 1 },
  contenido: { flexGrow: 1, justifyContent: 'center', alignItems: 'center', padding: 20 },
  title: { color: C.texto, fontSize: 20, fontWeight: '700', marginBottom: 16 },
  input: {
    borderWidth: 1, borderRadius: 12, paddingHorizontal: 14, paddingVertical: 12, fontSize: 15, marginBottom: 10,
    backgroundColor: C.inputFondo, borderColor: C.inputBorde, color: C.texto,
  },
  mostrar: { color: C.acento, fontSize: 12, fontWeight: '600', alignSelf: 'flex-end', marginBottom: 10 },
  error: { color: C.error, fontSize: 13, marginBottom: 12 },
  button: {
    borderRadius: 12, paddingVertical: 14, alignItems: 'center', backgroundColor: C.primario,
    shadowColor: C.primario, shadowOffset: { width: 0, height: 4 }, shadowOpacity: 0.45, shadowRadius: 10, elevation: 3,
  },
  buttonText: { color: '#fff', fontSize: 16, fontWeight: '700' },
  volver: { marginTop: 16, alignSelf: 'center' },
  volverTexto: { color: C.secundario, fontSize: 14 },
  volverEnlace: { color: C.acento, fontWeight: '600' },
});
