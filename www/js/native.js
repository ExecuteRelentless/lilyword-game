// The device, through Capacitor's plugins when the app runs natively (window.Capacitor.Plugins) and the web's own
// APIs otherwise: haptics, a Preferences mirror of the save, the Android back button, and the app pausing and resuming.
// House pattern from Splash Sniper's native.js.
const plugin = (name) => globalThis.Capacitor?.Plugins?.[name];
const quiet = (p) => p?.catch?.(() => {});   // plugin calls answer with promises; a failure is never fatal here

// ---- haptics (on the web only after the user has interacted, as browsers require)
let on = true;
export const setHaptics = (v) => { on = v; };
const WEB = { light: 8, medium: 15, heavy: 30, success: [12, 40, 12], error: [30, 30, 50] };

export function haptic(kind) {
  if (!on) return;
  try {
    const h = plugin('Haptics');
    if (h) quiet(kind === 'success' || kind === 'error' ? h.notification({ type: kind.toUpperCase() }) : h.impact({ style: kind.toUpperCase() }));
    else if (navigator.userActivation?.hasBeenActive) navigator.vibrate?.(WEB[kind]);
  } catch { /* no haptics here */ }
}

// ---- Preferences, for the save's mirror (www/js/storage.js); null on the web
export const preferences = () => plugin('Preferences') ?? null;

// ---- the app going inactive (focus lost, page hidden, Capacitor's App plugin) and coming back
export function onInactive(fn) {
  addEventListener('blur', fn);
  document.addEventListener('visibilitychange', () => { if (document.hidden) fn(); });
  try { quiet(plugin('App')?.addListener('appStateChange', (st) => { if (!st.isActive) fn(); })); } catch { /* web */ }
}

export function onActive(fn) {
  addEventListener('focus', fn);
  document.addEventListener('visibilitychange', () => { if (!document.hidden) fn(); });
  try { quiet(plugin('App')?.addListener('appStateChange', (st) => { if (st.isActive) fn(); })); } catch { /* web */ }
}

export function onBack(fn) { try { quiet(plugin('App')?.addListener('backButton', fn)); } catch { /* web */ } }
export const exitApp = () => quiet(plugin('App')?.exitApp());
export const platform = () => globalThis.Capacitor?.getPlatform?.() ?? 'web';
// hands a picture and its words to the phone's own share sheet; false when this device has none. Closing the sheet is fine
export async function sharePicture(blob, name, text) {
  const S = plugin('Share'), F = plugin('Filesystem');
  try {
    if (S && F) {
      const data = await new Promise((ok, no) => { const r = new FileReader(); r.onload = () => ok(r.result.split(',')[1]); r.onerror = no; r.readAsDataURL(blob); });
      const { uri } = await F.writeFile({ path: name, data, directory: 'CACHE' }); await S.share({ text, files: [uri] }).catch(() => {}); return true;
    }
    const files = [new File([blob], name, { type: blob.type })]; if (!navigator.canShare?.({ files })) return false;
    await navigator.share({ files, text }).catch(() => {}); return true;
  } catch { return false; }
}
export const copyText = (t) => navigator.clipboard?.writeText(t).then(() => true, () => false) ?? false;
// the store's own review sheet; it may well not show, and nobody is told
export const askReview = () => { try { quiet(plugin('Review')?.request()); } catch { /* web */ } };
