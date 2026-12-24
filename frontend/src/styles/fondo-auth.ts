import { StyleSheet } from 'react-native';
import { COLORES_AUTH } from '@/src/styles/auth-colors';

export const styles = StyleSheet.create({
  marca: {
    alignItems: 'center',
    marginBottom: 20,
  },
  logo: {
    width: 84,
    height: 84,
    borderRadius: 22,
    marginBottom: 14,
    borderWidth: 1,
    borderColor: '#334155',
  },
  nombre: {
    color: COLORES_AUTH.texto,
    fontSize: 30,
    fontWeight: '800',
    letterSpacing: 0.3,
  },
  subtitulo: {
    color: COLORES_AUTH.secundario,
    fontSize: 15,
    textAlign: 'center',
    marginTop: 6,
  },
  caracteristicas: {
    flexDirection: 'row',
    flexWrap: 'wrap',
    justifyContent: 'center',
    gap: 8,
    marginTop: 20,
  },
  caracteristica: {
    color: '#cbd5e1',
    fontSize: 12,
    fontWeight: '600',
    paddingVertical: 6,
    paddingHorizontal: 10,
    borderRadius: 999,
    backgroundColor: 'rgba(30, 41, 59, 0.75)',
    borderWidth: 1,
    borderColor: '#334155',
    overflow: 'hidden',
  },
  tarjeta: {
    width: '100%',
    maxWidth: 400,
    borderRadius: 20,
    padding: 24,
    backgroundColor: COLORES_AUTH.tarjeta,
    borderWidth: 1,
    borderColor: COLORES_AUTH.borde,
    shadowColor: '#000',
    shadowOffset: { width: 0, height: 10 },
    shadowOpacity: 0.35,
    shadowRadius: 24,
    elevation: 8,
  },
});
