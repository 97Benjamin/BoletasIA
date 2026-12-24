import { StyleSheet } from 'react-native';

export const styles = StyleSheet.create({
  contenido: {
    gap: 10,
  },
  descripcion: {
    fontSize: 13,
  },
  selector: {
    borderRadius: 10,
    flexDirection: 'row',
    gap: 3,
    padding: 3,
  },
  opcion: {
    alignItems: 'center',
    borderRadius: 8,
    flex: 1,
    justifyContent: 'center',
    minHeight: 34,
    paddingHorizontal: 5,
    paddingVertical: 6,
  },
  textoOpcion: {
    fontSize: 12,
    fontWeight: '600',
  },
  vacio: {
    fontSize: 14,
    paddingVertical: 8,
  },
  nota: {
    fontSize: 12,
    lineHeight: 17,
  },
  fila: {
    borderRadius: 8,
    gap: 7,
    padding: 10,
  },
  filaCabecera: {
    alignItems: 'center',
    flexDirection: 'row',
    gap: 8,
    justifyContent: 'space-between',
  },
  nombreGrupo: {
    flex: 1,
  },
  nombre: {
    fontSize: 14,
    fontWeight: '600',
  },
  detalle: {
    fontSize: 11,
    marginTop: 2,
  },
  monto: {
    fontSize: 14,
    fontWeight: '700',
  },
  pista: {
    borderRadius: 4,
    height: 7,
    overflow: 'hidden',
  },
  barra: {
    borderRadius: 4,
    height: '100%',
  },
});
