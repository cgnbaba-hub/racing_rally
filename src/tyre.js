export const clamp = (value, min, max) => Math.max(min, Math.min(max, value));

function magicFormula(slip, stiffness, shape, curvature) {
  const x = stiffness * slip;
  return Math.sin(shape * Math.atan(x - curvature * (x - Math.atan(x))));
}

// Längs- und Seitenkraft eines Reifens. Die Summe bleibt im Reibungskreis (grip in Newton).
export function tyreForce(slip, angle, grip) {
  const x = magicFormula(slip, 12, 1.67, 0.38) / Math.sqrt(1 + 4 * angle * angle);
  const y = -magicFormula(angle, 9, 1.47, 0.25) / Math.sqrt(1 + 8 * slip * slip);
  const scale = grip / Math.max(1, Math.hypot(x, y));
  return { fx: x * scale, fy: y * scale };
}
