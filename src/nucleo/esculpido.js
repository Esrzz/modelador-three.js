/* Esculpir con datos: una lista de formas que se suman, restan o tallan, y de ahí sale una sola malla.
   Lo usan la parte "escultura" (objetos sueltos) y las "prendas" de una persona (ropa y equipo que calzan sobre el cuerpo).
   DOC describe cada cosa: de ahí salen el catálogo y el validador para IA. */
import * as T from 'three'
import { mix, lim, ss, hyp, el, cap, un, cut, rgb, mezcla, geoCampo } from './campo.js'
import { ruido3 } from './formas.js'
import { relieve, RELIEVES, uvCaja, materialCalco } from './relieves.js'

export const DOC = {
  formas: {
    caja: { tam: '[ancho, alto, prof]', r: 'redondeo de cantos (0)' }, esfera: { radio: 'm' }, elipsoide: { radios: '[x, y, z]' }, capsula: { a: '[x,y,z]', b: '[x,y,z]', r0: 'radio en a', r1: 'radio en b (r0)' },
    cilindro: { radio: 'm', radio2: 'radio arriba (= radio)', alto: 'sobre el eje y', r: 'redondeo (0)' }, aro: { radio: 'm', tubo: 'grosor', alto: 'estira la sección sobre el eje (0)' }, contorno: { puntos: '[[x,y],...] polígono cerrado, visto de frente', alto: 'espesor en z', r: 'redondeo (0)' },
    torno: { puntos: '[[radio,y],...] perfil cerrado que gira sobre el eje y', r: 'redondeo (0)' }, tubo: { puntos: '[[x,y,z],...] pasa por todos, en curva', radio: 'm', radio2: 'radio al final (= radio)', cinta: 'aplasta: [ancho, espesor] en vez de redondo', cerrado: 'true une las puntas' },
    plano: { normal: '[x,y,z]: queda lo que está del lado contrario', d: 'distancia al origen (0)' },
    cuerpo: { de: 'zona o lista: torso, brazos, piernas, pies, craneo, cara (solo prendas)', mezcla: 'cuánto se funden las zonas (0.035)', arrugas: '0 a 2: pliegues de tela en codos, axilas, cintura, rodillas y tobillos (0)' }, prenda: { n: 'nombre de una prenda anterior: su superficie, para apoyarse encima con "inflar" (solo prendas)' }
  },
  ops: { sumar: 'agrega (la que se usa si no se pone op)', restar: 'saca', cortar: 'deja solo lo que cae adentro', surco: 'talla una línea sobre el borde de la forma: ancho, hondo (metros). Costuras, juntas', relieve: 'levanta lo de adentro: levanta (metros; negativo hunde), borde (0.001)', ruido: 'irregularidad: levanta (metros), frecuencia', arrugas: 'pliegues de tela en codos, axilas, cintura, rodillas y tobillos (solo prendas): levanta, 0 a 2 (1)', pintar: 'solo cambia el color de lo de adentro: color, borde' },
  comunes: { op: 'qué hace', k: 'fundido con lo anterior, en metros (0 = canto vivo)', pos: '[x,y,z]', rot: '[x,y,z] radianes', espejo: 'true: se repite en -x', inflar: 'agranda parejo, en metros', hueco: 'deja solo una cáscara de ese espesor', repetir: '{ n: veces, paso: [x,y,z] } copias en fila', color: '#rrggbb' },
  material: { color: 'color base', rugosidad: '0 espejo, 1 mate (0.8)', metal: '0 a 1 (0)', relieve: Object.keys(RELIEVES).join(', '), relieveFuerza: '0 a 2 (0.6)', relieveTam: 'lado del mosaico en metros', barniz: '0 a 1 (0)', sombra: 'oscurece los huecos, 0 a 1 (0.6)', desgaste: 'variación de color, 0 a 1 (0.15)' },
  prenda: { n: 'nombre único', formas: 'lista de formas', origen: 'hueso cuya posición es el 0,0,0 (si falta, el piso entre los pies). En brazo, antebrazo y mano el eje y sigue al brazo', apoyar: '{ sobre: prenda o "cuerpo", en: [x,y] o [[x,y],...], hacia: [0,0,-1], hundir: 0, giro: 0 }: busca la superficie desde afuera y pone ahí el 0,0,0 con +z hacia afuera. "en" se mide en los ejes del origen', espejo: 'true: la repite del otro lado', rigido: 'true: sigue entera a su hueso, sin doblarse', detalle: 'tamaño del triángulo en metros (0.005). Es lo que más pesa', detalleMax: 'para piezas finas: al simplificar, el triángulo no pasa de este tamaño', tapa: 'true: borra la piel que queda debajo', oculta: 'true: no se dibuja, pero sirve de apoyo para otras', calco: '{ svg | imagen, tam: [ancho, alto], alto: separación (0.0008), relieve: 0 a 2, rugosidad, metal, curvo: true }: un dibujo pegado; no lleva formas. Necesita "apoyar" para saber dónde' }
}
export const PARAMS_ESCULTURA = [{ k: 'formas', et: 'Formas', def: [{ forma: 'caja', tam: [0.3, 0.3, 0.3], r: 0.03 }], json: true, g: 'Forma' }, { k: 'detalle', et: 'Detalle (m)', def: 0.006, min: 0.001, max: 0.05, paso: 0.0005, g: 'Forma' }, { k: 'calcos', et: 'Dibujos', def: [], json: true, g: 'Forma' }]

