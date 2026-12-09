/**
 * Keeping the notebook on this phone: persistent storage and installing to the home
 * screen. iOS can clear storage for sites that aren't installed.
 */

export interface StorageStatus {
  persisted: boolean;
  usageBytes: number | null;
}

export async function storageStatus(): Promise<StorageStatus> {
  if (!('storage' in navigator)) return { persisted: false, usageBytes: null };
  const [persisted, estimate] = await Promise.all([
    navigator.storage.persisted(),
    navigator.storage.estimate(),
  ]);
  return { persisted, usageBytes: estimate.usage ?? null };
}

/** True if the browser agreed to keep the notebook; some browsers ask the user. */
export async function requestPersistence(): Promise<boolean> {
  if (!('storage' in navigator)) return false;
  return (await navigator.storage.persisted()) || navigator.storage.persist();
}

export function isInstalled(): boolean {
  const iosStandalone = (navigator as Navigator & { standalone?: boolean }).standalone === true;
  return iosStandalone || matchMedia('(display-mode: standalone)').matches;
}

/** iPhone and iPad have no install prompt: the user adds the app from the Share menu. */
export function isIos(): boolean {
  return (
    /iPhone|iPad|iPod/.test(navigator.userAgent) ||
    (navigator.userAgent.includes('Mac') && navigator.maxTouchPoints > 1)
  );
}

/** Chromium's install prompt, not yet in TypeScript's DOM types. */
export interface InstallPromptEvent extends Event {
  prompt: () => Promise<{ outcome: 'accepted' | 'dismissed' }>;
}

let deferredPrompt: InstallPromptEvent | null = null;
const listeners = new Set<() => void>();

addEventListener('beforeinstallprompt', (event) => {
  event.preventDefault();
  deferredPrompt = event as InstallPromptEvent;
  for (const listener of listeners) listener();
});

export function installPrompt(): InstallPromptEvent | null {
  return deferredPrompt;
}

export function onInstallPrompt(listener: () => void): () => void {
  listeners.add(listener);
  return () => listeners.delete(listener);
}

const NUDGE_KEY = 'stezhka.installNudgeDismissed';

export function nudgeDismissed(): boolean {
  return localStorage.getItem(NUDGE_KEY) === '1';
}

export function dismissNudge(): void {
  localStorage.setItem(NUDGE_KEY, '1');
}

/**
 * The app's only haptic: one light tap when a new species joins the collection, where the
 * browser can vibrate (iOS Safari can't).
 */
export function lightTap(): void {
  if ('vibrate' in navigator) navigator.vibrate(12);
}
