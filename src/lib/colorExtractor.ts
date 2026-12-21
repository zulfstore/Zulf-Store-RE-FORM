/**
 * Extracts a clean, dominant brand shade from an uploaded logo image Data URL
 * using an offscreen HTML canvas. Ignores near-white/transparent background pixels.
 */
export async function extractLogoAccentHex(dataUrl: string): Promise<string> {
  return new Promise((resolve) => {
    const img = new Image();
    img.crossOrigin = 'anonymous';
    img.onload = () => {
      try {
        const size = 64;
        const canvas = document.createElement('canvas');
        canvas.width = size;
        canvas.height = size;
        const ctx = canvas.getContext('2d');
        if (!ctx) {
          resolve('#A7A7A7');
          return;
        }
        ctx.drawImage(img, 0, 0, size, size);
        const { data } = ctx.getImageData(0, 0, size, size);

        // Score saturated mid-tone pixels highest; fallback to average dark/silver tone
        let bestR = 167;
        let bestG = 167;
        let bestB = 167;
        let bestScore = -1;

        const buckets = new Map<string, { r: number; g: number; b: number; count: number; sat: number }>();

        for (let i = 0; i < data.length; i += 4) {
          const r = data[i];
          const g = data[i + 1];
          const b = data[i + 2];
          const a = data[i + 3];
          if (a < 140) continue;

          const max = Math.max(r, g, b);
          const min = Math.min(r, g, b);
          const lum = (max + min) / 2;
          // Skip pure white background or near-black ink
          if (lum > 240 || lum < 18) continue;

          const sat = max === min ? 0 : (max - min) / (lum > 127 ? 510 - max - min : max + min);
          const key = `${Math.round(r / 24) * 24}-${Math.round(g / 24) * 24}-${Math.round(b / 24) * 24}`;
          const prev = buckets.get(key);
          if (prev) {
            prev.r += r;
            prev.g += g;
            prev.b += b;
            prev.count += 1;
            prev.sat += sat;
          } else {
            buckets.set(key, { r, g, b, count: 1, sat });
          }
        }

        for (const bucket of buckets.values()) {
          const avgSat = bucket.sat / bucket.count;
          // Prioritize vibrant brand shades with meaningful pixel count
          const score = bucket.count * (1 + avgSat * 6);
          if (score > bestScore) {
            bestScore = score;
            bestR = Math.round(bucket.r / bucket.count);
            bestG = Math.round(bucket.g / bucket.count);
            bestB = Math.round(bucket.b / bucket.count);
          }
        }

        const toHex = (n: number) => Math.max(0, Math.min(255, n)).toString(16).padStart(2, '0');
        resolve(`#${toHex(bestR)}${toHex(bestG)}${toHex(bestB)}`.toUpperCase());
      } catch {
        resolve('#A7A7A7');
      }
    };
    img.onerror = () => resolve('#A7A7A7');
    img.src = dataUrl;
  });
}

/**
 * Returns crisp dark or white text color for optimal contrast on top of the brand accent shade.
 */
export function getContrastTextForHex(hex: string | undefined): '#111111' | '#FFFFFF' {
  if (!hex || !/^#[0-9a-fA-F]{6}$/.test(hex)) return '#111111';
  const r = parseInt(hex.slice(1, 3), 16);
  const g = parseInt(hex.slice(3, 5), 16);
  const b = parseInt(hex.slice(5, 7), 16);
  const yiq = (r * 299 + g * 587 + b * 114) / 1000;
  return yiq >= 145 ? '#111111' : '#FFFFFF';
}
