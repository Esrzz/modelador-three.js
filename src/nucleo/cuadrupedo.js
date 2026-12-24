// Perro, gato y parientes. Se modela mirando a +x y al final se gira para que mire a +z.
import * as T from 'three'
import { PI, V, mix, lim, ss, hyp, cap, un, geoCampo, pesosDe, esqueleto, piel, rgb, mezcla, suelto } from './campo.js'

const n = (k, et, def, min, max, g, paso = 0.01) => ({ k, et, def, min, max, paso, g })
const o = (k, et, def, op, g) => ({ k, et, def, op, g }), c = (k, et, def, g) => ({ k, et, def, color: true, g }), s = (k, et, def, g) => ({ k, et, def, si: true, g })
export const PARAMS_CUADRUPEDO = [
  n('tamano', 'Tamaño', 1, 0.2, 4, 'Cuerpo'), n('largo', 'Largo del cuerpo', 1, 0.7, 1.7, 'Cuerpo'), n('patas', 'Largo de patas', 1, 0.35, 1.6, 'Cuerpo'), n('grosor', 'Grosor', 1, 0.65, 1.6, 'Cuerpo'), n('grosorPatas', 'Grosor de patas', 1, 0.7, 1.7, 'Cuerpo'), n('cuello', 'Cuello', 1, 0.5, 2, 'Cuerpo'),
  n('cabeza', 'Cabeza', 1, 0.6, 1.8, 'Cabeza'), n('hocico', 'Largo de hocico', 1, 0.1, 1.9, 'Cabeza'), n('hocicoAlto', 'Alto de hocico', 1, 0.6, 1.6, 'Cabeza'), o('orejas', 'Orejas', 'paradas', ['paradas', 'caidas', 'redondas', 'largas'], 'Cabeza'), n('orejasT', 'Tamaño de orejas', 1, 0.4, 2, 'Cabeza'),
  n('ojos', 'Tamaño de ojos', 1, 0.6, 2, 'Cabeza'), c('iris', 'Iris', '#3a1d0e', 'Cabeza'), s('pupilaGato', 'Pupila de gato', false, 'Cabeza'), c('nariz', 'Nariz', '#17120f', 'Cabeza'), s('bigotes', 'Bigotes', false, 'Cabeza'), s('lengua', 'Lengua afuera', false, 'Cabeza'), n('bocaAbierta', 'Boca abierta', 0, 0, 1, 'Cabeza'),
  o('cola', 'Cola', 'enroscada', ['enroscada', 'arriba', 'baja', 'corta'], 'Cola'), n('colaLargo', 'Largo de cola', 1, 0.4, 1.8, 'Cola'), n('colaGrosor', 'Grosor de cola', 1, 0.5, 2, 'Cola'),
  c('color1', 'Color principal', '#c9672a', 'Pelaje'), c('color2', 'Color claro', '#fbead0', 'Pelaje'), c('color3', 'Color de dibujo', '#5d3114', 'Pelaje'), o('patron', 'Dibujo', 'panza y cara', ['liso', 'panza y cara', 'manchas', 'rayas', 'mascara', 'medias'], 'Pelaje'), n('pelo', 'Largo de pelo', 1, 0, 2.5, 'Pelaje'),
  s('collar', 'Collar', false, 'Accesorios'), c('cCollar', 'Color de collar', '#c3163a', 'Accesorios'),
  o('pose', 'Pose', 'parado', ['parado', 'sentado', 'agazapado'], 'Pose'), o('animacion', 'Animación', 'quieto', ['ninguna', 'quieto', 'caminar', 'correr'], 'Pose')
]
export const HUESOS_CUADRUPEDO = ['cadera', 'pecho', 'cuello', 'cabeza', 'mandibula', 'orejaI', 'orejaD', 'cola1', 'cola2', 'brazoI', 'antebrazoI', 'manoI', 'musloI', 'piernaI', 'pieI', 'brazoD', 'antebrazoD', 'manoD', 'musloD', 'piernaD', 'pieD']
// Rotaciones en z del modelo original (subir la trompa = positivo)
const POSES = {
  parado: {}, agazapado: { cadera: [0, 0, -0.12], brazoI: [0, 0, -0.7], brazoD: [0, 0, -0.7], antebrazoI: [0, 0, 1.25], antebrazoD: [0, 0, 1.25], manoI: [0, 0, -0.45], manoD: [0, 0, -0.45], musloI: [0, 0, 0.6], musloD: [0, 0, 0.6], piernaI: [0, 0, -1.0], piernaD: [0, 0, -1.0], pieI: [0, 0, 0.55], pieD: [0, 0, 0.55], cuello: [0, 0, -0.35], cabeza: [0, 0, 0.45] },
  sentado: { cadera: [0, 0, 0.8], cuello: [0, 0, -0.3], cabeza: [0, 0, -0.45], brazoI: [0, 0, -0.8], brazoD: [0, 0, -0.8], musloI: [0, -0.22, 0.72], musloD: [0, 0.22, 0.72], piernaI: [0, 0, -1.52], piernaD: [0, 0, -1.52], pieI: [0, 0, 1.36], pieD: [0, 0, 1.36], cola1: [0, 0, -0.45] }
}
const meneo = (f, v, k) => ({ cola1: [k * Math.sin(f * 2 * PI * v), 0, 0], cola2: [k * Math.sin(f * 2 * PI * v - 0.7), 0, 0] })
const ANIMS = {
  quieto: { dur: 3, en: (f) => ({ ...meneo(f, 6, 0.28), cabeza: [0.05 * Math.sin(f * 2 * PI), 0, 0.02 * Math.sin(f * 4 * PI)], orejaI: [0.2 * Math.max(0, Math.sin(f * 2 * PI)) ** 20, 0, 0] }) },
  caminar: { dur: 0.95, en: (f) => marcha(f, 0.42, [0, 0.5, 0.75, 0.25], 0.006) }, correr: { dur: 0.48, en: (f) => ({ ...marcha(f, 0.8, [0, 0.12, 0.5, 0.62], 0.03), cadera: [0, 0, 0.1 * Math.sin(f * 2 * PI)], pecho: [0, 0, -0.14 * Math.sin(f * 2 * PI)] }) }
}
export { POSES as POSES_CUADRUPEDO, ANIMS as ANIM_CUADRUPEDO }
function marcha(f, m, d, y) {
  const r = { ...meneo(f, 2, 0.22), cabeza: [0, 0, 0.04 * Math.sin(f * 4 * PI)], y: y * Math.sin(f * 4 * PI) }
  ;[['brazoI', 'antebrazoI'], ['brazoD', 'antebrazoD'], ['musloI', 'piernaI'], ['musloD', 'piernaD']].forEach(([a, b], i) => { const w = (f + d[i]) * 2 * PI, sube = Math.max(0, Math.cos(w)); r[a] = [0, 0, m * Math.sin(w)]; r[b] = [0, 0, (i < 2 ? -1 : -0.7) * m * 1.5 * sube]; if (i > 1) r['pie' + a.slice(-1)] = [0, 0, m * 0.7 * sube] })
  return r
}

