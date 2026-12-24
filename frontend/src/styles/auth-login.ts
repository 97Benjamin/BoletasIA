import { StyleSheet } from 'react-native';
import { COLORES_AUTH as C } from '@/src/styles/auth-colors';

export const styles = StyleSheet.create({
  pantalla: {
    flex: 1,
    backgroundColor: '#0f172a',
  },
  flex: {
    flex: 1,
  },
  contenido: {
    flexGrow: 1,
    justifyContent: 'center',
    alignItems: 'center',
    padding: 20,
  },
  titulo: {
    color: C.texto,
    fontSize: 20,
    fontWeight: '700',
    marginBottom: 16,
  },
  input: {
    height: 50,
    borderWidth: 1,
    borderRadius: 12,
    paddingHorizontal: 16,
    fontSize: 16,
    marginBottom: 14,
    backgroundColor: C.inputFondo,
    borderColor: C.inputBorde,
    color: C.texto,
  },
  passwordContainer: {
    flexDirection: 'row',
    alignItems: 'center',
    borderWidth: 1,
    borderRadius: 12,
    height: 50,
    marginBottom: 14,
    paddingRight: 8,
    backgroundColor: C.inputFondo,
    borderColor: C.inputBorde,
  },
  passwordInput: {
    flex: 1,
    height: '100%',
    paddingHorizontal: 16,
    fontSize: 16,
    color: C.texto,
  },
  eyeButton: {
    paddingHorizontal: 10,
    justifyContent: 'center',
    alignItems: 'center',
  },
  eyeButtonText: {
    color: C.acento,
    fontWeight: '600',
    fontSize: 14,
  },
  exito: {
    color: C.exito,
    fontSize: 13,
    marginBottom: 14,
  },
  error: {
    color: C.error,
    fontSize: 13,
    marginBottom: 12,
  },
  buttonContainer: {
    gap: 12,
    marginTop: 6,
  },
  primaryButton: {
    backgroundColor: C.primario,
    height: 50,
    borderRadius: 12,
    justifyContent: 'center',
    alignItems: 'center',
    shadowColor: C.primario,
    shadowOffset: { width: 0, height: 4 },
    shadowOpacity: 0.45,
    shadowRadius: 10,
    elevation: 3,
  },
  primaryButtonText: {
    color: '#ffffff',
    fontSize: 16,
    fontWeight: '700',
  },
  secondaryButton: {
    backgroundColor: 'transparent',
    borderColor: '#475569',
    borderWidth: 1.5,
    height: 50,
    borderRadius: 12,
    justifyContent: 'center',
    alignItems: 'center',
  },
  secondaryButtonText: {
    color: '#e2e8f0',
    fontSize: 16,
    fontWeight: '600',
  },
  deshabilitado: {
    opacity: 0.7,
  },
});
