// Esqueletos para mallas: los propios (hechos en el editor) y los que vienen de una figura convertida.
import * as T from 'three'
import { PI, lim, hyp, esqueleto } from './campo.js'
import { POSES_HUMANO, ANIM_HUMANO } from './humano.js'
import { POSES_CUADRUPEDO, ANIM_CUADRUPEDO } from './cuadrupedo.js'

const esp = (p) => [-p[0], p[1], p[2]]
/** Duplica las piezas o huesos espejados (pata → pataI y pataD) y los ordena con los padres primero */
export function expandir(piezas) {
  const par = Object.fromEntries(piezas.map((p) => [p.n, p.espejo])), L = []
  piezas.forEach((p, i) => { if (!p.espejo) L.push({ ...p, i, lado: p.lado || 0, padre: p.padre && par[p.padre] !== undefined ? p.padre + (par[p.padre] ? 'I' : '') : null }); else for (const [S, q] of [['I', 1], ['D', -1]]) L.push({ ...p, i, lado: q, n: p.n + S, padre: p.padre && par[p.padre] !== undefined ? p.padre + (par[p.padre] ? S : '') : null, a: q > 0 ? p.a : esp(p.a), b: q > 0 ? p.b : esp(p.b), c: p.c && (q > 0 ? p.c : esp(p.c)) }) })
  const O = [], puesto = new Set(); while (O.length < L.length) { const antes = O.length; for (const p of L) if (!puesto.has(p.n) && (!p.padre || puesto.has(p.padre))) { O.push(p); puesto.add(p.n) } if (O.length === antes) { const p = L.find((q) => !puesto.has(q.n)); if (!p) break; p.padre = null } }
  return O
}
/** Animaciones según el rol de cada hueso. Las cadenas (cola, tentáculos) ondulan de a poco hacia la punta */
export function animarPorRol(H, diag, e = 1) {
  const pn = Object.fromEntries(H.map((p) => [p.n, p])), hondo = (p) => { let c = 0, q = pn[p.padre]; while (q && q.rol === p.rol) { c++; q = pn[q.padre] } return c }, info = H.map((p) => ({ p, s: p.lado || 1, d: hondo(p) }))
  const raices = info.filter((o) => o.p.rol === 'pata' && !o.d), ordenZ = [...new Set(raices.map((o) => o.p.a[2].toFixed(2)))].sort((a, b) => b - a)
  for (const o of info) if (o.p.rol === 'pata') { let q = o.p; while (pn[q.padre]?.rol === 'pata') q = pn[q.padre]; o.fase = ((ordenZ.indexOf(q.a[2].toFixed(2)) + (q.lado < 0 ? 1 : 0)) % 2) * PI; let u = q; for (const w of H) if (w.rol === 'pata' && w.lado === q.lado && w.padre === u.n) u = w; o.insecto = Math.abs(u.b[0] - q.a[0]) > Math.abs(u.b[1] - q.a[1]) * 0.55 }
  const raizN = H.find((p) => !p.padre)?.n || H[0].n, bip = ordenZ.length === 1
  const mover = (modo) => (t) => {
    const w = t * 2 * PI, R = {}, andar = modo === 'caminar', vol = modo === 'volar', nad = modo === 'nadar', ata = modo === 'atacar' ? Math.sin(Math.min(1, t * 1.6) * PI) ** 2 : 0
    for (const { p, s, d, fase, insecto } of info) {
      let x = 0, y = 0, z = 0
      if (p.rol === 'cola' || p.rol === 'tentaculo') { const a = (nad ? 0.22 : andar ? 0.15 : 0.09) * e, q = w - d * 0.8 + (p.a[0] + p.a[2]) * 5; y = a * Math.sin(q); x = p.rol === 'tentaculo' ? a * 0.8 * Math.cos(q) : 0.03 * Math.sin(q) }
      if (p.rol === 'ala') { const a = (vol ? 0.75 : 0.07) * e; z = s * a * Math.sin(w - d * 0.9) * (d ? 0.7 : 1) }
      if (p.rol === 'pata') { if (andar) { const q = w + fase; if (insecto) { y = d ? 0 : s * 0.32 * e * Math.sin(q); z = (d ? -0.5 : 1) * s * 0.28 * e * Math.max(0, Math.cos(q)) } else x = d ? 0.75 * e * Math.max(0, Math.cos(q)) * (d % 2 ? 1 : -0.8) : -0.5 * e * Math.sin(q) } else if (vol) x = d ? 0.5 : 0.7 }
      if (p.rol === 'brazo') x = andar ? s * (bip ? 0.45 : 0.3) * e * Math.sin(w) * (d ? 0.35 : 1) : -ata * (d ? 0.5 : 1.1) + 0.03 * Math.sin(w)
      if (p.rol === 'cabeza') { x = 0.04 * e * Math.sin(w * (andar ? 2 : 1)) + ata * 0.35 * (d ? -0.5 : 1); y = andar || d ? 0 : 0.05 * Math.sin(w) }
      if (p.rol === 'mandibula') x = 0.03 + 0.03 * Math.sin(w) + ata * 0.55
      if (p.rol === 'cuerpo' && d) { x = 0.02 * Math.sin(w); if (nad || andar) y = 0.05 * e * Math.sin(w - d) }
      if (x || y || z) R[p.n] = [x, y, z]
    }
    if (ata) R[raizN] = [(R[raizN]?.[0] || 0) + 0.18 * ata, 0, 0]
    R.y = diag * (vol ? 0.035 * Math.sin(w + 2) : andar ? 0.006 * Math.sin(w * 2) : nad ? 0.01 * Math.sin(w) : 0.002 * Math.sin(w)); return R
  }
  return { base: raizN, anims: { quieto: { dur: 2.6, en: mover('quieto') }, caminar: { dur: 0.9, en: mover('caminar') }, volar: { dur: 0.7, en: mover('volar') }, nadar: { dur: 1.4, en: mover('nadar') }, atacar: { dur: 1.1, en: mover('atacar') } } }
}

