// Campos de distancia: el "barro" con el que se modelan los cuerpos orgánicos.
// Cada función devuelve la distancia a una superficie (negativa = adentro).
import * as T from 'three'

export const PI = Math.PI
export const V = (x = 0, y = 0, z = 0) => new T.Vector3(x, y, z)
export const mix = (a, b, t) => a + (b - a) * t
export const lim = (x, a = 0, b = 1) => (x < a ? a : x > b ? b : x)
export const ss = (a, b, x) => { x = lim((x - a) / (b - a)); return x * x * (3 - 2 * x) }
export const hyp = Math.hypot

/** Elipsoide */
export const el = (x, y, z, a, b, c, r, s, t) => {
  x -= a; y -= b; z -= c
  const k0 = hyp(x / r, y / s, z / t), k1 = hyp(x / (r * r), y / (s * s), z / (t * t))
  return k1 < 1e-6 ? -Math.min(r, s, t) : (k0 * (k0 - 1)) / k1
}
/** Cápsula entre dos puntos, con un radio en cada punta */
export const cap = (x, y, z, a, b, c, r0, d, e, f, r1) => {
  x -= a; y -= b; z -= c; d -= a; e -= b; f -= c
  const t = lim((x * d + y * e + z * f) / (d * d + e * e + f * f || 1e-9))
  return hyp(x - d * t, y - e * t, z - f * t) - mix(r0, r1, t)
}
/** Unión suave */
export const un = (a, b, k) => { const h = Math.max(k - Math.abs(a - b), 0) / k; return Math.min(a, b) - h * h * k * 0.25 }
/** Resta suave: le saca b a a */
export const cut = (a, b, k) => -un(-a, b, k)