const segm = (px, py, ax, ay, bx, by) => { const dx = bx - ax, dy = by - ay, t = lim(((px - ax) * dx + (py - ay) * dy) / (dx * dx + dy * dy || 1e-12)); return hyp(px - ax - dx * t, py - ay - dy * t) }
const poligono = (P) => (x, y) => { let d = 1e9, s = 1; for (let i = 0, j = P.length - 1; i < P.length; j = i++) { const [ax, ay] = P[i], [bx, by] = P[j]; d = Math.min(d, segm(x, y, ax, ay, bx, by)); if (ay > y !== by > y && x < ((bx - ax) * (y - ay)) / (by - ay) + ax) s = -s } return s * d }
const junta = (a, b) => Math.min(Math.max(a, b), 0) + hyp(Math.max(a, 0), Math.max(b, 0))
/** Caja que encierra unos puntos, con margen */
const cajaDe = (P, m) => [[0, 1, 2].map((k) => Math.min(...P.map((p) => p[k])) - m), [0, 1, 2].map((k) => Math.max(...P.map((p) => p[k])) + m)]
/** Cada forma: función de distancia y lo que ocupa: radio, medias medidas o caja [desde, hasta] */
const HACER = {
  caja: (s) => { const r = s.r || 0, [a, b, c] = s.tam.map((v) => v / 2 - r); return [(x, y, z) => { const X = Math.abs(x) - a, Y = Math.abs(y) - b, Z = Math.abs(z) - c; return hyp(Math.max(X, 0), Math.max(Y, 0), Math.max(Z, 0)) + Math.min(Math.max(X, Y, Z), 0) - r }, s.tam.map((v) => v / 2)] },
  esfera: (s) => [(x, y, z) => hyp(x, y, z) - s.radio, s.radio], elipsoide: (s) => { const [a, b, c] = s.radios; return [(x, y, z) => el(x, y, z, 0, 0, 0, a, b, c), s.radios] },
  capsula: (s) => { const a = s.a, b = s.b, r = s.r1 ?? s.r0; return [(x, y, z) => cap(x, y, z, a[0], a[1], a[2], s.r0, b[0], b[1], b[2], r), cajaDe([a, b], Math.max(s.r0, r))] },
  cilindro: (s) => { const r = s.r || 0, h = s.alto / 2 - r, a = s.radio, b = s.radio2 ?? a, k = Math.cos(Math.atan2(Math.abs(a - b), s.alto)); return [(x, y, z) => junta((hyp(x, z) - mix(a, b, lim(y / s.alto + 0.5)) + r) * k, Math.abs(y) - h) - r, [Math.max(a, b), s.alto / 2, Math.max(a, b)]] },
  aro: (s) => { const h = (s.alto || 0) / 2; return [(x, y, z) => hyp(hyp(x, z) - s.radio, Math.max(0, Math.abs(y) - h)) - s.tubo, [s.radio + s.tubo, h + s.tubo, s.radio + s.tubo]] },
  contorno: (s) => { const r = s.r || 0, f = poligono(s.puntos), h = s.alto / 2 - r; return [(x, y, z) => junta(f(x, y) + r, Math.abs(z) - h) - r, cajaDe(s.puntos.flatMap(([x, y]) => [[x, y, -s.alto / 2], [x, y, s.alto / 2]]), 0)] },
  torno: (s) => { const f = poligono(s.puntos), r = s.r || 0, m = Math.max(...s.puntos.map((p) => p[0])); return [(x, y, z) => f(hyp(x, z), y) - r, cajaDe(s.puntos.flatMap(([, y]) => [[-m, y, -m], [m, y, m]]), r)] },
  tubo: (s) => {
    const c = new T.CatmullRomCurve3(s.puntos.map((p) => new T.Vector3(...p)), !!s.cerrado), n = Math.max(4, Math.min(480, s.puntos.length * 6)), P = c.getSpacedPoints(n), r0 = s.radio ?? 0, r1 = s.radio2 ?? r0, ci = s.cinta, m = ci ? hyp(...ci) / 2 : Math.max(r0, r1)
    // tramos de a 8 con una esfera que los encierra, para saltear los que están lejos
    const G = []; for (let i = 0; i < n; i += 8) { const q = P.slice(i, Math.min(n, i + 8) + 1), c = q.reduce((a, b) => a.add(b), new T.Vector3()).divideScalar(q.length); G.push([i, Math.min(n, i + 8), c.x, c.y, c.z, Math.max(...q.map((v) => v.distanceTo(c))) + m]) }
    return [(x, y, z) => { let d = 1e9, cota = 1e9; for (const q of G) { const v = hyp(x - q[2], y - q[3], z - q[4]) + q[5]; if (v < cota) cota = v } for (const [i0, i1, gx, gy, gz, gr] of G) { if (hyp(x - gx, y - gy, z - gz) - gr > Math.min(d, cota)) continue; for (let i = i0; i < i1; i++) { const a = P[i], b = P[i + 1]; const v = ci ? (() => { const dx = b.x - a.x, dy = b.y - a.y, dz = b.z - a.z, t = lim(((x - a.x) * dx + (y - a.y) * dy + (z - a.z) * dz) / (dx * dx + dy * dy + dz * dz || 1e-12)), l = hyp(dx, dy) || 1, ex = x - a.x - dx * t, ey = y - a.y - dy * t, ez = z - a.z - dz * t; return junta(Math.abs((-dy * ex + dx * ey) / l) - ci[0] / 2 + ci[1] / 2, Math.abs(ez)) - ci[1] / 2 })() : cap(x, y, z, a.x, a.y, a.z, mix(r0, r1, i / n), b.x, b.y, b.z, mix(r0, r1, (i + 1) / n)); if (v < d) d = v } } return d }, cajaDe(P.map((p) => p.toArray()), m)]
  },
  plano: (s) => { const l = hyp(...s.normal), [a, b, c] = s.normal.map((v) => v / l), d = s.d || 0; return [(x, y, z) => x * a + y * b + z * c - d, 1e9] }
}
/** Lista de formas → { f, color, lo, hi }. "ajenas" resuelve las formas que dependen del cuerpo */
export function compilar(formas, base = '#c9ccd0', ajenas = {}) {
  const L = [], cb = rgb(base); let lo = [1e9, 1e9, 1e9], hi = [-1e9, -1e9, -1e9]
  for (const s of formas) {
    const op = s.op || 'sumar'; let g, caja = null
    if (op === 'ruido') g = () => 0
    else if (op === 'arrugas') { if (!ajenas.arrugas) throw new Error('"arrugas" solo se puede usar en las prendas de una persona'); g = ajenas.arrugas(s) }
    else if (ajenas[s.forma]) [g, caja] = ajenas[s.forma](s)
    else {
      const h = HACER[s.forma]; if (!h) throw new Error(`No conozco la forma "${s.forma}"`)
      const [f, r] = h(s), p = s.pos || [0, 0, 0], q = s.rot, cj = typeof r === 'number' ? [[-r, -r, -r], [r, r, r]] : typeof r[0] === 'number' ? [r.map((v) => -v), r] : r, M = q && new T.Matrix4().makeRotationFromEuler(new T.Euler(...q)), e = M?.elements, rep = s.repetir
      g = !q ? (x, y, z) => f(x - p[0], y - p[1], z - p[2]) : (x, y, z) => { x -= p[0]; y -= p[1]; z -= p[2]; return f(e[0] * x + e[1] * y + e[2] * z, e[4] * x + e[5] * y + e[6] * z, e[8] * x + e[9] * y + e[10] * z) }
      if (rep) { const w = g, [a, b, c] = rep.paso, l2 = a * a + b * b + c * c || 1; g = (x, y, z) => { const i = Math.round(lim(((x - p[0]) * a + (y - p[1]) * b + (z - p[2]) * c) / l2, 0, rep.n - 1)); return w(x - a * i, y - b * i, z - c * i) } }
      if (s.espejo) { const w = g; g = (x, y, z) => Math.min(w(x, y, z), w(-x, y, z)) }
      const [me, ex] = [[0, 1, 2].map((i) => (cj[0][i] + cj[1][i]) / 2), [0, 1, 2].map((i) => (cj[1][i] - cj[0][i]) / 2)], gi = (v, ab) => (e ? [0, 1, 2].map((i) => ab(e[i]) * v[0] + ab(e[4 + i]) * v[1] + ab(e[8 + i]) * v[2]) : v), M0 = gi(me, (v) => v), X = gi(ex, Math.abs)
      caja = [-1, 1].map((q) => p.map((v, i) => v + M0[i] + q * X[i] + (rep ? Math[q < 0 ? 'min' : 'max'](0, rep.paso[i] * (rep.n - 1)) : 0)))
      if (s.espejo) { const m = Math.max(-caja[0][0], caja[1][0]); caja[0][0] = -m; caja[1][0] = m }
    }
    const inf = s.inflar || 0, w = g; if (inf) { g = (x, y, z) => w(x, y, z) - inf; if (caja) caja = [caja[0].map((v) => v - inf), caja[1].map((v) => v + inf)] }
    if (s.hueco) { const w2 = g, h = s.hueco / 2; g = (x, y, z) => Math.abs(w2(x, y, z) + h) - h }
    if (op === 'sumar') { lo = lo.map((v, i) => Math.min(v, caja[0][i])); hi = hi.map((v, i) => Math.max(v, caja[1][i])) }
    if (op === 'cortar' && caja) { lo = lo.map((v, i) => Math.max(v, caja[0][i])); hi = hi.map((v, i) => Math.min(v, caja[1][i])) }
    L.push({ op, g, barata: !ajenas[s.forma], k: s.k || 0, c: s.color && rgb(s.color), ancho: s.ancho ?? 0.001, hondo: s.hondo ?? 0.0008, alto: s.levanta ?? (op === 'arrugas' ? 1 : 0.001), borde: s.borde ?? 0.001, fr: s.frecuencia ?? 40 })
  }
  const S = L.filter((o) => o.op !== 'pintar'), hayColor = L.some((o) => o.c)
  // recortes simples del final: si el punto cae lejos afuera, no hace falta calcular lo demás
  const ult = S.findLastIndex((o) => o.op === 'sumar'), poda = S.slice(ult + 1).filter((o) => o.op === 'cortar' && o.barata)
  const f = (x, y, z) => {
    let d = 1e3
    for (const o of poda) { const v = o.g(x, y, z); if (v > 0.014) return v }
    for (const o of S) {
      const v = o.op === 'ruido' ? 0 : o.g(x, y, z), k = o.k
      if (o.op === 'sumar') d = k > 0 ? un(d, v, k) : Math.min(d, v)
      else if (o.op === 'restar') d = k > 0 ? cut(d, v, k) : Math.max(d, -v)
      else if (o.op === 'cortar') d = k > 0 ? -un(-d, -v, k) : Math.max(d, v)
      else if (Math.abs(d) < 0.03) { if (o.op === 'surco') { const t = v / o.ancho; if (t * t < 9) d += o.hondo * Math.exp(-t * t) } else if (o.op === 'relieve') d -= o.alto * ss(o.borde, -o.borde, v); else if (o.op === 'arrugas') d -= o.alto * o.g(x, y, z); else if (o.op === 'ruido') d -= o.alto * (ruido3(x * o.fr + 50, y * o.fr + 50, z * o.fr + 50) - 0.5) }
    }
    return d
  }
  const color = (x, y, z) => { let c = cb, m = 1e9; if (!hayColor) return c; for (const o of L) { if (o.op === 'sumar') { const v = o.g(x, y, z); if (v <= m + 1e-5) { m = v; c = o.c || cb } } else if (o.c && (o.op === 'pintar' || o.op === 'relieve')) c = mezcla(c, o.c, ss(o.borde, -o.borde, o.g(x, y, z))); else if (o.c && o.op === 'surco') { const t = o.g(x, y, z) / o.ancho; c = mezcla(c, o.c, Math.exp(-t * t)) } } return c }
  return { f, color, lo, hi }
}
/** Color final por vértice: el de las formas, más sombra en los huecos y desgaste */
export function colorear(C, m, h) {
  const so = m.sombra ?? 0.6, de = m.desgaste ?? 0.15
  return (x, y, z, N) => {
    const c = C.color(x, y, z); let q = 1
    if (so) { let o = 0; for (const e of [1.6, 4]) { const r = e * h; o += lim(C.f(x + N.x * r, y + N.y * r, z + N.z * r) / r) / 2 } q *= mix(1, 0.35 + 0.65 * o, so) }
    if (de) q *= 1 + de * ((ruido3(x * 21 + 9, y * 21 + 9, z * 21 + 9) - 0.5) * 0.9 + (ruido3(x * 90 + 9, y * 90 + 9, z * 90 + 9) - 0.5) * 0.7)
    return [c[0] * q, c[1] * q, c[2] * q]
  }
}
export const claveMaterial = (m) => [m.rugosidad ?? 0.8, m.metal ?? 0, m.relieve || 'ninguno', m.relieveFuerza ?? 0.6, m.relieveTam || 0, m.barniz || 0].join('|')
export function materialEsculpido(m) {
  const n = relieve(m.relieve), o = { color: '#fff', roughness: m.rugosidad ?? 0.8, metalness: m.metal ?? 0, vertexColors: true }; if (n) { o.normalMap = n; const k = m.relieveFuerza ?? 0.6; o.normalScale = new T.Vector2(k, k) }
  return m.barniz ? new T.MeshPhysicalMaterial({ ...o, clearcoat: m.barniz, clearcoatRoughness: 0.12 }) : new T.MeshStandardMaterial(o)
}
export const conUV = (g, m) => (RELIEVES[m.relieve] ? uvCaja(g, m.relieveTam || RELIEVES[m.relieve]) : g)
/** Busca la superficie de f yendo desde "o" en la dirección "d" (normalizada) */
export function marchar(f, o, d, largo = 0.8) { let t = 0; for (let i = 0; i < 160 && t < largo; i++) { const v = f(o[0] + d[0] * t, o[1] + d[1] * t, o[2] + d[2] * t); if (v < 0.00015) return t; t += Math.max(0.0003, v * 0.75) } return null }