/** Pesos automáticos: cada vértice sigue a los huesos más cercanos, sin saltar de un lado al otro del cuerpo */
export function pesosAutomaticos(M, H, diag) {
  const n = M.P.length / 3, hi = new Uint16Array(n * 4), hw = new Float32Array(n * 4), k = diag * 0.022, D = new Float32Array(H.length)
  for (let i = 0; i < n; i++) {
    const x = M.P[i * 3], y = M.P[i * 3 + 1], z = M.P[i * 3 + 2]; let m = 9e9
    H.forEach((h, j) => { const [ax, ay, az] = h.a, dx = h.b[0] - ax, dy = h.b[1] - ay, dz = h.b[2] - az, t = lim(((x - ax) * dx + (y - ay) * dy + (z - az) * dz) / (dx * dx + dy * dy + dz * dz || 1e-9)); let d = hyp(x - ax - dx * t, y - ay - dy * t, z - az - dz * t); if (h.lado && x * h.lado < 0) d += Math.abs(x) * 3; D[j] = d; if (d < m) m = d })
    const o = [...D.keys()].sort((a, b) => D[a] - D[b]).slice(0, 4); let s = 0; const w = o.map((j) => { const q = Math.exp(-(D[j] - m) / k); s += q; return q }); o.forEach((j, e) => { hi[i * 4 + e] = j; hw[i * 4 + e] = w[e] / s })
  }
  M.HI = hi; M.HW = hw; M.pesosAuto = true
}
const caja = (M) => { const lo = [9e9, 9e9, 9e9], hi = [-9e9, -9e9, -9e9]; for (let i = 0; i < M.P.length; i++) { lo[i % 3] = Math.min(lo[i % 3], M.P[i]); hi[i % 3] = Math.max(hi[i % 3], M.P[i]) } return { lo, hi, t: hi.map((v, i) => v - lo[i]) } }
/** Arma la figura (huesos, poses, animaciones) de una malla que tiene params.esqueleto */
export function figuraDeMalla(M, p) {
  const e = p.esqueleto, c = caja(M), diag = hyp(...c.t)
  if (e.base === 'libre') {
    const H = expandir(e.huesos); if (!H.length) return null; const E = esqueleto(H.map((h) => ({ n: h.n, p: h.a, padre: h.padre }))); if (!M.HI || M.pesosAuto) pesosAutomaticos(M, H, diag)
    return { ...E, poses: {}, ...animarPorRol(H, diag, p.energia || 1), esLibre: true }
  }
  const E = esqueleto(e.huesos); for (const [n, r] of Object.entries(e.fijos || {})) if (E.B[n]) E.B[n].userData.base = r
  const f = { ...E, poses: e.base === 'humano' ? POSES_HUMANO : POSES_CUADRUPEDO, anims: { ...(e.base === 'humano' ? ANIM_HUMANO : ANIM_CUADRUPEDO) } }
  if (e.baja) f.ajustar = (q) => { const b = E.B.cadera; b.position.copy(b.userData.reposo); const d = e.baja[q]; if (d) b.position.add(new T.Vector3(...d)) }
  return f
}
/** Lo que hay que guardar de una figura para que, ya convertida en malla, siga teniendo su esqueleto */
export function esqueletoDe(fig, tipo, piezas) {
  if (tipo === 'criatura') return { base: 'libre', huesos: expandir(piezas).filter((q) => !q.resta).map(({ n, padre, a, b, rol, lado }) => ({ n, padre, a, b, rol, lado })) }
  const huesos = Object.entries(fig.B).map(([n, b]) => ({ n, p: fig.pos[n], ...(b.parent?.isBone ? { padre: b.parent.name } : {}) })), e = { base: tipo, huesos }
  const fijos = Object.fromEntries(Object.entries(fig.B).filter(([, b]) => b.userData.base).map(([n, b]) => [n, b.userData.base])); if (Object.keys(fijos).length) e.fijos = fijos
  if (fig.ajustar) { e.baja = {}; for (const q of Object.keys(fig.poses)) { fig.ajustar(q); const b = fig.B.cadera, d = b.position.clone().sub(b.userData.reposo); if (d.length() > 1e-5) e.baja[q] = d.toArray() } }
  if (tipo === 'cuadrupedo') e.eje = 'z'
  return e
}

