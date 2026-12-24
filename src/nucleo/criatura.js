// Criatura libre: una lista de piezas de arcilla que se funden entre sí. Cada pieza es también un hueso,
// y su "rol" dice cómo se mueve. Con esto se arma cualquier bicho sin programar nada nuevo.
import * as T from 'three'
import { PI, mix, lim, ss, hyp, un, cut, normalEn, geoCampo, pesosDe, esqueleto, piel, rgb, mezcla, suelto } from './campo.js'

export const ROLES = ['cuerpo', 'cabeza', 'mandibula', 'pata', 'brazo', 'ala', 'cola', 'tentaculo', 'fija']
const n = (k, et, def, min, max, g, paso = 0.01) => ({ k, et, def, min, max, paso, g })
export const PARAMS_CRIATURA = [
  { k: 'piezas', et: 'Piezas', def: [{ n: 'cuerpo', a: [0, 0.4, -0.15], b: [0, 0.4, 0.15], r0: 0.2, r1: 0.18, color: '#7d9b5a', rol: 'cuerpo' }], piezas: true, g: 'Piezas' },
  n('tamano', 'Tamaño', 1, 0.1, 8, 'Criatura'), { k: 'patron', et: 'Dibujo', def: 'liso', op: ['liso', 'manchas', 'rayas', 'escamas', 'panza clara'], g: 'Criatura' }, { k: 'color2', et: 'Color del dibujo', def: '#d8cfa8', color: true, g: 'Criatura' }, n('grano', 'Tamaño del dibujo', 1, 0.2, 4, 'Criatura'),
  n('irregular', 'Piel irregular', 0, 0, 1, 'Criatura'), n('rugosidad', 'Rugosidad', 0.7, 0, 1, 'Criatura'), n('opacidad', 'Opacidad', 1, 0.15, 1, 'Criatura'), n('brillo', 'Brillo propio', 0, 0, 3, 'Criatura'),
  { k: 'ojos', et: 'Ojos', def: [], ojos: true, g: 'Ojos' }, { k: 'iris', et: 'Iris', def: '#e0a51e', color: true, g: 'Ojos' }, { k: 'pupila', et: 'Pupila', def: 'redonda', op: ['redonda', 'vertical', 'sin pupila'], g: 'Ojos' },
  { k: 'animacion', et: 'Animación', def: 'quieto', op: ['ninguna', 'quieto', 'caminar', 'volar', 'nadar', 'atacar'], g: 'Movimiento' }, n('energia', 'Exageración', 1, 0.2, 2.5, 'Movimiento')
]
const esp = (p) => [-p[0], p[1], p[2]]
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
/** Duplica las piezas espejadas y les pone nombre: pata → pataI y pataD */
export function expandir(piezas) {
  const par = Object.fromEntries(piezas.map((p) => [p.n, p.espejo])), L = []
  piezas.forEach((p, i) => { if (!p.espejo) L.push({ ...p, i, lado: 0, padre: p.padre && par[p.padre] !== undefined ? p.padre + (par[p.padre] ? 'I' : '') : null }); else for (const [S, q] of [['I', 1], ['D', -1]]) L.push({ ...p, i, lado: q, n: p.n + S, padre: p.padre && par[p.padre] !== undefined ? p.padre + (par[p.padre] ? S : '') : null, a: q > 0 ? p.a : esp(p.a), b: q > 0 ? p.b : esp(p.b), c: p.c && (q > 0 ? p.c : esp(p.c)) }) })
  // los padres primero; si hay un círculo, se corta
  const O = [], puesto = new Set(); while (O.length < L.length) { const antes = O.length; for (const p of L) if (!puesto.has(p.n) && (!p.padre || puesto.has(p.padre))) { O.push(p); puesto.add(p.n) } if (O.length === antes) { const p = L.find((q) => !puesto.has(q.n)); if (!p) break; p.padre = null } }
  return O
}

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
  /* movimiento: cada rol tiene el suyo, y las cadenas (cola, tentáculos) ondulan de a poco hacia la punta */
  const pn = Object.fromEntries(solidas.map((p) => [p.n, p])), hondo = (p) => { let c = 0, q = pn[p.padre]; while (q && q.rol === p.rol) { c++; q = pn[q.padre] } return c }, info = solidas.map((p) => ({ p, s: p.lado || 1, d: hondo(p) }))
  const raices = info.filter((o) => o.p.rol === 'pata' && !o.d), ordenZ = [...new Set(raices.map((o) => o.p.a[2].toFixed(3)))].sort((a, b) => b - a); for (const o of info) if (o.p.rol === 'pata') { let q = o.p; while (pn[q.padre]?.rol === 'pata') q = pn[q.padre]; o.fase = ((ordenZ.indexOf(q.a[2].toFixed(3)) + (q.lado < 0 ? 1 : 0)) % 2) * PI; let u = q; for (const w of solidas) if (w.rol === 'pata' && w.lado === q.lado && w.padre === u.n) u = w; o.insecto = Math.abs(u.b[0] - q.a[0]) > Math.abs(u.b[1] - q.a[1]) * 0.55 }
  const e = P.energia, raizN = solidas.find((p) => !p.padre)?.n || solidas[0].n
  const mover = (modo) => (t) => {
    const w = t * 2 * PI, R = {}, andar = modo === 'caminar', vol = modo === 'volar', nad = modo === 'nadar', ata = modo === 'atacar' ? Math.sin(Math.min(1, t * 1.6) * PI) ** 2 : 0
    for (const { p, s, d, fase, insecto } of info) {
      let x = 0, y = 0, z = 0
      if (p.rol === 'cola' || p.rol === 'tentaculo') { const a = (nad ? 0.22 : andar ? 0.15 : 0.09) * e, q = w - d * 0.8 + (p.a[0] + p.a[2]) * 5; y = a * Math.sin(q); x = p.rol === 'tentaculo' ? a * 0.8 * Math.cos(q) : 0.03 * Math.sin(q) }
      if (p.rol === 'ala') { const a = (vol ? 0.75 : 0.07) * e; z = s * a * Math.sin(w - d * 0.9) * (d ? 0.7 : 1) }
      if (p.rol === 'pata') { if (andar) { const q = w + fase; if (insecto) { y = d ? 0 : s * 0.32 * e * Math.sin(q); z = (d ? -0.5 : 1) * s * 0.28 * e * Math.max(0, Math.cos(q)) } else x = d ? 0.75 * e * Math.max(0, Math.cos(q)) * (d % 2 ? 1 : -0.8) : -0.5 * e * Math.sin(q) } else if (vol) x = d ? 0.5 : 0.7 }
      if (p.rol === 'brazo') x = andar ? s * 0.3 * e * Math.sin(w) : -ata * (d ? 0.5 : 1.1) + 0.03 * Math.sin(w)
      if (p.rol === 'cabeza') { x = 0.04 * e * Math.sin(w * (andar ? 2 : 1)) + ata * 0.35 * (d ? -0.5 : 1); y = andar || d ? 0 : 0.05 * Math.sin(w) }
      if (p.rol === 'mandibula') x = 0.03 + 0.03 * Math.sin(w) + ata * 0.55
      if (p.rol === 'cuerpo' && d) { x = 0.02 * Math.sin(w); if (nad || andar) y = 0.05 * e * Math.sin(w - d) }
      if (x || y || z) R[p.n] = [x, y, z]
    }
    if (ata) R[raizN] = [(R[raizN]?.[0] || 0) + 0.18 * ata, 0, 0]
    R.y = diag * (vol ? 0.035 * Math.sin(w + 2) : andar ? 0.006 * Math.sin(w * 2) : nad ? 0.01 * Math.sin(w) : 0.002 * Math.sin(w)); return R
  }
  const raiz = new T.Group(); raiz.add(E.raiz); raiz.scale.setScalar(P.tamano)
  return { ...E, raiz, base: raizN, medida: diag, poses: {}, anims: { quieto: { dur: 2.6, en: mover('quieto') }, caminar: { dur: 0.9, en: mover('caminar') }, volar: { dur: 0.7, en: mover('volar') }, nadar: { dur: 1.4, en: mover('nadar') }, atacar: { dur: 1.1, en: mover('atacar') } } }
}