export function crearCuadrupedo(P, calidad = 1) {
  const kp = P.patas, dY = (kp - 1) * 0.36, dl = (P.largo - 1) * 0.2, hc = P.cabeza, g = P.grosor, gp = P.grosorPatas
  const Y = (y) => (y < 0.06 ? y : y < 0.36 ? 0.06 + (y - 0.06) * ((0.3 + dY) / 0.3) : y + dY), X = (x) => (x > 0.02 ? x + dl : x < -0.05 ? x - dl : x), q3 = ([x, y, z]) => [X(x), Y(y), z * mix(1, g, 0.7)]
  const cc = 0.05 * (P.cuello - 1), N0 = [0.275 + dl + cc * 0.6, 0.585 + dY + cc], cz = ([x, y, z]) => [N0[0] + (x - 0.275) * hc, N0[1] + (y - 0.585) * hc, z * hc]
  const prims = [], A = (h, a, b, r0, r1, k = 0.035, w = 0) => prims.push({ h, a, b, r0, r1, k, w })
  A('cadera', q3([-0.21, 0.405, 0]), q3([-0.06, 0.402, 0]), 0.098 * g, 0.106 * g); A('pecho', q3([-0.06, 0.402, 0]), q3([0.13, 0.4, 0]), 0.106 * g, 0.122 * g); A('pecho', q3([0.19, 0.385, 0]), q3([0.215, 0.43, 0]), 0.088 * g, 0.085 * g, 0.05)
  A('cuello', q3([0.18, 0.45, 0]), cz([0.275, 0.585, 0]), 0.092 * mix(1, g, 0.6), 0.078 * hc, 0.05); A('cabeza', cz([0.318, 0.652, 0]), cz([0.335, 0.655, 0]), 0.088 * hc, 0.086 * hc, 0.04)
  const hx = 0.39 + 0.072 * P.hocico, ha = P.hocicoAlto; A('cabeza', cz([0.385, 0.632, 0]), cz([hx, 0.622, 0]), 0.043 * hc * ha, 0.029 * hc * ha, 0.03 * hc); A('mandibula', cz([0.375, 0.59 - 0.006 * (ha - 1), 0]), cz([hx - 0.016, 0.585 - 0.006 * (ha - 1), 0]), 0.027 * hc, 0.017 * hc, 0.012 * hc)
  A('cabeza', cz([0.345, 0.622, 0.043]), cz([0.362, 0.612, 0.036]), 0.056 * hc, 0.045 * hc, 0.03 * hc, 1)
  const t = P.orejasT, e0 = cz([0.3, 0.715, 0.054])
  if (P.orejas === 'paradas') A('oreja', e0, cz([0.3 + 0.018 * t, 0.715 + 0.078 * t, 0.054 + 0.014 * t]), 0.037 * hc * mix(1, t, 0.6), 0.007 * hc, 0.018, 2)
  if (P.orejas === 'redondas') A('oreja', e0, cz([0.303, 0.715 + 0.03 * t, 0.066]), 0.034 * hc * mix(1, t, 0.6), 0.034 * hc * mix(1, t, 0.6), 0.016, 2)
  if (P.orejas === 'caidas') { A('oreja', cz([0.3, 0.712, 0.066]), cz([0.312, 0.7, 0.092]), 0.024 * hc, 0.026 * hc, 0.016, 3); A('oreja', cz([0.312, 0.7, 0.094]), cz([0.33, 0.7 - 0.085 * t, 0.106]), 0.026 * hc, 0.022 * hc, 0.015, 3) }
  if (P.orejas === 'largas') { A('oreja', e0, cz([0.285, 0.715 + 0.17 * t, 0.075]), 0.024 * hc, 0.026 * hc, 0.016, 2); A('oreja', cz([0.285, 0.715 + 0.17 * t, 0.075]), cz([0.28, 0.715 + 0.21 * t, 0.08]), 0.026 * hc, 0.012 * hc, 0.01, 2) }
  const L = (h, a, b, r0, r1, k) => A(h, q3(a), q3(b), r0 * mix(1, gp, 1), r1 * gp, k, 1)
  L('brazo', [0.15, 0.37, 0.066], [0.125, 0.245, 0.076], 0.066, 0.038, 0.04); L('antebrazo', [0.125, 0.245, 0.076], [0.142, 0.09, 0.078], 0.037, 0.026, 0.015); L('mano', [0.142, 0.085, 0.078], [0.17, 0.031, 0.08], 0.027, 0.029, 0.014)
  L('muslo', [-0.2, 0.375, 0.055], [-0.15, 0.245, 0.08], 0.088, 0.05, 0.04); L('pierna', [-0.15, 0.245, 0.08], [-0.252, 0.135, 0.08], 0.048, 0.025, 0.02); L('pie', [-0.255, 0.135, 0.08], [-0.236, 0.036, 0.08], 0.024, 0.026, 0.014)
  for (const d of [-0.017, 0, 0.017]) { L('mano', [0.168, 0.026, 0.08 + d], [0.193 - Math.abs(d) * 0.35, 0.02, 0.08 + d * 1.1], 0.018, 0.0145, 0.005); L('pie', [-0.23, 0.026, 0.08 + d], [-0.192 - Math.abs(d) * 0.35, 0.02, 0.08 + d * 1.1], 0.019, 0.0145, 0.005) }
  const cl = P.colaLargo, cg = P.colaGrosor, TP = { enroscada: [[-0.27, 0.455], [-0.335, 0.52], [-0.35, 0.6], [-0.305, 0.662], [-0.235, 0.655], [-0.2, 0.6]].map(([x, y]) => [-0.27 + (x + 0.27) * mix(1, cl, 0.6), 0.455 + (y - 0.455) * mix(1, cl, 0.6)]), arriba: [[-0.27, 0.455], [-0.35, 0.49], [-0.4, 0.56], [-0.41, 0.64], [-0.39, 0.72], [-0.41, 0.79]].map(([x, y]) => [-0.27 + (x + 0.27) * cl, 0.455 + (y - 0.455) * cl]), baja: [[-0.27, 0.445], [-0.33, 0.42], [-0.365, 0.36], [-0.385, 0.29], [-0.41, 0.23], [-0.45, 0.2]].map(([x, y]) => [-0.27 + (x + 0.27) * cl, 0.445 + (y - 0.445) * cl]), corta: [[-0.27, 0.455], [-0.3, 0.475], [-0.325, 0.495]] }[P.cola]
  const TR = P.cola === 'enroscada' ? [0.03, 0.04, 0.047, 0.05, 0.044, 0.022] : P.cola === 'corta' ? [0.03, 0.03, 0.024] : [0.029, 0.027, 0.026, 0.025, 0.023, 0.015]
  for (let i = 0; i < TP.length - 1; i++) A(i < 2 ? 'cola1' : 'cola2', [TP[i][0] - dl, TP[i][1] + dY, 0], [TP[i + 1][0] - dl, TP[i + 1][1] + dY, 0], TR[i] * cg, TR[i + 1] * cg, 0.012)
  // w: 0 centro, 1 par simétrico, 2 oreja parada (chata de frente), 3 oreja caída (chata de costado)
  const dist = (p, x, y, z) => { if (p.w) z = Math.abs(z); if (p.w === 2) return cap(x * 1.9, y, z, p.a[0] * 1.9, p.a[1], p.a[2], p.r0, p.b[0] * 1.9, p.b[1], p.b[2], p.r1) / 1.35; if (p.w === 3) return cap(x, y, z * 2.4, p.a[0], p.a[1], p.a[2] * 2.4, p.r0, p.b[0], p.b[1], p.b[2] * 2.4, p.r1) / 1.6; return cap(x, y, z, p.a[0], p.a[1], p.a[2], p.r0, p.b[0], p.b[1], p.b[2], p.r1) }
  const f = (x, y, z) => { let d = 9; for (const p of prims) { const e = dist(p, x, y, z); if (e < d + p.k) d = un(d, e, p.k) } return d }

  const def = [['cadera', q3([-0.2, 0.41, 0])], ['pecho', q3([0, 0.42, 0]), 'cadera'], ['cuello', q3([0.19, 0.47, 0]), 'pecho'], ['cabeza', cz([0.29, 0.61, 0]), 'cuello'], ['mandibula', cz([0.372, 0.598, 0]), 'cabeza'], ['orejaI', e0, 'cabeza'], ['orejaD', e0, 'cabeza'], ['cola1', [TP[0][0] - dl, TP[0][1] + dY, 0], 'cadera'], ['cola2', [TP[2][0] - dl, TP[2][1] + dY, 0], 'cola1']]
  // el original mira a +x: su izquierda es -z
  for (const S of ['I', 'D']) def.push(['brazo' + S, q3([0.15, 0.37, 0.07]), 'pecho'], ['antebrazo' + S, q3([0.125, 0.245, 0.08]), 'brazo' + S], ['mano' + S, q3([0.142, 0.09, 0.08]), 'antebrazo' + S], ['muslo' + S, q3([-0.2, 0.38, 0.065]), 'cadera'], ['pierna' + S, q3([-0.15, 0.245, 0.085]), 'muslo' + S], ['pie' + S, q3([-0.255, 0.135, 0.08]), 'pierna' + S])
  const D = def.map(([h, p, padre]) => ({ n: h, padre, p: [p[0], p[1], /I$/.test(h) ? -p[2] : p[2]] })), E = esqueleto(D), I = E.indice
  const segs = []; for (const p of prims) if (!p.w || I[p.h] !== undefined) segs.push({ h: I[p.h], d: (x, y, z) => dist(p, x, y, z) }); else for (const [S, q] of [['I', -1], ['D', 1]]) segs.push({ h: I[p.h + S], d: (x, y, z) => (z * q < -0.012 ? 1 : dist(p, x, y, z)) })
  const pesos = pesosDe(segs, D.length, 0.0115)
  const c1 = rgb(P.color1), c2 = rgb(P.color2), c3 = rgb(P.color3), rosa = rgb('#e0a48c'), pat = P.patron
  const cercano = (x, y, z) => { let b = 9, h = ''; for (const p of prims) { const d = dist(p, x, y, z); if (d < b) { b = d; h = p.h } } return h }
  const eC = cz([0.333, 0.654, 0]), eD = V(0.075, 0.018, 0.043).normalize(), er = 0.0145 * P.ojos * hc, golpe = (a, d) => { let q = 0; for (let i = 0; i < 60; i++) q -= f(a[0] + d.x * q, a[1] + d.y * q, a[2] + d.z * q) * 0.8; return [a[0] + d.x * q, a[1] + d.y * q, a[2] + d.z * q] }, ojo = golpe(eC, eD)
  const colorear = (x, y, z, N) => {
    const az = Math.abs(z), h = cercano(x, y, z), u = (x - N0[0]) / hc + 0.275, v = (y - N0[1]) / hc + 0.585, w = az / hc, cola = h.startsWith('cola'), cabz = h === 'cabeza' || h === 'mandibula' || h === 'oreja', pata = /brazo|mano|muslo|pierna|pie/.test(h), on = 0.012 * Math.sin(x * 90 + y * 60) + 0.008 * Math.sin(z * 130 + x * 40), yy = y - dY
    let k = mezcla(c1, [c1[0] * 0.55, c1[1] * 0.5, c1[2] * 0.45], pat === 'liso' ? 0 : ss(0.47, 0.53, yy) * (cabz ? 0.15 : 0.35)), m = 0
    if (pat !== 'liso' && pat !== 'mascara') {
      if (cola) m = pat === 'panza y cara' ? ss(-0.005, 0.03, (x + 0.285 + dl) * N.x + (yy - 0.575) * N.y + on * 0.6) * (P.cola === 'enroscada' ? 1 : 0) : 0
      else if (cabz) { m = Math.max(ss(0.655, 0.632, v + on * 0.5) * ss(0.31, 0.35, u), ss(0.41, 0.44, u) * ss(0.645, 0.63, v)); if (pat === 'panza y cara') m = Math.max(m, ss(0.019, 0.012, hyp(u - 0.402, v - 0.712, w - 0.03))); if (h === 'oreja') m = 0 }
      else if (pata) m = Math.max(ss(0.15, 0.06, y + on), pat === 'medias' ? 0 : ss(-0.2, -0.75, N.z * Math.sign(z)) * 0.8)
      else m = pat === 'medias' ? 0 : Math.max(ss(-0.05, -0.5, N.y + on * 8) * ss(0.5, 0.42, yy), ss(0.25, 0.7, N.x + on * 4) * ss(0.17, 0.22, x - dl) * ss(0.6, 0.52, yy))
    }
    if (pat === 'manchas') { const q = Math.sin(x * 17 + 1.3) * Math.sin(y * 19 + 0.4) + Math.sin(z * 21 + x * 9) * 0.7; k = mezcla(c2, q > 0.75 ? c3 : c1, ss(0.12, 0.2, Math.abs(q) + (q > 0 ? 0 : -0.3))); m *= 0.5 }
    if (pat === 'rayas') { const q = cabz ? Math.sin(w * 190 + 1.2) * ss(0.67, 0.71, v) : cola ? Math.sin((y + x * 0.6) * 95) : Math.sin(x * 62 + Math.sin(yy * 20) * 1.4) * ss(0.33, 0.42, yy) + (pata ? Math.sin(y * 85) * ss(0.33, 0.3, yy) : 0); k = mezcla(k, c3, ss(0.35, 0.65, q) * (1 - m) * 0.85) }
    if (pat === 'mascara') k = mezcla(c1, c3, Math.max(h === 'oreja' ? 1 : 0, cabz ? ss(0.35, 0.39, u) * 0.95 : 0, cola ? 0.9 : 0, pata ? ss(0.24, 0.1, y) : 0))
    k = mezcla(k, c2, m)
    if (h === 'oreja' && N.x > 0.35 && P.orejas !== 'caidas') k = mezcla(k, rosa, ss(0.35, 0.8, N.x) * ss(0.715, 0.74, v))
    if (cabz && u > 0.395 && Math.abs(v - 0.6) < 0.0055) k = mezcla(k, [0.05, 0.025, 0.02], 0.75)
    return mezcla(k, [0.04, 0.02, 0.015], ss(er * 1.45, er * 1.05, hyp(x - ojo[0], y - ojo[1], az - ojo[2])) * 0.85)
  }
  const largoPelo = (x, y, z) => { const h = cercano(x, y, z), u = (x - N0[0]) / hc + 0.275, ed = hyp(x - ojo[0], y - ojo[1], Math.abs(z) - ojo[2]); let l = h.startsWith('cola') ? 0.032 : h === 'oreja' ? 0.0055 : h === 'cabeza' || h === 'mandibula' ? mix(0.016, 0.0035, ss(0.36, 0.43, u)) : /brazo|mano|muslo|pierna|pie/.test(h) ? mix(0.004, 0.015, ss(0.05, 0.3, y)) : h === 'cuello' ? 0.029 : 0.022; return l * mix(0.1, 1, ss(er * 0.8, er * 2.1, ed)) }
  const xs = [...prims.map((p) => Math.min(p.a[0], p.b[0]) - Math.max(p.r0, p.r1)), 0], xm = prims.map((p) => Math.max(p.a[0], p.b[0]) + Math.max(p.r0, p.r1)), ym = prims.map((p) => Math.max(p.a[1], p.b[1]) + Math.max(p.r0, p.r1)), zm = prims.map((p) => Math.max(p.a[2], p.b[2]) + Math.max(p.r0, p.r1))
  const geo = geoCampo(f, 0.0105 * calidad, [Math.min(...xs) - 0.04, -0.04, -Math.max(...zm) - 0.04], [Math.max(...xm) + 0.04, Math.max(...ym) + 0.04, Math.max(...zm) + 0.04], { color: colorear, pesos, extra: P.pelo > 0.02 ? largoPelo : null })
  piel(geo, suelto('#fff', 0.85, 0, { vertexColors: true }), E, 'cuerpo')
  if (P.pelo > 0.02) piel(capas(geo, calidad > 1.2 ? 8 : 18), peluche(P.pelo), E, 'pelo').castShadow = false

  const fija = (h, g0, m, x, y, z) => { const o = new T.Mesh(g0, m), b = E.pos[h]; o.position.set(x - b[0], y - b[1], z - b[2]); o.castShadow = o.receiveShadow = true; E.B[h].add(o); return o }
  { const g0 = new T.SphereGeometry(er, 32, 40); g0.rotateZ(-PI / 2); const p = g0.attributes.position, k = [], ir = rgb(P.iris)
    for (let i = 0; i < p.count; i++) { const y = p.getY(i) / er, z = p.getZ(i) / er, r = hyp(y, z), pu = P.pupilaGato ? hyp(z * 3.6, y) < 0.62 : r < 0.42; k.push(...(p.getX(i) < 0 ? [0.03, 0.02, 0.015] : pu ? [0.004, 0.003, 0.003] : r < 0.86 ? mezcla(ir, [ir[0] * 0.4, ir[1] * 0.4, ir[2] * 0.4], ss(0.55, 0.86, r)) : [0.02, 0.014, 0.01])) }
    g0.setAttribute('color', new T.Float32BufferAttribute(k, 3)); const m = new T.MeshPhysicalMaterial({ vertexColors: true, roughness: 0.06, clearcoat: 1 })
    for (const q of [1, -1]) { const o = fija('cabeza', g0, m, ojo[0] - er * 0.28, ojo[1], q * (ojo[2] - er * 0.1)); o.rotation.y = -q * 0.42; o.name = 'ojo' } }
  const nz = golpe(cz([hx - 0.02, 0.625, 0]), V(1, 0.25, 0).normalize()), mn = new T.MeshPhysicalMaterial({ color: P.nariz, roughness: 0.32, clearcoat: 0.8 }), nr = fija('cabeza', new T.SphereGeometry(0.018 * hc * (P.hocico < 0.6 ? 0.62 : 1), 24, 18), mn, nz[0] - 0.004, nz[1] + 0.002, 0); nr.scale.set(0.8, 0.78, 1.12); nr.name = 'nariz'
  if (P.lengua) { const g0 = new T.SphereGeometry(1, 24, 14), p = g0.attributes.position; for (let i = 0; i < p.count; i++) { const x = p.getX(i), y = p.getY(i), z = p.getZ(i); p.setXYZ(i, x * 0.042 * hc, (y * 0.0045 - Math.max(0, x + 0.1) ** 2 * 0.026) * hc, z * 0.0165 * hc) } g0.computeVertexNormals(); const l = cz([hx - 0.024, 0.6035, 0]); fija('mandibula', g0, new T.MeshPhysicalMaterial({ color: '#e8687a', roughness: 0.35, clearcoat: 0.5 }), ...l).name = 'lengua' }
  if (P.bigotes) { const m = suelto('#f4efe6', 0.6); for (const q of [1, -1]) for (let i = 0; i < 4; i++) { const a = cz([hx - 0.012, 0.618 + i * 0.004, 0.022]), g0 = new T.TubeGeometry(new T.CatmullRomCurve3([V(0, 0, 0), V(-0.005, 0.006 * (i - 1), q * 0.04 * hc), V(-0.02, 0.012 * (i - 2), q * 0.082 * hc)]), 10, 0.0007, 5); fija('cabeza', g0, m, a[0], a[1], q * a[2]).castShadow = false } }
  if (P.collar) { const a = q3([0.18, 0.45, 0]), b = cz([0.275, 0.585, 0]), t0 = 0.58, p = [mix(a[0], b[0], t0), mix(a[1], b[1], t0), 0], ang = Math.atan2(b[1] - a[1], b[0] - a[0]) - PI / 2, r = mix(0.092 * mix(1, g, 0.6), 0.078 * hc, t0) + 0.012 + 0.008 * Math.min(1.4, P.pelo); const co = fija('cuello', new T.TorusGeometry(r, 0.011, 12, 48), suelto(P.cCollar, 0.45), ...p); co.rotation.set(PI / 2, 0, 0); const w = new T.Group(); w.name = 'collar'; w.position.copy(co.position); w.rotation.z = ang; co.position.set(0, 0, 0); co.scale.z = 1.4; co.parent.add(w); w.add(co); const d = new T.Mesh(new T.CylinderGeometry(0.018, 0.018, 0.004, 28), suelto('#f0b63c', 0.22, 1)); d.rotation.z = PI / 2; d.position.set(r + 0.012, -0.024, 0); w.add(d) }
  E.B.mandibula.userData.base = [0, 0, -0.42 * P.bocaAbierta]
  const raiz = new T.Group(); E.raiz.rotation.y = -PI / 2; raiz.add(E.raiz); raiz.scale.setScalar(P.tamano)
  return { ...E, raiz, poses: POSES, anims: ANIMS, ajustar(p) { // al sentarse la cadera baja hasta el piso
    const b = E.B.cadera; b.position.copy(b.userData.reposo); if (p === 'sentado') { b.position.y = 0.137 + (g - 1) * 0.06; b.position.x += 0.03 } if (p === 'agazapado') b.position.y -= 0.085 * kp } }
}
function capas(g, K) {
  const n = g.attributes.position.count, I = g.index.array, r = new T.BufferGeometry(), rep = (a, t) => { const o = new t(a.length * K); for (let i = 0; i < K; i++) o.set(a, i * a.length); return o }
  for (const k of ['position', 'normal', 'color', 'skinWeight', 'aLargo']) r.setAttribute(k, new T.BufferAttribute(rep(g.attributes[k].array, Float32Array), g.attributes[k].itemSize))
  r.setAttribute('skinIndex', new T.BufferAttribute(rep(g.attributes.skinIndex.array, Uint16Array), 4))
  const h = new Float32Array(n * K), J = new Uint32Array(I.length * K); for (let i = 0; i < K; i++) { h.fill((i + 1) / K, i * n, (i + 1) * n); for (let j = 0; j < I.length; j++) J[i * I.length + j] = I[j] + i * n }
  r.setAttribute('aCapa', new T.BufferAttribute(h, 1)); r.setIndex(new T.BufferAttribute(J, 1)); return r
}
/** Pelo por capas: cáscaras que se van agujereando hacia la punta */
function peluche(largo) {
  const m = suelto('#fff', 0.8, 0, { vertexColors: true }), u = { uLargo: { value: largo } }; m.userData.soloVista = true
  m.onBeforeCompile = (s) => {
    Object.assign(s.uniforms, u)
    s.vertexShader = 'attribute float aCapa,aLargo;varying float vH;varying vec3 vP;uniform float uLargo;\n' + s.vertexShader.replace('#include <begin_vertex>', `#include <begin_vertex>
    vH=aCapa;vP=position;vec3 fl=normalize(vec3(-.75,-.65,0.));fl-=normal*dot(fl,normal);transformed+=(normal*aCapa+fl*aCapa*aCapa*.75)*aLargo*uLargo;`)
    s.fragmentShader = `varying float vH;varying vec3 vP;
    float h3(vec3 p){p=fract(p*.3183+vec3(.71,.113,.419));p*=17.;return fract(p.x*p.y*p.z*(p.x+p.y+p.z));}
    float n3(vec3 x){vec3 i=floor(x),f=fract(x);f=f*f*(3.-2.*f);return mix(mix(mix(h3(i),h3(i+vec3(1,0,0)),f.x),mix(h3(i+vec3(0,1,0)),h3(i+vec3(1,1,0)),f.x),f.y),mix(mix(h3(i+vec3(0,0,1)),h3(i+vec3(1,0,1)),f.x),mix(h3(i+vec3(0,1,1)),h3(i+vec3(1,1,1)),f.x),f.y),f.z);}
    ` + s.fragmentShader.replace('#include <color_fragment>', `#include <color_fragment>
    float st=n3(vP*330.+3.),cl=n3(vP*75.);if(st*.8+cl*.2<mix(.22,.74,vH))discard;diffuseColor.rgb*=mix(.5,1.12,pow(vH,.7))*mix(.86,1.1,cl);`)
  }
  return m
}
