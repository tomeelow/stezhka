/** What a spike result needs to say about the device it ran on. */
export function environment() {
  const memory: unknown = Reflect.get(navigator, 'deviceMemory');
  return {
    userAgent: navigator.userAgent,
    installed:
      matchMedia('(display-mode: standalone)').matches ||
      Reflect.get(navigator, 'standalone') === true,
    secureContext: isSecureContext,
    serviceWorkerControlled: navigator.serviceWorker.controller !== null,
    cores: navigator.hardwareConcurrency,
    deviceMemoryGb: typeof memory === 'number' ? memory : null,
    at: new Date().toISOString(),
  };
}

export function median(values: number[]): number {
  const sorted = [...values].sort((a, b) => a - b);
  const mid = Math.floor(sorted.length / 2);
  return sorted.length % 2
    ? (sorted[mid] ?? NaN)
    : ((sorted[mid - 1] ?? NaN) + (sorted[mid] ?? NaN)) / 2;
}

export function percentile(values: number[], p: number): number {
  const sorted = [...values].sort((a, b) => a - b);
  return sorted[Math.min(sorted.length - 1, Math.floor((p / 100) * sorted.length))] ?? NaN;
}

export const round = (x: number, digits = 1): number => Number(x.toFixed(digits));
