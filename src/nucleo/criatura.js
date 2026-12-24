// Criatura libre: una lista de piezas de arcilla que se funden entre sí. Cada pieza es también un hueso,
// y su "rol" dice cómo se mueve. Con esto se arma cualquier bicho sin programar nada nuevo.
import * as T from 'three'
import { PI, mix, lim, ss, hyp, un, cut, normalEn, geoCampo, pesosDe, esqueleto, piel, rgb, mezcla, suelto } from './campo.js'
import { expandir, animarPorRol } from './esqueleto.js'

export const ROLES = ['cuerpo', 'cabeza', 'mandibula', 'pata', 'brazo', 'ala', 'cola', 'tentaculo', 'fija']
const n = (k, et, def, min, max, g, paso = 0.01) => ({ k, et, def, min, max, paso, g })
export const PARAMS_CRIATURA = [
  { k: 'piezas', et: 'Piezas', def: [{ n: 'cuerpo', a: [0, 0.4, -0.15], b: [0, 0.4, 0.15], r0: 0.2, r1: 0.18, color: '#7d9b5a', rol: 'cuerpo' }], piezas: true, g: 'Piezas' },
  n('tamano', 'Tamaño', 1, 0.1, 8, 'Criatura'), { k: 'patron', et: 'Dibujo', def: 'liso', op: ['liso', 'manchas', 'rayas', 'escamas', 'panza clara'], g: 'Criatura' }, { k: 'color2', et: 'Color del dibujo', def: '#d8cfa8', color: true, g: 'Criatura' }, n('grano', 'Tamaño del dibujo', 1, 0.2, 4, 'Criatura'),
  n('irregular', 'Piel irregular', 0, 0, 1, 'Criatura'), n('rugosidad', 'Rugosidad', 0.7, 0, 1, 'Criatura'), n('opacidad', 'Opacidad', 1, 0.15, 1, 'Criatura'), n('brillo', 'Brillo propio', 0, 0, 3, 'Criatura'),
  { k: 'ojos', et: 'Ojos', def: [], ojos: true, g: 'Ojos' }, { k: 'iris', et: 'Iris', def: '#e0a51e', color: true, g: 'Ojos' }, { k: 'pupila', et: 'Pupila', def: 'redonda', op: ['redonda', 'vertical', 'sin pupila'], g: 'Ojos' },
  { k: 'animacion', et: 'Animación', def: 'quieto', op: ['ninguna', 'quieto', 'caminar', 'volar', 'nadar', 'atacar'], g: 'Movimiento' }, n('energia', 'Exageración', 1, 0.2, 2.5, 'Movimiento')
]
/** Distancia a un triángulo, para alas y aletas */
function tri(x, y, z, A, B, C) {
  const s = (a, b) => [a[0] - b[0], a[1] - b[1], a[2] - b[2]], d = (a, b) => a[0] * b[0] + a[1] * b[1] + a[2] * b[2], cr = (a, b) => [a[1] * b[2] - a[2] * b[1], a[2] * b[0] - a[0] * b[2], a[0] * b[1] - a[1] * b[0]]
  const p = [x, y, z], ab = s(B, A), bc = s(C, B), ca = s(A, C), pa = s(p, A), pb = s(p, B), pc = s(p, C), N = cr(ab, ca), lado = (e, q) => Math.sign(d(cr(e, N), q))
  if (lado(ab, pa) + lado(bc, pb) + lado(ca, pc) < 2) { const e = (u, q) => { const t = lim(d(u, q) / (d(u, u) || 1e-9)); return hyp(u[0] * t - q[0], u[1] * t - q[1], u[2] * t - q[2]) }; return Math.min(e(ab, pa), e(bc, pb), e(ca, pc)) }
  return Math.abs(d(N, pa)) / Math.sqrt(d(N, N) || 1e-9)
}
const dist = (p, x, y, z) => {
  const { a, b } = p
  if (p.c) return tri(x, y, z, a, b, p.c) - p.r0
  const dx = b[0] - a[0], dy = b[1] - a[1], dz = b[2] - a[2], X = x - a[0], Y = y - a[1], Z = z - a[2], t = lim((X * dx + Y * dy + Z * dz) / (dx * dx + dy * dy + dz * dz || 1e-9)), e = p.chato || [1, 1, 1], q = hyp((X - dx * t) / e[0], (Y - dy * t) / e[1], (Z - dz * t) / e[2]), r = mix(p.r0, p.r1 ?? p.r0, t)
  return (q - r) * Math.min(...e)
}
export { expandir }

