import { StyleSheet } from 'react-native';

export const styles = StyleSheet.create({
  itemsHeader: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    marginTop: 8,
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
});