/** Convierte un campo en malla (surface nets). Con todo=false solo calcula cerca de la superficie. */
export function nets(f, h, lo, hi, todo = false, margen = 6) {
  const n = lo.map((l, i) => Math.ceil((hi[i] - l) / h / 4) * 4 + 1), [nx, ny, nz] = n
  const F = new Float32Array(nx * ny * nz).fill(1), id = (i, j, k) => i + nx * (j + ny * k), bx = (nx + 3) >> 2, by = (ny + 3) >> 2, bz = (nz + 3) >> 2, sig = new Uint8Array(bx * by * bz), cerca = [] // bloques de 4×4×4 por donde pasa la superficie
  for (let k = 0; k < nz; k += 4) for (let j = 0; j < ny; j += 4) for (let i = 0; i < nx; i += 4) {
    const d = todo ? 0 : f(lo[0] + (i + 1.5) * h, lo[1] + (j + 1.5) * h, lo[2] + (k + 1.5) * h), lejos = Math.abs(d) > h * margen; sig[(i >> 2) + bx * ((j >> 2) + by * (k >> 2))] = lejos ? (d < 0 ? 1 : 2) : 0; if (!lejos) cerca.push(i, j, k)
    for (let c = k; c < Math.min(k + 4, nz); c++) for (let b = j; b < Math.min(j + 4, ny); b++) for (let a = i; a < Math.min(i + 4, nx); a++)
      F[id(a, b, c)] = lejos ? d : f(lo[0] + a * h, lo[1] + b * h, lo[2] + c * h)
  }
  const vi = new Int32Array(F.length).fill(-1), pos = [], idx = [], q = new Float32Array(8), st = [1, nx, nx * ny]
  const E = [[0, 1], [2, 3], [4, 5], [6, 7], [0, 2], [1, 3], [4, 6], [5, 7], [0, 4], [1, 5], [2, 6], [3, 7]]
  for (let k = 0; k < bz; k++) for (let j = 0; j < by; j++) for (let i = 0; i < bx; i++) { const s = sig[i + bx * (j + by * k)]; if (!s) continue; for (let c = 1; c < 8; c++) { const I = i + (c & 1), J = j + ((c >> 1) & 1), K = k + (c >> 2); if (I >= bx || J >= by || K >= bz) continue; const t = sig[I + bx * (J + by * K)]; if (t && t !== s) { cerca.push(i * 4, j * 4, k * 4, I * 4, J * 4, K * 4); break } } }
  const porCerca = (min, f) => { const visto = new Uint8Array(F.length); for (let q = 0; q < cerca.length; q += 3) { const [i0, j0, k0] = [cerca[q], cerca[q + 1], cerca[q + 2]]; for (let k = Math.max(min, k0 - 1); k < Math.min(k0 + 4, nz - 1); k++) for (let j = Math.max(min, j0 - 1); j < Math.min(j0 + 4, ny - 1); j++) for (let i = Math.max(min, i0 - 1); i < Math.min(i0 + 4, nx - 1); i++) { const o = id(i, j, k); if (!visto[o]) { visto[o] = 1; f(i, j, k) } } } }
  porCerca(0, (i, j, k) => {
    let s = 0
    for (let c = 0; c < 8; c++) { q[c] = F[id(i + (c & 1), j + ((c >> 1) & 1), k + (c >> 2))]; if (q[c] < 0) s++ }
    if (!s || s === 8) return
    let x = 0, y = 0, z = 0, m = 0
    for (const [a, b] of E) if (q[a] < 0 !== q[b] < 0) { const t = q[a] / (q[a] - q[b]); x += mix(a & 1, b & 1, t); y += mix((a >> 1) & 1, (b >> 1) & 1, t); z += mix(a >> 2, b >> 2, t); m++ }
    vi[id(i, j, k)] = pos.length / 3
    pos.push(lo[0] + (i + x / m) * h, lo[1] + (j + y / m) * h, lo[2] + (k + z / m) * h)
  })
  porCerca(1, (i, j, k) => {
    const o = id(i, j, k)
    for (let a = 0; a < 3; a++) {
      const p = F[o] < 0
      if (p === F[o + st[a]] < 0) continue
      const u = st[(a + 1) % 3], v = st[(a + 2) % 3], A = vi[o], B = vi[o - u], C = vi[o - u - v], D = vi[o - v]
      if (A < 0 || B < 0 || C < 0 || D < 0) continue
      p ? idx.push(A, B, C, A, C, D) : idx.push(A, C, B, A, D, C)
    }
  })
  return { pos, idx }
}
export function normalEn(f, x, y, z, e) {
  const a = f(x + e, y - e, z - e), b = f(x - e, y - e, z + e), c = f(x - e, y + e, z - e), d = f(x + e, y + e, z + e)
  return V(a - b - c + d, -a - b + c + d, -a + b - c + d).normalize()
}
/** Saca los triángulos que quedan debajo de otra cosa y nunca se ven */
function destapar(pos, idx, tapado) {
  const n = pos.length / 3, t = new Uint8Array(n), m = new Int32Array(n).fill(-1), P = [], I = []; for (let i = 0; i < n; i++) t[i] = tapado(pos[i * 3], pos[i * 3 + 1], pos[i * 3 + 2]) ? 1 : 0
  for (let i = 0; i < idx.length; i += 3) { if (t[idx[i]] && t[idx[i + 1]] && t[idx[i + 2]]) continue; for (let j = 0; j < 3; j++) { const v = idx[i + j]; if (m[v] < 0) { m[v] = P.length / 3; P.push(pos[v * 3], pos[v * 3 + 1], pos[v * 3 + 2]) } I.push(m[v]) } }
  return { pos: P, idx: I }
}
/** Malla con normales y, si se pide, color y pesos por vértice.
 *  color(x,y,z,N) devuelve [r,g,b] lineal; pesos(x,y,z) devuelve {i:[4], w:[4]} */
