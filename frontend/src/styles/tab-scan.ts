import { StyleSheet } from 'react-native';

export const styles = StyleSheet.create({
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
    lineHeight: 23,
    marginTop: 6,
    marginBottom: 24,
  },
  card: {
    borderRadius: 16,
    padding: 20,
    elevation: 3,
    shadowColor: '#000000',
    shadowOffset: { width: 0, height: 3 },
    shadowOpacity: 0.1,
    shadowRadius: 10,
  },
  placeholder: {
    minHeight: 220,
    alignItems: 'center',
    justifyContent: 'center',
    borderRadius: 12,
    padding: 20,
  },
  placeholderIcon: {
    fontSize: 44,
    marginBottom: 12,
  },
  preview: {
    width: '100%',
    height: 320,
    borderRadius: 12,
    marginBottom: 16,
  },
  helperText: {
    fontSize: 13,
    lineHeight: 19,
    marginTop: 6,
  },
  secondaryButton: {
    minHeight: 48,
    alignItems: 'center',
    justifyContent: 'center',
    borderWidth: 1.5,
    borderColor: '#4f46e5',
    borderRadius: 10,
    paddingHorizontal: 12,
    marginTop: 12,
  },
  imageActions: {
    flexDirection: 'row',
    gap: 10,
  },
  imageActionButton: {
    flex: 1,
  },
  secondaryButtonText: {
    fontSize: 15,
    fontWeight: '600',
    textAlign: 'center',
  },
  primaryButton: {
    minHeight: 50,
    alignItems: 'center',
    justifyContent: 'center',
    borderRadius: 10,
    backgroundColor: '#4f46e5',
    paddingHorizontal: 14,
    marginTop: 14,
  },
  primaryButtonText: {
    color: '#ffffff',
    fontSize: 16,
    fontWeight: '600',
  },
  disabled: {
    opacity: 0.5,
  },
  sectionHeading: {
    fontSize: 20,
    fontWeight: '700',
    marginBottom: 4,
  },
  fieldLabel: {
    fontSize: 14,
    fontWeight: '600',
    marginTop: 16,
    marginBottom: 6,
  },
  input: {
    minHeight: 46,
    borderWidth: 1,
    borderRadius: 9,
    paddingHorizontal: 12,
    paddingVertical: 9,
    fontSize: 16,
  },
  choices: {
    flexDirection: 'row',
    flexWrap: 'wrap',
    gap: 8,
  },
  choice: {
    borderWidth: 1,
    borderRadius: 18,
    paddingHorizontal: 11,
    paddingVertical: 8,
  },
  choiceText: {
    fontSize: 13,
    fontWeight: '500',
  },
  itemCard: {
    borderRadius: 12,
    padding: 14,
    marginTop: 12,
  },
  itemHeader: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'center',
  },
  itemHeading: {
    fontSize: 16,
    fontWeight: '600',
  },
  removeText: {
    color: '#dc2626',
    fontSize: 14,
    fontWeight: '600',
  },
  confirmTotal: {
    fontSize: 18,
    fontWeight: '700',
    textAlign: 'right',
    marginTop: 22,
  },
  cancelButton: {
    alignItems: 'center',
    padding: 12,
    marginTop: 4,
  },
  cancelText: {
    color: '#6b7280',
    fontWeight: '600',
  },
  errorCard: {
    borderRadius: 12,
    padding: 16,
    marginTop: 16,
  },
  errorText: {
    fontSize: 14,
  },
  successCard: {
    borderRadius: 16,
    padding: 20,
    marginBottom: 18,
  },
  successText: {
    fontSize: 16,
    fontWeight: '600',
    marginBottom: 5,
  },
});
