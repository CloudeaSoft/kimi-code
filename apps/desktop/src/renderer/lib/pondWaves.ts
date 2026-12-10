export class PondWaves {
  height: Float32Array;
  private previous: Float32Array;

  constructor(readonly columns: number, readonly rows: number) {
    this.height = new Float32Array(columns * rows);
    this.previous = new Float32Array(columns * rows);
  }

  stroke(fromX: number, fromY: number, toX: number, toY: number): void {
    const dx = toX - fromX;
    const dy = toY - fromY;
    const distance = Math.hypot(dx, dy);
    const steps = Math.ceil(distance);
    const radius = 2.4;
    for (let step = 0; step < steps; step++) {
      const fraction = (step + 0.5) / steps;
      const cx = fromX + fraction * dx;
      const cy = fromY + fraction * dy;
      for (let y = Math.max(1, Math.ceil(cy - radius)); y <= Math.min(this.rows - 2, cy + radius); y++) {
        for (let x = Math.max(1, Math.ceil(cx - radius)); x <= Math.min(this.columns - 2, cx + radius); x++) {
          const weight = Math.max(0, 1 - ((x - cx) ** 2 + (y - cy) ** 2) / radius ** 2);
          const index = y * this.columns + x;
          this.height[index] = this.height[index]! - 0.28 * distance / steps * weight ** 2;
        }
      }
    }
  }

  step(): void {
    const { height, previous, columns, rows } = this;
    for (let y = 1; y < rows - 1; y++) {
      for (let x = 1; x < columns - 1; x++) {
        const i = y * columns + x;
        const center = height[i]!;
        const curvature = height[i - 1]! + height[i + 1]! + height[i - columns]! + height[i + columns]! - 4 * center;
        previous[i] = center * 0.998 + 0.968 * (center - previous[i]!) + 0.42 * curvature;
      }
    }
    this.height = previous;
    this.previous = height;
  }
}