export function geoCampo(f, h, lo, hi, { color, pesos, todo, extra, mapa, freno = 1, margen, tapado } = {}) {
  // mapa: una función por eje que estira la grilla para poner más detalle en una zona; freno: cuánto estira como máximo
  let { pos, idx } = nets(mapa ? (x, y, z) => f(mapa[0](x), mapa[1](y), mapa[2](z)) / freno : f, h, lo, hi, todo, margen)
  if (mapa) for (let i = 0; i < pos.length; i++) pos[i] = mapa[i % 3](pos[i])
  if (tapado) ({ pos, idx } = destapar(pos, idx, tapado))
  const n = pos.length / 3, nor = new Float32Array(n * 3), col = color && new Float32Array(n * 3), si = pesos && new Uint16Array(n * 4), sw = pesos && new Float32Array(n * 4), ex = extra && new Float32Array(n)
  for (let i = 0; i < n; i++) {
    const x = pos[i * 3], y = pos[i * 3 + 1], z = pos[i * 3 + 2], N = normalEn(f, x, y, z, h * 0.35)
    nor[i * 3] = N.x; nor[i * 3 + 1] = N.y; nor[i * 3 + 2] = N.z
    if (col) col.set(color(x, y, z, N), i * 3)
    if (si) { const p = pesos(x, y, z); si.set(p.i, i * 4); sw.set(p.w, i * 4) }
    if (ex) ex[i] = extra(x, y, z, N)
  }
  const g = new T.BufferGeometry()
  g.setAttribute('position', new T.Float32BufferAttribute(pos, 3)); g.setAttribute('normal', new T.BufferAttribute(nor, 3))
  if (col) g.setAttribute('color', new T.BufferAttribute(col, 3))
  if (si) { g.setAttribute('skinIndex', new T.BufferAttribute(si, 4)); g.setAttribute('skinWeight', new T.BufferAttribute(sw, 4)) }
  if (ex) g.setAttribute('aLargo', new T.BufferAttribute(ex, 1))
  g.setIndex(idx)
  return g
}
/** Pesos automáticos: cada vértice sigue a los huesos que tiene más cerca. segs: [{h: índice, d(x,y,z)}] */
export function pesosDe(segs, cantidad, blando) {
  const w = new Float32Array(cantidad)
  return (x, y, z) => {
    w.fill(0)
    for (const s of segs) w[s.h] = Math.max(w[s.h], Math.exp(-Math.max(s.d(x, y, z), -blando * 1.5) / blando))
    const i = [0, 0, 0, 0], v = [0, 0, 0, 0]
    for (let k = 0; k < cantidad; k++) { let c = k, a = w[k]; for (let j = 0; j < 4; j++) if (a > v[j]) { [v[j], a] = [a, v[j]]; [i[j], c] = [c, i[j]] } }
    const t = v[0] + v[1] + v[2] + v[3]
    if (!t) return { i: [0, 0, 0, 0], w: [1, 0, 0, 0] }
    return { i, w: v.map((q) => q / t) }
  }
}
/** Arma los huesos. def: [{n, p:[x,y,z], padre}] en orden (los padres primero) */
export function esqueleto(def) {
  const B = {}, pos = Object.fromEntries(def.map((d) => [d.n, d.p])), raiz = new T.Group()
  for (const d of def) {
    const b = new T.Bone(), q = d.padre ? pos[d.padre] : [0, 0, 0]
    b.name = d.n; b.position.set(d.p[0] - q[0], d.p[1] - q[1], d.p[2] - q[2]); b.userData.reposo = b.position.clone()
    B[d.n] = b; (d.padre ? B[d.padre] : raiz).add(b)
  }
  const inv = def.map((d) => new T.Matrix4().makeTranslation(-d.p[0], -d.p[1], -d.p[2]))
  return { raiz, B, pos, skeleton: new T.Skeleton(def.map((d) => B[d.n]), inv), indice: Object.fromEntries(def.map((d, i) => [d.n, i])) }
}
export function piel(geo, mat, esq, nombre) {
  const m = new T.SkinnedMesh(geo, mat)
  m.name = nombre; m.frustumCulled = false; m.castShadow = m.receiveShadow = true
  esq.raiz.add(m); m.bind(esq.skeleton, new T.Matrix4())
  return m
}
export const rgb = (c) => { const k = new T.Color(c); return [k.r, k.g, k.b] }
export const mezcla = (a, b, t) => [mix(a[0], b[0], t), mix(a[1], b[1], t), mix(a[2], b[2], t)]
export const suelto = (color, roughness = 0.8, metalness = 0, o = {}) => new T.MeshStandardMaterial({ color, roughness, metalness, ...o })
