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
    justifyContent: 'center',
  },
  heading: {
    fontSize: 28,
    fontWeight: 'bold',
  },
  subtitle: {
    fontSize: 16,
    marginTop: 6,
    marginBottom: 12,
  },
  themeButton: {
    alignSelf: 'flex-start',
    paddingVertical: 10,
    paddingHorizontal: 14,
    borderRadius: 10,
    marginBottom: 16,
    backgroundColor: '#e0e7ff',
  },
  themeButtonText: {
    color: '#4338ca',
    fontWeight: '600',
  },
  card: {
    borderRadius: 16,
    padding: 24,
    elevation: 3,
    shadowColor: '#000000',
    shadowOffset: { width: 0, height: 3 },
    shadowOpacity: 0.1,
    shadowRadius: 10,
  },
  avatar: {
    width: 72,
    height: 72,
    borderRadius: 36,
    alignItems: 'center',
    justifyContent: 'center',
    alignSelf: 'center',
    marginBottom: 12,
  },
  avatarImage: {
    width: 88,
    height: 88,
    borderRadius: 44,
    alignSelf: 'center',
    marginBottom: 12,
  },
  avatarText: {
    color: '#4f46e5',
    fontSize: 30,
    fontWeight: 'bold',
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
    marginBottom: 16,
  },
  avatarModal: {
    width: 96,
    height: 96,
    borderRadius: 48,
    alignSelf: 'center',
    marginBottom: 10,
  },
  avatarModalFallback: {
    width: 96,
    height: 96,
    borderRadius: 48,
    alignItems: 'center',
    justifyContent: 'center',
    alignSelf: 'center',
    marginBottom: 10,
  },
  modalError: {
    fontSize: 13,
    marginBottom: 10,
    textAlign: 'center',
  },
  avatarBusy: {
    marginTop: 4,
    marginBottom: 12,
  },
  avatarActions: {
    flexDirection: 'row',
    justifyContent: 'center',
    gap: 16,
    marginBottom: 12,
  },
  avatarButton: {
    paddingVertical: 6,
    paddingHorizontal: 10,
  },
  avatarActionText: {
    fontSize: 14,
    fontWeight: '600',
  },
  name: {
    fontSize: 22,
    fontWeight: '600',
    textAlign: 'center',
  },
  editNameButton: {
    alignSelf: 'center',
    paddingVertical: 6,
  },
  editNameText: {
    fontSize: 14,
    fontWeight: '600',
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
  input: {
    borderWidth: 1,
    borderRadius: 10,
    paddingHorizontal: 12,
    paddingVertical: 10,
    fontSize: 15,
    marginBottom: 10,
  },
  separator: {
    height: 1,
    marginVertical: 20,
  },
  infoRow: {
    marginBottom: 16,
  },
  label: {
    fontSize: 13,
    marginBottom: 4,
  },
  value: {
    fontSize: 16,
  },
  cuentasHeader: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    marginTop: 24,
    marginBottom: 12,
  },
  balanceHeading: {
    fontSize: 20,
    fontWeight: '600',
  },
  addToggle: {
    paddingVertical: 6,
    paddingHorizontal: 12,
    borderRadius: 10,
  },
  addToggleText: {
    color: '#4f46e5',
    fontWeight: '600',
    fontSize: 15,
  },
  addCard: {
    borderRadius: 16,
    padding: 16,
    marginBottom: 12,
    elevation: 3,
    shadowColor: '#000000',
    shadowOffset: { width: 0, height: 3 },
    shadowOpacity: 0.1,
    shadowRadius: 10,
  },
  campoSecundario: {
    marginTop: 10,
  },
  creditoCampos: {
    marginTop: 10,
    backgroundColor: 'transparent',
  },
  creditoDiasFila: {
    flexDirection: 'row',
    gap: 8,
    marginTop: 10,
    backgroundColor: 'transparent',
  },
  creditoDiaInput: {
    flex: 1,
  },
  creditoAyuda: {
    fontSize: 12,
    lineHeight: 17,
    marginTop: 10,
  },
  creditDateField: {
    borderWidth: 1,
    borderRadius: 12,
    paddingVertical: 12,
    paddingHorizontal: 14,
    marginTop: 4,
  },
  tipoEtiqueta: {
    fontSize: 12,
    fontWeight: '600',
    marginTop: 12,
    marginBottom: 6,
    color: '#9ca3af',
  },
  tipoFila: {
    flexDirection: 'row',
    gap: 8,
    marginBottom: 12,
    flexWrap: 'wrap',
    backgroundColor: 'transparent',
  },
  tipoChip: {
    paddingVertical: 7,
    paddingHorizontal: 16,
    borderRadius: 999,
  },
  tipoChipActivo: {
    paddingVertical: 7,
    paddingHorizontal: 16,
    borderRadius: 999,
    backgroundColor: '#4f46e5',
  },
  tipoChipTexto: {
    fontSize: 13,
    fontWeight: '600',
    textTransform: 'capitalize',
  },
  tipoChipTextoActivo: {
    color: '#ffffff',
  },
  saveAccountButton: {
    alignItems: 'center',
    padding: 12,
    borderRadius: 10,
    backgroundColor: '#4f46e5',
  },
  disabledButton: {
    opacity: 0.55,
  },
  saveAccountText: {
    color: '#ffffff',
    fontWeight: '600',
  },
  totalCuentasRow: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'center',
    marginTop: 12,
    paddingTop: 12,
    borderTopWidth: StyleSheet.hairlineWidth,
    borderTopColor: 'rgba(148, 163, 184, 0.4)',
  },
  totalCuentasEtiqueta: {
    fontSize: 13,
    fontWeight: '600',
    flex: 1,
  },
  totalCuentasValor: {
    fontSize: 18,
    fontWeight: '700',
    fontVariant: ['tabular-nums'],
  },
  balanceCard: {
    borderRadius: 16,
    padding: 20,
    elevation: 3,
    shadowColor: '#000000',
    shadowOffset: { width: 0, height: 3 },
    shadowOpacity: 0.1,
    shadowRadius: 10,
  },
  accountRow: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    paddingVertical: 10,
    gap: 12,
  },
  creditRow: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    paddingVertical: 12,
    gap: 12,
    borderBottomWidth: StyleSheet.hairlineWidth,
    borderBottomColor: 'rgba(148, 163, 184, 0.4)',
  },
  creditInfo: {
    flex: 1,
    minWidth: 0,
  },
  creditProgressTrack: {
    height: 8,
    borderRadius: 4,
    overflow: 'hidden',
    marginTop: 8,
  },
  creditProgressFill: {
    height: '100%',
    borderRadius: 4,
  },
  accountInfo: {
    flex: 1,
  },
  accountName: {
    fontSize: 15,
    fontWeight: '600',
  },
  accountSubtitle: {
    fontSize: 12,
    marginTop: 2,
  },
  accountRight: {
    alignItems: 'flex-end',
  },
  creditOverview: {
    flexDirection: 'row',
    alignItems: 'flex-start',
    gap: 12,
  },
  creditOverviewValues: {
    alignItems: 'flex-end',
  },
  balanceValue: {
    fontSize: 18,
    fontWeight: 'bold',
  },
  creditoLinea: {
    fontSize: 12,
    fontWeight: '600',
    marginTop: 1,
  },
  creditDetailButton: {
    paddingVertical: 5,
    paddingHorizontal: 12,
    borderRadius: 8,
    backgroundColor: '#4f46e5',
    marginTop: 1,
  },
  creditDetailText: {
    color: '#ffffff',
    fontSize: 12,
    fontWeight: '600',
  },
  creditDetailRow: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'center',
    marginVertical: 8,
    gap: 12,
  },
  creditDetailLabel: {
    fontSize: 14,
  },
  creditDetailValue: {
    fontSize: 16,
    fontWeight: '700',
    textAlign: 'right',
    flexShrink: 1,
  },
  creditDetailPeriod: {
    alignSelf: 'flex-end',
    marginTop: -4,
    marginBottom: 4,
    fontSize: 11,
  },
  creditDetailsModal: {
    maxHeight: '90%',
  },
  creditDetailsScroll: {
    flexGrow: 0,
  },
  creditDetailsContent: {
    flexGrow: 1,
  },
  creditCutoffEditor: {
    marginTop: 10,
    paddingTop: 10,
    borderTopWidth: StyleSheet.hairlineWidth,
    borderTopColor: 'rgba(148, 163, 184, 0.5)',
  },
  creditCutoffLabel: {
    fontSize: 12,
    fontWeight: '600',
    marginTop: 8,
    marginBottom: 4,
  },
  creditCutoffField: {
    borderWidth: 1,
    borderColor: '#4b5563',
    borderRadius: 8,
    paddingVertical: 8,
    paddingHorizontal: 10,
  },
  creditCutoffText: {
    fontSize: 13,
  },
  removeText: {
    fontSize: 12,
    fontWeight: '600',
    marginTop: 4,
  },
  emptyBalance: {
    fontSize: 15,
  },
  retryButton: {
    alignSelf: 'flex-start',
    paddingVertical: 8,
  },
  retryText: {
    color: '#4f46e5',
    fontWeight: '600',
  },
  error: {
    color: '#b91c1c',
    marginTop: 16,
  },
  errorInline: {
    fontSize: 15,
    textAlign: 'left',
    marginBottom: 8,
  },
  signOutButton: {
    alignItems: 'center',
    padding: 14,
    marginTop: 16,
    borderRadius: 10,
    backgroundColor: '#4f46e5',
  },
  signOutText: {
    color: '#ffffff',
    fontSize: 16,
    fontWeight: '600',
  },
  // ---- Presupuestos ----
  presSeccionIntro: {
    marginTop: -6,
    marginBottom: 12,
    fontSize: 13,
  },
  presLoader: {
    marginBottom: 12,
  },
  presBanner: {
    borderRadius: 12,
    padding: 14,
    marginBottom: 12,
  },
  presBannerText: {
    fontSize: 14,
    fontWeight: '600',
  },
  presCard: {
    borderRadius: 16,
    padding: 16,
    marginBottom: 12,
    elevation: 3,
    shadowColor: '#000000',
    shadowOffset: { width: 0, height: 3 },
    shadowOpacity: 0.1,
    shadowRadius: 10,
  },
  metaAhorroCard: {
    borderRadius: 16,
    padding: 16,
    marginBottom: 12,
    elevation: 3,
    shadowColor: '#000000',
    shadowOffset: { width: 0, height: 3 },
    shadowOpacity: 0.1,
    shadowRadius: 10,
  },
  metaAhorroNombre: {
    fontSize: 17,
    fontWeight: '600',
  },
  metaAhorroLabel: {
    fontSize: 13,
    fontWeight: '600',
    marginTop: 4,
    marginBottom: 6,
  },
  metaAhorroAyuda: {
    fontSize: 12,
    lineHeight: 17,
    marginTop: -4,
    marginBottom: 10,
  },
  presCardTop: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    gap: 12,
  },
  presCardInfo: {
    flex: 1,
  },
  presNombre: {
    fontSize: 16,
    fontWeight: '600',
  },
  presAlcance: {
    fontSize: 12,
    marginTop: 2,
  },
  presMontos: {
    fontSize: 14,
    fontWeight: '600',
    fontVariant: ['tabular-nums'],
  },
  presBarraTrack: {
    height: 6,
    borderRadius: 999,
    backgroundColor: 'rgba(148, 163, 184, 0.35)',
    marginTop: 12,
    overflow: 'hidden',
  },
  presBarraFill: {
    height: 6,
    borderRadius: 999,
  },
  presCardPie: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    marginTop: 8,
    backgroundColor: 'transparent',
  },
  presPct: {
    fontSize: 13,
    fontWeight: '700',
  },
  presAcciones: {
    flexDirection: 'row',
    gap: 16,
    backgroundColor: 'transparent',
  },
  presAccion: {
    fontSize: 13,
    fontWeight: '600',
    color: '#4f46e5',
  },
  presAccionEliminar: {
    fontSize: 13,
    fontWeight: '600',
    color: '#b91c1c',
  },
  presDetalleSub: {
    fontSize: 13,
    textAlign: 'center',
    marginTop: -8,
  },
  presDetalleTotales: {
    fontSize: 15,
    fontWeight: '600',
    textAlign: 'center',
    marginTop: 6,
  },
  presDetalleSeparator: {
    height: 1,
    marginVertical: 10,
  },
  presDetalleLista: {
    maxHeight: 320,
  },
  presDetalleVacio: {
    fontSize: 14,
    textAlign: 'center',
    paddingVertical: 16,
  },
  presTrxRow: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    paddingVertical: 8,
    gap: 12,
  },
  presTrxComercio: {
    fontSize: 14,
    fontWeight: '600',
  },
  presTrxSub: {
    fontSize: 12,
    marginTop: 2,
  },
  presTrxMonto: {
    fontSize: 14,
    fontWeight: '700',
    fontVariant: ['tabular-nums'],
  },
  presDetalleAcciones: {
    flexDirection: 'row',
    justifyContent: 'center',
    gap: 18,
    marginTop: 8,
    backgroundColor: 'transparent',
  },
  presDetalleBoton: {
    paddingVertical: 8,
    paddingHorizontal: 6,
  },
  presFormScroll: {
    maxHeight: 520,
  },
  presFormScrollContent: {},
  presPresets: {
    marginBottom: 4,
  },
  presSeccion: {
    fontSize: 12,
    fontWeight: '600',
    marginTop: 10,
    marginBottom: 6,
    color: '#9ca3af',
  },
  chipFila: {
    flexDirection: 'row',
    flexWrap: 'wrap',
    gap: 8,
    marginBottom: 6,
    backgroundColor: 'transparent',
  },
  // ---- Editor de catálogo ----
  catEditorCrear: {
    flexDirection: 'row',
    alignItems: 'center',
    backgroundColor: 'transparent',
    gap: 8,
    marginBottom: 8,
  },
  catEditorInput: {
    flex: 1,
  },
  catEditorAgregar: {
    backgroundColor: '#e0e7ff',
    paddingVertical: 10,
    paddingHorizontal: 14,
    borderRadius: 10,
  },
  catEditorAgregarTexto: {
    color: '#4338ca',
    fontWeight: '600',
  },
  catEditorIconos: {
    flexDirection: 'row',
    flexWrap: 'wrap',
    gap: 6,
    marginBottom: 10,
  },
  catEditorFila: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 8,
    paddingVertical: 6,
  },
  catEditorNombre: {
    flex: 1,
    fontSize: 14,
  },
  catEditorNombreGlobal: {
    flex: 1,
    fontSize: 14,
  },
  catEditorAccionMini: {
    paddingHorizontal: 2,
  },
  catEditorAccionEmoji: {
    fontSize: 14,
  },
  catEditorAccionEmojiEliminar: {
    fontSize: 14,
  },
  catEditorEdicion: {
    paddingVertical: 6,
    gap: 6,
  },
  catEditorAcciones: {
    flexDirection: 'row',
    gap: 14,
  },
  catEditorGuardar: {
    fontSize: 13,
    fontWeight: '600',
  },
  catEditorCancelar: {
    fontSize: 13,
  },
  catEditorHint: {
    fontSize: 12,
    marginTop: 2,
  },
});