export function crearCriatura(P, calidad = 1) {
  const L = expandir(P.piezas), solidas = L.filter((p) => !p.resta), restas = L.filter((p) => p.resta)
  if (!solidas.length) throw new Error('La criatura necesita al menos una pieza que no reste')
  const lo = [9e9, 9e9, 9e9], hi = [-9e9, -9e9, -9e9]
  for (const p of solidas) for (const q of [p.a, p.b, p.c].filter(Boolean)) { const e = p.chato || [1, 1, 1], r = Math.max(p.r0, p.r1 ?? 0); for (let i = 0; i < 3; i++) { lo[i] = Math.min(lo[i], q[i] - r * (p.c ? 1 : e[i])); hi[i] = Math.max(hi[i], q[i] + r * (p.c ? 1 : e[i])) } }
  const diag = hyp(hi[0] - lo[0], hi[1] - lo[1], hi[2] - lo[2]), h = (diag / 150) * calidad, m = h * 4 + diag * 0.02
  const f = (x, y, z) => { let d = 9e9; for (const p of solidas) { const e = dist(p, x, y, z), k = p.k ?? 0.04; if (e < d + k) d = d > 1e9 ? e : un(d, e, k) } for (const p of restas) d = cut(d, dist(p, x, y, z), p.k ?? 0.02); return P.irregular ? d + P.irregular * diag * 0.006 * Math.sin((x * 31) / diag * 1.7 + Math.sin(z * 23 / diag) * 2) * Math.sin(y * 37 / diag * 1.7) * Math.sin(z * 34 / diag * 1.7 + 1) : d }
  const E = esqueleto(solidas.map((p) => ({ n: p.n, p: p.a, padre: solidas.some((q) => q.n === p.padre) ? p.padre : null })))
  const pesos = pesosDe(solidas.map((p) => ({ h: E.indice[p.n], d: (x, y, z) => dist(p, x, y, z) })), solidas.length, diag * 0.011)
  const cols = solidas.map((p) => rgb(p.color || '#999999')), c2 = rgb(P.color2), G = 10 / (diag * P.grano)
  const color = (x, y, z, N) => {
    let s = 0, k = [0, 0, 0]; const D = solidas.map((p) => dist(p, x, y, z)), mn = Math.min(...D)
    D.forEach((d, i) => { const w = Math.exp(-(d - mn) / (diag * 0.006)) * (solidas[i].k === 0 ? 3 : 1); s += w; for (let j = 0; j < 3; j++) k[j] += cols[i][j] * w }); k = k.map((v) => v / s)
    const propia = solidas[D.indexOf(mn)].sinDibujo ? 0 : 1; let t = 0
    if (P.patron === 'manchas') t = ss(0.35, 0.6, Math.sin(x * G * 2.1 + 1) * Math.sin(y * G * 2.4) + Math.sin(z * G * 1.9 + x * G) * 0.6)
    if (P.patron === 'rayas') t = ss(0.3, 0.6, Math.sin(z * G * 4 + Math.sin(y * G * 2) * 1.2 + x * G * 0.4))
    if (P.patron === 'escamas') t = 0.55 * ss(0.2, 0.9, Math.abs(Math.sin((y + x) * G * 5)) * Math.abs(Math.sin((z - y * 0.6) * G * 5)))
    if (P.patron === 'panza clara') t = ss(-0.1, -0.65, N.y)
    return mezcla(k, c2, t * propia)
  }
  const mat = new T.MeshPhysicalMaterial({ vertexColors: true, roughness: P.rugosidad, transparent: P.opacidad < 1, opacity: P.opacidad, clearcoat: P.rugosidad < 0.35 ? 0.6 : 0, emissive: P.brillo ? cols.length && new T.Color(...cols[0]) : '#000', emissiveIntensity: P.brillo })
  piel(geoCampo(f, h, lo.map((v) => v - m), hi.map((v) => v + m), { color, pesos }), mat, E, 'cuerpo')
  // ojos
  const ir = rgb(P.iris)
  P.ojos.forEach((o, i) => { for (const q of o.espejo === false ? [1] : [1, -1]) {
    const g = new T.SphereGeometry(o.r, 28, 32); g.rotateX(PI / 2); const p = g.attributes.position, k = []
    for (let j = 0; j < p.count; j++) { const x = p.getX(j) / o.r, y = p.getY(j) / o.r, r = hyp(x, y), fr = p.getZ(j) > 0, pu = P.pupila === 'vertical' ? hyp(x * 4, y) < 0.7 : r < 0.36; k.push(...(P.pupila === 'sin pupila' ? ir : fr && pu ? [0.004, 0.003, 0.003] : fr && r < 0.82 ? mezcla(ir, [ir[0] * 0.35, ir[1] * 0.35, ir[2] * 0.35], ss(0.4, 0.82, r)) : [0.03, 0.022, 0.018])) }
    g.setAttribute('color', new T.Float32BufferAttribute(k, 3)); const e = new T.Mesh(g, new T.MeshPhysicalMaterial({ vertexColors: true, roughness: 0.06, clearcoat: 1, emissive: P.pupila === 'sin pupila' && P.brillo ? P.iris : '#000', emissiveIntensity: P.brillo })), hu = L.find((s) => !s.resta && (s.n === o.hueso || s.n === o.hueso + (q > 0 ? 'I' : 'D'))) || solidas.find((s) => s.rol === 'cabeza') || solidas[0]
    const c = [q * o.p[0], o.p[1], o.p[2]]; for (let j = 0; j < 8; j++) { const N = normalEn(f, ...c, h), d = (f(...c) + o.r * 0.3) * 0.8; c[0] -= N.x * d; c[1] -= N.y * d; c[2] -= N.z * d } // se apoya solo sobre la piel
    e.name = 'ojo ' + i; e.position.set(c[0] - hu.a[0], c[1] - hu.a[1], c[2] - hu.a[2]); e.rotation.set(-(o.arriba || 0), q * (o.afuera ?? 0.35), 0); e.castShadow = true; E.B[hu.n].add(e)
  } })
  const raiz = new T.Group(); raiz.add(E.raiz); raiz.scale.setScalar(P.tamano)
  return { ...E, raiz, poses: {}, ...animarPorRol(solidas, diag, P.energia) }
}
