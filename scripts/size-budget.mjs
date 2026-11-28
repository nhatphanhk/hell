export const LIMITS = { jsGzipBytes: 150 * 1024, fontBytes: 250 * 1024 };

/**
 * @param {{ jsGzipBytes: number, fontBytes: number, rasterFiles: string[] }} measured
 * @param {{ jsGzipBytes: number, fontBytes: number }} limits
 * @returns {{ ok: boolean, breaches: string[] }}
 */
export function evaluateBudgets(measured, limits) {
  const breaches = [];
  if (measured.jsGzipBytes > limits.jsGzipBytes) {
    breaches.push(`JS ${measured.jsGzipBytes} B gzip exceeds ${limits.jsGzipBytes} B`);
  }
  if (measured.fontBytes > limits.fontBytes) {
    breaches.push(`Fonts ${measured.fontBytes} B exceed ${limits.fontBytes} B`);
  }
  for (const f of measured.rasterFiles) breaches.push(`Raster file not allowed: ${f}`);
  return { ok: breaches.length === 0, breaches };
}