export function crearEscultura(p, mat = {}, calidad = 1) {
  const g = new T.Group(), h = Math.max(0.0008, p.detalle * calidad), C = compilar(p.formas, mat.color), aire = h * 3, malla = new T.Mesh(conUV(geoCampo(C.f, h, C.lo.map((v) => v - aire), C.hi.map((v) => v + aire), { color: colorear(C, mat, h), margen: 4.5 }), mat), materialEsculpido(mat)); malla.name = 'escultura'; g.add(malla)
  const listas = []
  for (const c of p.calcos || []) { const M = new T.Matrix4().makeRotationFromEuler(new T.Euler(...(c.rot || [0, 0, 0]))).setPosition(...(c.pos || [0, 0, 0])), k = geoCalco(c, M, C.f), q = materialCalco(c, ...c.tam); listas.push(q.lista); const m = new T.Mesh(k, q.m); m.name = 'calco'; g.add(m) }
  g.traverse((o) => { if (o.isMesh) o.castShadow = o.receiveShadow = true }); return { obj: g, lista: Promise.all(listas) }
}
/** Lámina con el dibujo, apretada contra la superficie de f. M ubica el centro, con +z hacia afuera */
export function geoCalco(c, M, f, d0 = 0.06) {
  const [w, h] = c.tam, nx = Math.max(2, Math.min(60, Math.round(w / 0.004))), ny = Math.max(2, Math.min(60, Math.round(h / 0.004))), g = new T.PlaneGeometry(w, h, nx, ny), p = g.attributes.position, v = new T.Vector3(), d = new T.Vector3(0, 0, -1).transformDirection(M), prof = [], al = c.alto ?? 0.0008
  for (let i = 0; i < p.count; i++) { v.fromBufferAttribute(p, i); v.z = d0; v.applyMatrix4(M); const t = c.curvo === false ? d0 : marchar((x, y, z) => f(x, y, z) - al, v.toArray(), d.toArray(), d0 * 2.5); prof.push(t ?? 9); v.addScaledVector(d, t ?? d0); p.setXYZ(i, v.x, v.y, v.z) }
  // donde la superficie se corta de golpe no hay de qué pegarse: esos triángulos se sacan
  { const I = [], q = g.index.array, salto = Math.max(w / nx, h / ny) * 2.5; for (let i = 0; i < q.length; i += 3) { const t = [prof[q[i]], prof[q[i + 1]], prof[q[i + 2]]]; if (Math.max(...t) - Math.min(...t) < salto && t[0] < 8) I.push(q[i], q[i + 1], q[i + 2]) } g.setIndex(I) }
  if (M.determinant() < 0) { const I = g.index.array; for (let i = 0; i < I.length; i += 3) [I[i + 1], I[i + 2]] = [I[i + 2], I[i + 1]]; const u = g.attributes.uv; for (let i = 0; i < u.count; i++) u.setX(i, 1 - u.getX(i)) }
  g.computeVertexNormals(); return g
}
