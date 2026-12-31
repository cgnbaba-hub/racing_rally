import { clamp } from './tyre.js';

export const QUALITY_LEVELS = ['low', 'medium', 'high', 'ultra'];
const PROFILES = {
  low: { ratio: 0.76, pixels: 600000, shadowSize: 0, distance: 300, density: 0.32, post: false },
  medium: { ratio: 1, pixels: 1050000, shadowSize: 0, distance: 370, density: 0.64, post: false },
  high: { ratio: 1.25, pixels: 1750000, shadowSize: 1024, distance: 460, density: 0.82, post: true },
  ultra: { ratio: 2, pixels: 3600000, shadowSize: 2048, distance: 600, density: 1, post: true },
};
const WINDOW = 0.5;

// Wählt die Grafikstufe. Die Automatik bleibt bei Low oder Medium und passt während der Fahrt nur die
// Auflösung an: Der Wechsel zu High schaltet Schatten und Spiegelungen ein, dafür müssten mitten in der
// Fahrt rund ein Dutzend Shader kompiliert werden, und das Bild bleibt stehen. High und Ultra wählt man
// im Setup, dort ist das Spiel ohnehin pausiert.
export class QualityControl {
  selected = 'auto';
  scale = 1;
  area = 1;
  elapsed = 0;
  frames = 0;
  slow = 0;
  good = 0;

  // Phones have few CSS pixels but dense screens, so the ratio may be higher within the same pixel budget.
  constructor(cores, pixelRatio, compact = false) {
    this.ratioScale = compact ? 1.7 : 1;
    this.minimumScale = compact ? 0.7 : 0.5;
    this.dpr = Number.isFinite(pixelRatio) ? Math.max(0.45, pixelRatio) : 1;
    this.initial = !Number.isFinite(cores) || cores < 4 ? 'low' : 'medium';
    this.current = this.initial;
  }

  get level() {
    return this.current;
  }

  get setting() {
    return this.selected;
  }

  viewport(width, height) {
    this.area = Math.max(1, width * height);
  }

  change(level) {
    this.selected = level;
    this.current = level === 'auto' ? this.initial : level;
    this.scale = 1;
    this.elapsed = this.frames = this.slow = this.good = 0;
  }

  frame(delta) {
    // Einzelne lange Bilder (Hänger, Tabwechsel) sagen nichts über die Grafikleistung aus.
    if (this.selected !== 'auto' || !(delta > 0) || delta > 0.25) return;
    this.elapsed += delta;
    this.frames++;
    if (this.elapsed < WINDOW) return;
    const fps = this.frames / this.elapsed;
    this.elapsed = this.frames = 0;
    this.slow = fps < 54 ? this.slow + WINDOW : 0;
    this.good = fps > 58.5 ? this.good + WINDOW : 0;
    if (this.slow >= 1.5) {
      this.slow = 0;
      this.scale = clamp(this.scale - (fps < 35 ? 0.2 : 0.1), this.minimumScale, 1);
      if (this.scale <= this.minimumScale && this.current === 'medium') this.current = 'low';
    } else if (this.good >= 20 && this.scale < 1) {
      this.good = 0;
      this.scale = Math.min(1, this.scale + 0.05);
    }
  }

  get profile() {
    const { ratio, pixels, ...rest } = PROFILES[this.current];
    return { ...rest, pixelRatio: Math.min(ratio * this.ratioScale, this.dpr, Math.sqrt(pixels / this.area)) * this.scale };
  }
}