/* ---------- plantillas que se ajustan a la malla ---------- */
export const PLANTILLAS = { persona: 'Persona', cuadrupedo: 'Cuatro patas', ave: 'Con alas', cadena: 'Serpiente o cola', uno: 'Un solo hueso' }
export function plantilla(tipo, M) {
  const { lo, hi, t } = caja(M), P = M.P, cx = (lo[0] + hi[0]) / 2, H = t[1], Y = (f) => lo[1] + H * f, r = (p) => p.map((v) => +v.toFixed(4)), E = { espejo: true }
  const h = (n, padre, rol, a, b, x = {}) => ({ n, padre, rol, a: r(a), b: r(b), ...x })
  /** Promedio de los vértices que cumplen algo */
  const prom = (f, si) => { const s = [0, 0, 0]; let n = 0; for (let i = 0; i < P.length; i += 3) if (f(P[i], P[i + 1], P[i + 2])) { s[0] += P[i]; s[1] += P[i + 1]; s[2] += P[i + 2]; n++ } return n ? s.map((v) => v / n) : si }
  const extremo = (k, sg, f) => { let m = -9e9, o = null; for (let i = 0; i < P.length; i += 3) if (f(P[i], P[i + 1], P[i + 2]) && P[i + k] * sg > m) { m = P[i + k] * sg; o = [P[i], P[i + 1], P[i + 2]] } return o }
  if (tipo === 'uno') return [h('raiz', null, 'cuerpo', [cx, lo[1], (lo[2] + hi[2]) / 2], [cx, hi[1], (lo[2] + hi[2]) / 2])]
  if (tipo === 'cadena') { const k = t.indexOf(Math.max(...t)), N = 8, L = [], sg = k === 2 ? -1 : 1; const at = (f) => { const v = sg > 0 ? lo[k] + t[k] * f : hi[k] - t[k] * f, w = t[k] / N * 0.7; const p = prom((x, y, z) => Math.abs([x, y, z][k] - v) < w, [cx, Y(0.5), (lo[2] + hi[2]) / 2]); p[k] = v; return p }; for (let i = 0; i < N; i++) L.push(h('tramo' + (i + 1), i ? 'tramo' + i : null, i ? 'cola' : 'cuerpo', at(i / N), at((i + 1) / N))); return L }
  if (tipo === 'persona' || tipo === 'ave') {
    const zc = prom((x, y) => y > Y(0.45) && y < Y(0.7), [cx, 0, (lo[2] + hi[2]) / 2])[2], pie = prom((x, y) => x > cx && y < Y(0.06), [cx + t[0] * 0.12, lo[1], zc]), man = extremo(0, 1, (x, y) => y > Y(0.25) && y < Y(0.92)) || [hi[0], Y(0.6), zc], ph = Math.max(0.03 * H, Math.abs(pie[0] - cx)), hom = [cx + Math.min(H * 0.1, t[0] * 0.25), Y(0.79), zc], cod = hom.map((v, i) => (v + man[i]) / 2)
    const L = [h('cadera', null, 'cuerpo', [cx, Y(0.5), zc], [cx, Y(0.6), zc]), h('columna', 'cadera', 'cuerpo', [cx, Y(0.6), zc], [cx, Y(0.7), zc]), h('pecho', 'columna', 'cuerpo', [cx, Y(0.7), zc], [cx, Y(0.82), zc]), h('cabeza', 'pecho', 'cabeza', [cx, Y(0.85), zc], [cx, Y(0.99), zc]),
      h('muslo', 'cadera', 'pata', [cx + ph * 0.8, Y(0.49), zc], [cx + ph * 0.95, Y(0.27), zc], E), h('pierna', 'muslo', 'pata', [cx + ph * 0.95, Y(0.27), zc], [cx + ph, Y(0.05), zc - H * 0.01], E), h('pie', 'pierna', 'fija', [cx + ph, Y(0.05), zc - H * 0.01], [cx + ph, Y(0.015), zc + H * 0.07], E)]
    if (tipo === 'persona') L.push(h('brazo', 'pecho', 'brazo', hom, cod, E), h('antebrazo', 'brazo', 'brazo', cod, hom.map((v, i) => v + (man[i] - v) * 0.86), E), h('mano', 'antebrazo', 'fija', hom.map((v, i) => v + (man[i] - v) * 0.86), man, E)); else L.push(h('ala', 'pecho', 'ala', hom, cod, E), h('punta', 'ala', 'ala', cod, man, E))
    return L
  }
  const zm = (lo[2] + hi[2]) / 2, yc = Y(0.58), del = prom((x, y, z) => x > cx && y < Y(0.08) && z > zm, [cx + t[0] * 0.25, lo[1], hi[2] - t[2] * 0.25]), tra = prom((x, y, z) => x > cx && y < Y(0.08) && z <= zm, [cx + t[0] * 0.25, lo[1], lo[2] + t[2] * 0.2]), hoc = extremo(2, 1, (x, y) => y > Y(0.45)) || [cx, Y(0.8), hi[2]], col = extremo(2, -1, (x, y) => y > Y(0.3)) || [cx, yc, lo[2]], zd = del[2], zt = tra[2], cz = [cx, Math.max(hoc[1], Y(0.72)), hoc[2] - t[2] * 0.2]
  return [h('cadera', null, 'cuerpo', [cx, yc, zt], [cx, yc, (zt + zd) / 2]), h('pecho', 'cadera', 'cuerpo', [cx, yc, (zt + zd) / 2], [cx, yc, zd]), h('cuello', 'pecho', 'cabeza', [cx, yc, zd], cz), h('cabeza', 'cuello', 'cabeza', cz, [cx, hoc[1], hoc[2]]),
    ...[['brazo', 'pecho', del], ['muslo', 'cadera', tra]].flatMap(([n, p, f]) => [h(n, p, 'pata', [f[0], yc, f[2]], [f[0], Y(0.3), f[2]], E), h(n === 'brazo' ? 'antebrazo' : 'pierna', n, 'pata', [f[0], Y(0.3), f[2]], [f[0], lo[1], f[2]], E)]),
    h('cola1', 'cadera', 'cola', [cx, yc, zt], [cx, (yc + col[1]) / 2, (zt + col[2]) / 2]), h('cola2', 'cola1', 'cola', [cx, (yc + col[1]) / 2, (zt + col[2]) / 2], [cx, col[1], col[2]])]
}
