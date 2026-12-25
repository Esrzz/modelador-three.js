// Caminata calculada: el pie de apoyo queda clavado al piso y la pierna se resuelve sola para llegar hasta él.
// Sirve para cualquier "humano" de piernas normales. Devuelve algo para params.animaciones.
const TAU = Math.PI * 2, r3 = (v) => Math.round(v * 1000) / 1000, mez = (a, b, u) => a + (b - a) * u, ss = (a, b, x) => { const u = Math.min(1, Math.max(0, (x - a) / (b - a))); return u * u * (3 - 2 * u) }
const TOBILLO = 0.085, L1 = 0.4, L2 = 0.415, CADERA = 0.9, TALON = -0.045, PUNTA = 0.1, APOYO = 0.6
export function caminata({ dur = 1.1, paso = 0.33, brazos = 0.36, abrir = 0.14, claves = 16 } = {}) {
  // tobillo respecto del piso, con el pie inclinado: gira sobre el talón (punta arriba) o sobre la punta (talón arriba)
  const tobillo = (z, q) => { const e = q < 0 ? TALON : PUNTA, c = Math.cos(q), s = Math.sin(q); return [z + e - e * c + TOBILLO * s, TOBILLO * c + e * s] }
  const pie = (f) => {
    f = ((f % 1) + 1) % 1
    if (f < APOYO) { const q = f < 0.12 ? -0.3 * (1 - ss(0, 0.12, f)) : 0.62 * ss(0.34, APOYO + 0.04, f); return [...tobillo(mez(paso, -paso, f / APOYO), q), q] }
    const u = (f - APOYO) / (1 - APOYO), A = pie(APOYO - 1e-6), B = pie(0), v = (-2 * paso / APOYO) * (1 - APOYO), h = [2 * u ** 3 - 3 * u * u + 1, u ** 3 - 2 * u * u + u, 3 * u * u - 2 * u ** 3, u ** 3 - u * u]
    return [h[0] * A[0] + h[1] * v + h[2] * B[0] + h[3] * v, mez(A[1], B[1], ss(0, 1, u)) + 0.035 * Math.sin(Math.PI * u) ** 2, mez(A[2] + 0.12 * Math.sin(Math.PI * Math.min(1, u * 3)), B[2], ss(0, 0.85, u))]
  }
  const alto = (f) => -0.03 + 0.016 * Math.cos(2 * TAU * (f - 0.3))
  const pierna = (f, y) => {
    const [z, h, q] = pie(f), dy = CADERA + y - h, D = Math.min(Math.hypot(z, dy), (L1 + L2) * 0.999), dir = Math.atan2(z, dy)
    const a = Math.acos((L1 * L1 + D * D - L2 * L2) / (2 * L1 * D)), rod = Math.PI - Math.acos((L1 * L1 + L2 * L2 - D * D) / (2 * L1 * L2)), m = -(dir + a)
    return [m, rod, q - m - rod]
  }
  return { dur, continuo: true, claves: Array.from({ length: claves }, (_, i) => {
    const f = i / claves, w = f * TAU, y = alto(f), I = pierna(f, y), D = pierna(f + 0.5, y), c = Math.cos(w - 0.1), gira = -0.07 * Math.cos(w), cae = 0.025 * Math.sin(w), codo = (k) => -0.3 - 0.2 * Math.max(0, k)
    const h = {
      cadera: [0, gira, cae], columna: [0.02, -gira * 0.8, -cae * 0.7], pecho: [0.025, -gira * 1.4, -cae * 0.6], cuello: [-0.02, gira * 0.6, 0], cabeza: [-0.025 + 0.012 * Math.cos(2 * w), gira * 0.5, cae * 0.3],
      musloI: [I[0], -gira, -cae], piernaI: [I[1], 0, 0], pieI: [I[2], 0, 0], musloD: [D[0], -gira, -cae], piernaD: [D[1], 0, 0], pieD: [D[2], 0, 0],
      brazoI: [0.04 + brazos * c, 0, -abrir], brazoD: [0.04 - brazos * c, 0, abrir], antebrazoI: [codo(-Math.cos(w - 0.45)), 0, -0.08], antebrazoD: [codo(Math.cos(w - 0.45)), 0, 0.08], manoI: [-0.06, 0, 0], manoD: [-0.06, 0, 0]
    }
    return { t: r3(f), y: r3(y), huesos: Object.fromEntries(Object.entries(h).map(([k, v]) => [k, v.map(r3)])) }
  }) }
}
/** Metros por segundo a los que tiene que avanzar el personaje para que los pies no patinen */
export const velocidad = ({ dur = 1.1, paso = 0.33 } = {}) => (2 * paso) / APOYO / dur
