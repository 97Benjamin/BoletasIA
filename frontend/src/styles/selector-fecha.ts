import { StyleSheet } from 'react-native';

export const styles = StyleSheet.create({
  velo: {
    flex: 1,
    backgroundColor: 'rgba(0, 0, 0, 0.55)',
  },
  zonaAbierta: {
    flex: 1,
    alignItems: 'center',
    justifyContent: 'center',
  },
  panel: {
    width: '94%',
    maxWidth: 420,
    borderRadius: 20,
    borderWidth: 1,
    padding: 16,
  },
  filaHeader: {
    flexDirection: 'row',
    alignItems: 'center',
    marginBottom: 10,
  },
  flechaBtn: {
    width: 40,
    height: 36,
    alignItems: 'center',
    justifyContent: 'center',
    borderRadius: 10,
  },
  flecha: {
    fontSize: 24,
    lineHeight: 28,
    fontWeight: '700',
  },
  tituloMes: {
    flex: 1,
    textAlign: 'center',
    fontSize: 16,
    fontWeight: '700',
    textTransform: 'capitalize',
  },
  filaSemana: {
    flexDirection: 'row',
    marginBottom: 4,
  },
  celda: {
    flex: 1,
    alignItems: 'center',
    justifyContent: 'center',
  },
  sigla: {
    fontSize: 12,
    fontWeight: '600',
  },
  grilla: {
    flexDirection: 'row',
  },
  dia: {
    width: 34,
    height: 34,
    alignItems: 'center',
    justifyContent: 'center',
    borderRadius: 999,
  },
  diaTexto: {
    fontSize: 14,
    fontVariant: ['tabular-nums'],
  },
  botonHoy: {
    alignItems: 'center',
    marginTop: 10,
    paddingTop: 10,
    borderTopWidth: StyleSheet.hairlineWidth,
  },
  botonHoyTexto: {
    fontSize: 14,
    fontWeight: '700',
  },
});
