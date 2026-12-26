type InstallPrompt = Event & { prompt(): Promise<unknown> };
export let installPrompt: InstallPrompt | null = null;
export let registration: Promise<ServiceWorkerRegistration | null> | undefined;

export function registerGameWorker() {
  if (!('serviceWorker' in navigator) || !window.isSecureContext) return;
  window.addEventListener('beforeinstallprompt', event => {
    installPrompt = event as InstallPrompt;
  });
  window.addEventListener('appinstalled', () => { installPrompt = null; });
  registration = navigator.serviceWorker.register('/sw.js', { updateViaCache: 'none' })
    .catch(() => null);
}

export function takeInstallPrompt() {
  const prompt = installPrompt;
  installPrompt = null;
  return prompt;
}
