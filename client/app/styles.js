import { StyleSheet } from 'react-native';

// Same accent as the app icon and the desktop window.
export const colors = {
  bg: '#0b0e14',
  surface: '#171b24',
  raised: '#242a36',
  hairline: '#2b323f',
  text: '#f2f5fa',
  muted: '#9ea8b9',
  accent: '#2b6cf0',
  accentDeep: '#2159d2',
  onAccent: '#ffffff',
  link: '#8db1ff',
  ok: '#62d394',
  danger: '#ff8c82',
  // The pad colour tells the connection state: blue works, grey does not.
  pad: '#1a3987',
  padText: '#d3e0ff',
  padLost: '#1a1d23',
};

export const styles = StyleSheet.create({
  container: { flex: 1, backgroundColor: colors.bg, paddingTop: 50 },

  // Shared text
  title: { color: colors.text, fontSize: 30, fontWeight: '700', letterSpacing: -0.6 },
  sheetTitle: { color: colors.text, fontSize: 20, fontWeight: '700' },
  body: { color: colors.text, fontSize: 16 },
  strong: { color: colors.text, fontSize: 16, fontWeight: '600' },
  small: { color: colors.muted, fontSize: 14, lineHeight: 20 },
  error: { color: colors.danger, fontSize: 14, lineHeight: 20, marginTop: 8 },

  // Shared controls
  iconButton: { width: 44, height: 44, borderRadius: 12, justifyContent: 'center', alignItems: 'center' },
  button: { minHeight: 52, borderRadius: 14, paddingHorizontal: 18, flexDirection: 'row', gap: 8, justifyContent: 'center', alignItems: 'center', backgroundColor: colors.raised },
  buttonPrimary: { backgroundColor: colors.accent },
  buttonQuiet: { backgroundColor: 'transparent' },
  buttonRow: { flexDirection: 'row', gap: 10, marginTop: 18 },
  field: { marginTop: 14 },
  fieldLabel: { color: colors.text, fontSize: 14, fontWeight: '600', marginBottom: 6 },
  input: { height: 50, backgroundColor: colors.bg, color: colors.text, fontSize: 16, paddingHorizontal: 14, borderRadius: 12, borderWidth: 1, borderColor: colors.muted },
  inputInvalid: { borderColor: colors.danger },
  inputReveal: { position: 'absolute', right: 4, bottom: 3, height: 44, paddingHorizontal: 12, justifyContent: 'center' },

  // Dialogs with inputs sit at the top, where the phone keyboard never covers them.
  scrim: { flex: 1, backgroundColor: 'rgba(0,0,0,0.6)' },
  scrimTop: { justifyContent: 'flex-start', paddingTop: 90, paddingHorizontal: 16 },
  scrimBottom: { justifyContent: 'flex-end' },
  dialog: { backgroundColor: colors.surface, borderRadius: 24, padding: 20, width: '100%', maxWidth: 480, alignSelf: 'center' },
  sheet: { backgroundColor: colors.surface, borderTopLeftRadius: 28, borderTopRightRadius: 28, padding: 20, paddingBottom: 40 },
  sheetHead: { flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between', marginTop: -6, marginRight: -8 },

  // Computers
  list: { flex: 1, paddingHorizontal: 16, paddingBottom: 32 },
  listTitle: { paddingHorizontal: 4, paddingTop: 12, paddingBottom: 14 },
  listContent: { flexGrow: 1, paddingBottom: 12 },
  hero: { height: 212, borderRadius: 24, backgroundColor: colors.accent, overflow: 'hidden', marginBottom: 12 },
  heroCursor: { position: 'absolute', right: -50, top: -20 },
  heroPress: { flex: 1, justifyContent: 'flex-end', padding: 20 },
  heroName: { color: colors.onAccent, fontSize: 30, fontWeight: '700', letterSpacing: -0.6 },
  heroStatus: { color: colors.onAccent, fontSize: 14, lineHeight: 20 },
  heroMore: { position: 'absolute', right: 8, top: 8 },
  group: { backgroundColor: colors.surface, borderRadius: 18, overflow: 'hidden' },
  row: { flexDirection: 'row', alignItems: 'center', paddingRight: 6 },
  rowDivider: { borderTopWidth: StyleSheet.hairlineWidth, borderTopColor: colors.hairline },
  rowPress: { flex: 1, minWidth: 0, paddingVertical: 13, paddingLeft: 16, paddingRight: 4 },
  empty: { flex: 1, justifyContent: 'center', paddingHorizontal: 8, gap: 10 },
  listActions: { paddingTop: 12 },
  toast: { position: 'absolute', left: 16, right: 16, bottom: 32, minHeight: 52, borderRadius: 14, paddingLeft: 16, paddingRight: 6, backgroundColor: colors.text, flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between' },
  toastText: { flex: 1, color: colors.bg, fontSize: 16, paddingVertical: 14 },
  toastAction: { minHeight: 44, paddingHorizontal: 12, justifyContent: 'center' },
  toastActionText: { color: colors.bg, fontSize: 16, fontWeight: '700', textDecorationLine: 'underline' },

  // Trackpad
  header: { flexDirection: 'row', alignItems: 'center', paddingHorizontal: 8, paddingBottom: 6, gap: 2 },
  headerText: { flex: 1, minWidth: 0 },
  typeBar: { flexDirection: 'row', gap: 8, marginHorizontal: 8, marginBottom: 8 },
  // Kept mounted so the keyboard button can focus it inside the tap itself.
  typeBarHidden: { position: 'absolute', opacity: 0, width: 1, height: 1, overflow: 'hidden' },
  typeInput: { flex: 1, minWidth: 0 },
  touchpad: { flex: 1, marginHorizontal: 8, marginBottom: 8, borderRadius: 28, overflow: 'hidden', backgroundColor: colors.pad },
  touchpadLost: { backgroundColor: colors.padLost },
  padMessage: { ...StyleSheet.absoluteFillObject, justifyContent: 'center', padding: 28, gap: 20 },
  hintRow: { flexDirection: 'row', alignItems: 'center', gap: 14 },
  hintTitle: { color: colors.padText, fontSize: 16, lineHeight: 24, fontWeight: '600' },
  hintText: { color: colors.padText, fontSize: 16, lineHeight: 24 },
  dock: { flexDirection: 'row', gap: 8, paddingHorizontal: 8, paddingBottom: 32 },
  dockLost: { opacity: 0.4 },
  key: { height: 56, borderRadius: 20, backgroundColor: colors.surface, justifyContent: 'center', alignItems: 'center' },
  keySquare: { width: 64 },
  keyEnter: { width: 84 },
  switcher: { flex: 1, minWidth: 0, overflow: 'hidden', flexDirection: 'row', justifyContent: 'space-between', paddingHorizontal: 12 },
  switcherActive: { ...StyleSheet.absoluteFillObject, backgroundColor: colors.accent, justifyContent: 'center', alignItems: 'center' },
  switcherActiveText: { color: colors.onAccent, fontSize: 14, fontWeight: '600' },

  // Pointer settings: no scrim, the pad above stays usable.
  tuning: { position: 'absolute', left: 0, right: 0, bottom: 0 },
  sliderHead: { flexDirection: 'row', justifyContent: 'space-between', marginTop: 14 },
  slider: { width: '100%', height: 40 },
});
