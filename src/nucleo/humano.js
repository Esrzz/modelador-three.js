// Humano con parámetros: cuerpo, cara, pelo y ropa salen de la misma "escultura", así la ropa siempre calza.
import * as T from 'three'
import { PI, V, mix, lim, ss, hyp, el, cap, un, cut, geoCampo, pesosDe, esqueleto, piel, rgb, mezcla, suelto } from './campo.js'
import { caraReal, ojoReal, manoReal, hebras, dado, estirar, crearArrugas, lineaPelo } from './realista.js'
import { crearPrendas } from './prendas.js'
import { relieve, uvCaja } from './relieves.js'

const n = (k, et, def, min, max, g, paso = 0.01) => ({ k, et, def, min, max, paso, g })
const o = (k, et, def, op, g) => ({ k, et, def, op, g })
const c = (k, et, def, g) => ({ k, et, def, color: true, g })
const s = (k, et, def, g) => ({ k, et, def, si: true, g })
export const PARAMS_HUMANO = [
  n('altura', 'Altura (m)', 1.75, 0.6, 2.6, 'Cuerpo'), n('cabeza', 'Tamaño de cabeza', 1, 0.7, 2.4, 'Cuerpo'), n('hombros', 'Hombros', 1, 0.7, 1.5, 'Cuerpo'), n('pecho', 'Pecho', 1, 0.7, 1.5, 'Cuerpo'),
  n('busto', 'Busto', 0, 0, 1, 'Cuerpo'), n('cintura', 'Cintura', 1, 0.7, 1.6, 'Cuerpo'), n('cadera', 'Cadera', 1, 0.75, 1.5, 'Cuerpo'), n('musculo', 'Músculo', 0.3, 0, 1, 'Cuerpo'), n('peso', 'Peso', 0, 0, 1, 'Cuerpo'),
  n('piernas', 'Largo de piernas', 1, 0.6, 1.3, 'Cuerpo'), n('brazos', 'Largo de brazos', 1, 0.7, 1.35, 'Cuerpo'), n('manos', 'Tamaño de manos', 1, 0.7, 1.8, 'Cuerpo'), n('cuello', 'Cuello', 1, 0.6, 1.6, 'Cuerpo'),
  c('piel', 'Piel', '#d8a184', 'Cara'), n('caraAncho', 'Ancho de cara', 1, 0.8, 1.3, 'Cara'), n('mandibula', 'Mandíbula', 1, 0.6, 1.5, 'Cara'), n('menton', 'Mentón', 1, 0.5, 1.8, 'Cara'), n('nariz', 'Nariz', 1, 0.3, 2.2, 'Cara'), n('narizAncho', 'Ancho de nariz', 1, 0.5, 1.8, 'Cara'),
  n('ojos', 'Tamaño de ojos', 1, 0.7, 1.8, 'Cara'), n('separacion', 'Separación de ojos', 1, 0.8, 1.25, 'Cara'), c('iris', 'Iris', '#5a7f4a', 'Cara'), n('labios', 'Labios', 0.5, 0, 1.4, 'Cara'), n('boca', 'Ancho de boca', 1, 0.6, 1.5, 'Cara'), c('labio', 'Color de labios', '#b5605a', 'Cara'),
  n('sonrisa', 'Sonrisa', 0.25, -0.6, 1, 'Cara'), n('cejas', 'Grosor de cejas', 1, 0, 2.2, 'Cara'), n('ceno', 'Ceño', 0, -1, 1, 'Cara'), n('orejas', 'Orejas', 1, 0.5, 1.8, 'Cara'), n('puntiagudas', 'Orejas en punta', 0, 0, 1, 'Cara'),
  n('realismo', 'Realismo', 0, 0, 1, 'Cara', 1), n('edad', 'Edad (con realismo)', 0.2, 0, 1, 'Cara'), n('sombraBarba', 'Barba afeitada (con realismo)', 0, 0, 1, 'Cara'),
  o('peinado', 'Peinado', 'corto', ['pelado', 'rapado', 'corto', 'jopo', 'melena', 'largo', 'cola', 'rodete', 'trenzas', 'rulos', 'cresta'], 'Pelo'), c('pelo', 'Color de pelo', '#3a2417', 'Pelo'), n('volumen', 'Volumen', 1, 0.4, 2.2, 'Pelo'), n('largoPelo', 'Largo', 1, 0.4, 2, 'Pelo'), n('mechones', 'Mechones', 1, 0, 2, 'Pelo'),
  o('barba', 'Barba', 'ninguna', ['ninguna', 'corta', 'larga', 'bigote', 'candado'], 'Pelo'),
  o('arriba', 'Arriba', 'remera', ['nada', 'musculosa', 'remera', 'buzo', 'campera', 'armadura', 'vestido', 'tunica'], 'Ropa'), c('cArriba', 'Color de arriba', '#c9d3d8', 'Ropa'), c('cArriba2', 'Detalle de arriba', '#c23b3f', 'Ropa'), o('dibujo', 'Dibujo', 'liso', ['liso', 'rayas', 'puños', 'mitades', 'cuadros'], 'Ropa'),
  o('abajo', 'Abajo', 'pantalon', ['nada', 'short', 'bermuda', 'pantalon', 'ancho', 'pollera', 'pollera larga'], 'Ropa'), c('cAbajo', 'Color de abajo', '#33476b', 'Ropa'), n('holgura', 'Holgura', 1, 0.5, 3, 'Ropa'),
  o('pies', 'Pies', 'zapatillas', ['descalzo', 'zapatillas', 'zapatos', 'botas'], 'Ropa'), c('cPies', 'Color de calzado', '#e8e6e1', 'Ropa'), s('cinto', 'Cinto', false, 'Ropa'), c('cCinto', 'Color del cinto', '#4a2d1b', 'Ropa'),
  o('gorro', 'Sombrero', 'nada', ['nada', 'gorra', 'gorro de lana', 'sombrero', 'casco', 'capucha', 'corona'], 'Ropa'), c('cGorro', 'Color del sombrero', '#a93434', 'Ropa'), s('capa', 'Capa', false, 'Ropa'), c('cCapa', 'Color de capa', '#7a1f2b', 'Ropa'),
  s('guantes', 'Guantes', false, 'Ropa'), c('cGuantes', 'Color de guantes', '#3b2a20', 'Ropa'), s('lentes', 'Lentes', false, 'Ropa'),
  { k: 'prendas', et: 'Prendas a medida', def: [], json: true, g: 'Prendas' },
  o('pose', 'Pose', 'relajado', ['A', 'T', 'relajado', 'guardia', 'apuntar', 'festejo', 'sentado', 'caminando'], 'Pose'), o('animacion', 'Animación', 'quieto', ['ninguna', 'quieto', 'caminar', 'correr', 'saludar', 'golpear', 'bailar'], 'Pose')
]
export const HUESOS_HUMANO = ['cadera', 'columna', 'pecho', 'cuello', 'cabeza', 'brazoI', 'antebrazoI', 'manoI', 'brazoD', 'antebrazoD', 'manoD', 'musloI', 'piernaI', 'pieI', 'musloD', 'piernaD', 'pieD']

/** Rotaciones [x,y,z] por hueso. Frente = +z, izquierda del personaje = +x. */
const POSES = {
  A: {}, T: { brazoI: [0, 0, 1.18], brazoD: [0, 0, -1.18] },
  relajado: { brazoI: [0.06, 0, -0.24], brazoD: [0.06, 0, 0.24], antebrazoI: [-0.22, 0, -0.08], antebrazoD: [-0.22, 0, 0.08] },
  guardia: { cadera: [0, 0.4, 0], brazoI: [-1.0, 0, -0.1], antebrazoI: [-1.5, 0, -0.3], brazoD: [-0.55, 0, 0.1], antebrazoD: [-1.9, 0, 0.3], musloI: [-0.35, 0, 0.05], piernaI: [0.5, 0, 0], musloD: [0.2, 0, -0.1], piernaD: [0.35, 0, 0], cabeza: [0, -0.35, 0] },
  apuntar: { brazoD: [-1.45, 0, 0.35], antebrazoD: [-0.1, 0, 0], brazoI: [-1.3, 0, -0.75], antebrazoI: [-0.45, 0, -0.35] },
  festejo: { brazoI: [0, 0, 2.3], brazoD: [0, 0, -2.3], antebrazoI: [0, 0, 0.3], antebrazoD: [0, 0, -0.3], cabeza: [-0.2, 0, 0] },
  sentado: { musloI: [-1.5, 0, 0.1], musloD: [-1.5, 0, -0.1], piernaI: [1.5, 0, 0], piernaD: [1.5, 0, 0], brazoI: [-0.5, 0, -0.3], brazoD: [-0.5, 0, 0.3], antebrazoI: [-0.9, 0, 0], antebrazoD: [-0.9, 0, 0] },
  caminando: { musloI: [-0.5, 0, 0], piernaI: [0.15, 0, 0], musloD: [0.4, 0, 0], piernaD: [0.5, 0, 0], brazoI: [0.45, 0, -0.28], brazoD: [-0.45, 0, 0.28], antebrazoI: [-0.2, 0, 0], antebrazoD: [-0.5, 0, 0] }
}
export { POSES as POSES_HUMANO }
const RB = POSES.relajado
/** f va de 0 a 1 en un ciclo. Devuelve rotaciones que se suman a la base y cuánto sube la cadera. */
export const ANIM_HUMANO = {
  quieto: { dur: 3.2, base: null, en: (f) => { const q = Math.sin(f * 2 * PI); return { pecho: [0.018 * q, 0, 0], cabeza: [-0.012 * q, 0, 0], brazoI: [0, 0, 0.02 * q], brazoD: [0, 0, -0.02 * q], y: 0.003 * q } } },
  caminar: { dur: 1.05, base: RB, en: (f) => paso(f, 0.5, 0.75, 0.42, 0.012, 0.02) },
  correr: { dur: 0.62, base: { ...RB, antebrazoI: [-1.4, 0, 0], antebrazoD: [-1.4, 0, 0] }, en: (f) => ({ ...paso(f, 0.95, 1.5, 0.85, 0.04, 0.16) }) },
  saludar: { dur: 1.1, base: { ...RB, brazoI: [0, 0, 2.0], antebrazoI: [0, 0, 0.5] }, en: (f) => ({ antebrazoI: [0, 0, 0.4 * Math.sin(f * 2 * PI)], cabeza: [0, 0, 0.05 * Math.sin(f * 2 * PI)] }) },
  golpear: { dur: 0.75, base: RB, en: (f) => { const a = ss(0, 0.35, f) * (1 - ss(0.35, 0.5, f)), b = ss(0.35, 0.5, f) * (1 - ss(0.62, 1, f)); return { brazoD: [-2.5 * a - 1.0 * b, 0, -0.2 * a], antebrazoD: [-0.9 * a, 0, 0], pecho: [0.12 * b, -0.35 * a + 0.4 * b, 0], musloI: [-0.25 * b, 0, 0], piernaI: [0.25 * b, 0, 0] } } },
  bailar: { dur: 1.2, base: { ...RB, brazoI: [-0.7, 0, 0.3], brazoD: [-0.7, 0, -0.3], antebrazoI: [-1.5, 0, 0], antebrazoD: [-1.5, 0, 0] }, en: (f) => { const q = Math.sin(f * 2 * PI), r = Math.sin(f * 4 * PI); return { cadera: [0, 0.3 * q, 0.12 * q], pecho: [0, -0.4 * q, -0.15 * q], brazoI: [0.5 * q, 0, 0], brazoD: [-0.5 * q, 0, 0], musloI: [-0.2 - 0.2 * q, 0, -0.12 * q], piernaI: [0.4 + 0.3 * q, 0, 0], musloD: [-0.2 + 0.2 * q, 0, -0.12 * q], piernaD: [0.4 - 0.3 * q, 0, 0], cabeza: [0.1 * r, 0, 0], y: -0.03 + 0.02 * r } } }
}
function paso(f, m, r, b, y, incl) {
  const a = f * 2 * PI, q = Math.sin(a), p = (h) => r * Math.pow(Math.max(0, Math.sin(h + 0.9)), 1.6) + 0.08
  return { musloI: [-m * q - incl, 0, 0], musloD: [m * q - incl, 0, 0], piernaI: [p(a - PI / 2 + 0.35), 0, 0], piernaD: [p(a + PI / 2 + 0.35), 0, 0], pieI: [0.18 * q, 0, 0], pieD: [-0.18 * q, 0, 0], brazoI: [b * q, 0, 0], brazoD: [-b * q, 0, 0], pecho: [incl, 0.12 * q, 0], cadera: [0, -0.1 * q, 0], cabeza: [-incl * 0.5, -0.04 * q, 0], y: -y + y * Math.cos(a * 2) }
}

export function crearHumano(P, calidad = 1) {
  const real = P.realismo > 0, H = 0.0125 * calidad, rG = P.peso, rM = P.musculo
  const yc = 0.92 * P.piernas, yh = yc + 0.5, sx = 0.172 * P.hombros, A = 0.38, dir = [Math.sin(A), -Math.cos(A)]
  const cod = [sx + dir[0] * 0.27 * P.brazos, yh - 0.012 + dir[1] * 0.27 * P.brazos], mun = [cod[0] + dir[0] * 0.25 * P.brazos, cod[1] + dir[1] * 0.25 * P.brazos]
  const xc = 0.088 * P.cadera, rod = [xc + 0.008, 0.5 * P.piernas], tob = [xc + 0.012, 0.085], yn = yh + 0.105 * P.cuello, hy = yn + 0.085 * P.cabeza, K = P.cabeza
  /* ---- cuerpo ---- */
  const fT = (x, y, z) => {
    const a = Math.abs(x), w = 1 + rG * 0.35
    let d = el(a, y, z, 0, yc + 0.03, -0.005, 0.142 * P.cadera * w, 0.115, 0.1 * w)
    d = un(d, el(a, y, z, 0.066 * P.cadera, yc - 0.02, -0.045, 0.074 * P.cadera, 0.085, 0.074 * w), 0.05)
    d = un(d, el(a, y, z, 0, yc + 0.17, 0.0, 0.118 * P.cintura * w, 0.13, 0.086 * mix(1, P.cintura, 0.5) * w), 0.09)
    d = un(d, el(a, y, z, 0, yc + 0.345, -0.004, 0.146 * P.pecho * mix(1, w, 0.5), 0.165, 0.1 * P.pecho), 0.09)
    d = un(d, cap(a, y, z, 0.045, yh + 0.008, -0.012, 0.047 + 0.014 * rM, sx - 0.022, yh - 0.02, -0.01, 0.043 + 0.018 * rM), 0.06)
    if (rM > 0.02) d = un(d, el(a, y, z, 0.07 * P.pecho, yc + 0.4, 0.068 * P.pecho, 0.075, 0.055, 0.036 * rM + 0.01), 0.04)
    if (P.busto > 0.02) { const r = 0.034 + 0.05 * P.busto; d = un(d, el(a, y, z, 0.07 * P.pecho, yc + 0.375 - 0.012 * P.busto, 0.066, r, r * 1.02, r * 0.95), 0.035) }
    if (rG > 0.02) d = un(d, el(a, y, z, 0, yc + 0.1, 0.05, 0.13 + 0.06 * rG, 0.12 + 0.04 * rG, 0.05 + 0.13 * rG), 0.08)
    return un(d, cap(a, y, z, 0, yh - 0.01, -0.012, 0.05 + 0.014 * rM + 0.012 * rG, 0, hy, 0.004, 0.047 + 0.01 * rM + 0.012 * rG), 0.04)
  }
  const gB = 0.008 * rM + 0.012 * rG
  const fB = (x, y, z) => { // brazo, con x ya positivo
    let d = cap(x, y, z, sx, yh - 0.024, -0.008, 0.0435 + gB * 1.5, cod[0], cod[1], -0.008, 0.034 + gB)
    if (rM > 0.02) d = un(d, el(x, y, z, mix(sx, cod[0], 0.55), mix(yh, cod[1], 0.55), 0.012, 0.034, 0.075, 0.026 + 0.022 * rM), 0.03)
    return un(d, cap(x, y, z, cod[0], cod[1], -0.008, 0.035 + gB, mun[0], mun[1], 0.0, 0.0265 + gB * 0.4), 0.025)
  }
  const gP = 0.012 * rM + 0.026 * rG
  const fP = (x, y, z) => {
    let d = cap(x, y, z, xc, yc - 0.02, -0.005, 0.082 * mix(1, P.cadera, 0.5) + gP, rod[0], rod[1], 0.002, 0.052 + gP * 0.6)
    d = un(d, cap(x, y, z, rod[0], rod[1], 0.0, 0.051 + gP * 0.6, tob[0], tob[1], -0.012, 0.034 + gP * 0.25), 0.03)
    return un(d, el(x, y, z, rod[0] + 0.004, rod[1] - 0.12 * P.piernas, -0.022, 0.045 + gP * 0.6, 0.1 * P.piernas, 0.04 + gP * 0.7), 0.04)
  }
  const fPie = (x, y, z) => { let d = cap(x, y, z, tob[0], tob[1], -0.014, 0.036, tob[0] + 0.004, 0.038, 0.0, 0.034); d = un(d, el(x, y, z, tob[0] + 0.006, 0.03, 0.045, 0.043, 0.035, 0.118), 0.035); return Math.max(d, -y + 0.002) }
  const fCuerpo = (x, y, z) => { const a = Math.abs(x); let d = un(fT(x, y, z), fB(a, y, z), 0.045); d = un(d, un(fP(a, y, z), fPie(a, y, z), 0.02), 0.035); return d }

  /* ---- huesos ---- */
  const def = [{ n: 'cadera', p: [0, yc, 0] }, { n: 'columna', p: [0, yc + 0.12, 0], padre: 'cadera' }, { n: 'pecho', p: [0, yc + 0.27, 0], padre: 'columna' }, { n: 'cuello', p: [0, yh + 0.03, -0.01], padre: 'pecho' }, { n: 'cabeza', p: [0, hy - 0.05 * K, 0], padre: 'cuello' }]
  for (const [L, q] of [['I', 1], ['D', -1]]) def.push({ n: 'brazo' + L, p: [q * sx, yh - 0.012, -0.008], padre: 'pecho' }, { n: 'antebrazo' + L, p: [q * cod[0], cod[1], -0.008], padre: 'brazo' + L }, { n: 'mano' + L, p: [q * mun[0], mun[1], 0], padre: 'antebrazo' + L })
  for (const [L, q] of [['I', 1], ['D', -1]]) def.push({ n: 'muslo' + L, p: [q * xc, yc - 0.02, 0], padre: 'cadera' }, { n: 'pierna' + L, p: [q * rod[0], rod[1], 0], padre: 'muslo' + L }, { n: 'pie' + L, p: [q * tob[0], tob[1], -0.012], padre: 'pierna' + L })
  const E = esqueleto(def), I = E.indice, segs = [
    { h: I.cadera, d: (x, y, z) => el(x, y, z, 0, yc + 0.02, 0, 0.14 * P.cadera, 0.1, 0.1) }, { h: I.columna, d: (x, y, z) => el(x, y, z, 0, yc + 0.18, 0, 0.12 * P.cintura, 0.08, 0.1) },
    { h: I.pecho, d: (x, y, z) => Math.min(el(x, y, z, 0, yc + 0.37, 0, 0.15 * P.pecho, 0.13, 0.11), cap(Math.abs(x), y, z, 0, yh, 0, 0.05, sx - 0.045, yh, 0, 0.045)) }, { h: I.cuello, d: (x, y, z) => cap(x, y, z, 0, yh + 0.05, -0.01, 0.05, 0, hy - 0.06, 0, 0.05) }, { h: I.cabeza, d: (x, y, z) => cap(x, y, z, 0, hy, 0, 0.055, 0, hy + 0.1, 0, 0.09) }]
  for (const [L, q] of [['I', 1], ['D', -1]]) segs.push(
    { h: I['brazo' + L], d: (x, y, z) => cap(x * q, y, z, sx + 0.012, yh - 0.03, -0.008, 0.046, cod[0], cod[1], -0.008, 0.036) }, { h: I['antebrazo' + L], d: (x, y, z) => cap(x * q, y, z, cod[0], cod[1], -0.008, 0.036, mun[0], mun[1], 0, 0.028) }, { h: I['mano' + L], d: (x, y, z) => cap(x * q, y, z, mun[0] + 0.02, mun[1] - 0.04, 0, 0.02, mun[0] + 0.05, mun[1] - 0.1, 0, 0.03) },
    { h: I['muslo' + L], d: (x, y, z) => cap(x * q, y, z, xc, yc - 0.09, 0, 0.075, rod[0], rod[1], 0, 0.052) }, { h: I['pierna' + L], d: (x, y, z) => cap(x * q, y, z, rod[0], rod[1], 0, 0.05, tob[0], tob[1], -0.01, 0.034) }, { h: I['pie' + L], d: (x, y, z) => cap(x * q, y, z, tob[0], 0.035, -0.01, 0.034, tob[0], 0.03, 0.12, 0.035) })
  const pesos = pesosDe(segs, def.length, 0.02), W = Math.max(mun[0] + 0.1, 0.32 + 0.1 * rG), Z = 0.2 + 0.14 * rG
  const cuerpo = (f, nombre, mat, y0, y1, opt = {}) => piel(geoCampo(f, (opt.h || 1) * H, [-(opt.W || W), y0, -(opt.Z || Z)], [opt.W || W, y1, opt.Z || Z], { pesos, color: opt.color }), mat, E, nombre)
  const mPiel = suelto(P.piel, 0.62), deCerca = (tipo, fuerza, o) => new T.MeshStandardMaterial({ normalMap: relieve(tipo), normalScale: new T.Vector2(fuerza, fuerza), ...o })
  const mPielR = real && deCerca('piel', 0.26, { color: '#fff', vertexColors: true, roughness: 0.52 })
  // manos: se modelan aparte, más finas, y quedan pegadas a su hueso
  const fM = (x, y, z) => {
    let d = el(x, y, z, 0, -0.045, 0.002, 0.0175, 0.048, 0.036); d = un(d, cap(x, y, z, 0, 0.012, 0, 0.026, 0, -0.02, 0, 0.021), 0.025)
    for (let i = 0; i < 4; i++) { const q = (i - 1.5) * 0.0192, l = [0.058, 0.066, 0.062, 0.048][i]; d = un(d, cap(x, y, z, 0, -0.078, q, 0.0093, -0.007, -0.082 - l * 0.55, q * 1.05, 0.0088), 0.007); d = un(d, cap(x, y, z, -0.007, -0.082 - l * 0.55, q * 1.05, 0.0088, -0.019, -0.082 - l, q * 1.05, 0.0078), 0.004) }
    return un(d, cap(x, y, z, 0.0, -0.025, 0.026, 0.013, -0.01, -0.082, 0.056, 0.0092), 0.014)
  }
  const mR = real && manoReal(P), gMano = real ? uvCaja(geoCampo(mR.f, 0.0027 * calidad, [-0.075, -0.19, -0.06], [0.04, 0.045, 0.085], { color: P.guantes ? () => rgb(P.cGuantes) : mR.color }), P.guantes ? 0.03 : 0.04) : geoCampo(fM, 0.0045 * calidad, [-0.05, -0.18, -0.06], [0.04, 0.05, 0.085]), mMano = real ? (P.guantes ? deCerca('cuero', 0.6, { color: '#fff', vertexColors: true, roughness: 0.6 }) : mPielR) : P.guantes ? suelto(P.cGuantes, 0.85) : mPiel
  for (const [L, q] of [['I', 1], ['D', -1]]) {
    const g = new T.Group(); g.name = 'malla mano ' + L; g.rotation.z = q * A; g.scale.set(P.manos * q, P.manos, P.manos)
    const m = new T.Mesh(gMano, mMano); m.castShadow = m.receiveShadow = true; g.add(m); E.B['mano' + L].add(g)
  }

  /* ---- cabeza (coordenadas propias: 0,0,0 entre los oídos) ---- */
  const cab = new T.Group(); cab.name = 'cabeza malla'; cab.scale.setScalar(K); cab.position.y = 0.05 * K; E.B.cabeza.add(cab)
  const cA = P.caraAncho, eS = 0.0165 * P.ojos, eX = 0.0325 * P.separacion * Math.max(1, mix(1, P.ojos, 0.35)), eY = 0.012, eZ = 0.0695 - 0.55 * (eS - 0.0165)
  const craneo = (x, y, z) => { const a = Math.abs(x); let d = el(a, y, z, 0, 0.047, -0.014, 0.075, 0.084, 0.093); d = un(d, el(a, y, z, 0, -0.012, 0.022, 0.061 * cA, 0.082, 0.066), 0.03); return un(d, cap(a, y, z, 0.041 * P.mandibula * cA, -0.046, 0.018, 0.0165, 0.012 * P.mandibula, -0.083 - 0.007 * (P.menton - 1), 0.062, 0.0165), 0.025) }
  const oreja = (a, y, z) => { const q = P.orejas, X = a - 0.073 * mix(1, cA, 0.4); let d = el(X, y, z + 0.35 * X, 0.006, 0.004, -0.008, 0.008, 0.031 * q, 0.019 * q); d = cut(d, el(X, y, z + 0.35 * X, 0.0145, 0.004, -0.004, 0.009, 0.019 * q, 0.011 * q), 0.004); if (P.puntiagudas > 0.02) d = un(d, cap(X, y, z, 0.004, 0.015, -0.012, 0.011, 0.012 + 0.034 * P.puntiagudas, 0.03 + 0.055 * P.puntiagudas, -0.03 - 0.02 * P.puntiagudas, 0.002), 0.012); return d }
  const yb = (a) => -0.0505 + P.sonrisa * 14 * Math.min(a, 0.03) ** 2, bw = 0.0235 * P.boca
  const fC = (x, y, z) => {
    const a = Math.abs(x); let d = craneo(x, y, z)
    d = un(d, el(a, y, z, 0.038 * cA, -0.018, 0.058, 0.02, 0.016, 0.016), 0.02)
    d = un(d, el(a, y, z, 0, -0.082 - 0.006 * (P.menton - 1), 0.074, 0.016 * P.menton, 0.0125 * P.menton, 0.013 * P.menton), 0.018)
    d = un(d, cap(a, y, z, 0.01, 0.031, 0.082, 0.006, 0.042, 0.032 - 0.002, 0.066, 0.006), 0.016)
    d = cut(d, el(a, y, z, eX, eY, eZ + 0.025 + 0.3 * (eS - 0.0165), 0.02 * mix(1, P.ojos, 0.8), 0.0135 * mix(1, P.ojos, 0.8), 0.017), 0.012)
    const nz = 0.016 * P.nariz; d = un(d, cap(a, y, z, 0, 0.022, 0.082, 0.0062, 0, -0.018, 0.084 + nz, 0.0085 * mix(1, P.narizAncho, 0.6)), 0.011)
    d = un(d, el(a, y, z, 0.0105 * P.narizAncho, -0.0205, 0.082 + nz * 0.55, 0.0068 * P.narizAncho, 0.0066, 0.0095), 0.008)
    d = cut(d, el(a, y, z, 0.006 * P.narizAncho, -0.0275, 0.0865 + nz * 0.7, 0.0032, 0.0038, 0.005), 0.003)
    d = un(d, el(a, y, z, 0, -0.05, 0.066, 0.028, 0.025, 0.026), 0.016)
    const m = yb(a), rl = 0.0036 + 0.0036 * P.labios
    d = un(d, Math.min(cap(a, y, z, 0, -0.0455 - 0.0, 0.0893, rl, bw, yb(bw) + 0.001, 0.0755, 0.0015), cap(a, y, z, 0, -0.0555, 0.0875, rl * 1.15, bw, yb(bw) - 0.001, 0.0755, 0.0015)), 0.006)
    d += 0.0028 * Math.exp(-(((y - m) / 0.0019) ** 2)) * ss(bw + 0.004, bw - 0.002, a) * ss(0.05, 0.07, z)
    d = un(d, hyp(a - eX, y - eY, z - eZ) - eS * 1.24, 0.006)
    const ex = (a - eX) / (eS * 1.0), q = 1 - ex * ex, up = eS * (0.56 - 0.16 * Math.max(0, P.ceno)) * q, lo = -eS * 0.43 * q
    d = cut(d, Math.max((y - eY - up - ex * 0.001) * 0.9, (lo - (y - eY)) * 0.9, eS * 0.75 - hyp(a - eX, y - eY, z - eZ), eZ + eS * 0.25 - z), 0.0012)
    return a > 0.05 ? un(d, oreja(a, y, z), 0.006) : d
  }
  const cP = rgb(P.piel), cL = rgb(P.labio), cR = [cP[0] * 1.02, cP[1] * 0.78, cP[2] * 0.74]
  const colorCara = (x, y, z) => {
    const a = Math.abs(x), m = yb(a), g = (X, Y, Z, r) => Math.exp(-((a - X) ** 2 + (y - Y) ** 2 + (z - Z) ** 2) / (r * r))
    let k = mezcla(cP, cR, Math.min(1, 0.55 * g(0.04, -0.022, 0.075, 0.022) + 0.6 * g(0, -0.02, 0.105, 0.016) + 0.5 * ss(0.068, 0.08, a) * ss(0.05, 0.03, Math.abs(y))))
    const rl = 0.0055 + 0.0055 * P.labios, L = ss(rl * 1.25, rl * 0.85, Math.abs(y - (m - 0.0005)) / Math.max(0.15, 1 - (a / (bw + 0.001)) ** 2)) * ss(bw + 0.001, bw - 0.002, a) * ss(0.06, 0.07, z)
    k = mezcla(k, cL, L * 0.85); return mezcla(k, [0.09, 0.03, 0.03], 0.75 * Math.exp(-(((y - m) / 0.0016) ** 2)) * ss(bw + 0.002, bw - 0.002, a) * ss(0.06, 0.07, z))
  }
  const cR2 = real && caraReal(P, craneo), fCara = real ? cR2.f : fC
  const fija = (geo, mat, nombre, padre = cab) => { const m = new T.Mesh(geo, mat); m.name = nombre; m.castShadow = m.receiveShadow = true; padre.add(m); return m }
  if (real) {
    const mx = estirar(0, 0.045, 14), my = estirar(-0.015, 0.07, 14), mz = estirar(0.11, 0.075, 9)
    fija(uvCaja(geoCampo(fCara, 0.0023 * calidad, [-0.1, -0.115, -0.06], [0.1, 0.115, 0.135], { color: cR2.color, mapa: [mx, my, mz], freno: 2.4 }), 0.04), mPielR, 'cara')
    const go = ojoReal(cR2.eS, P.iris), mo = new T.MeshPhysicalMaterial({ vertexColors: true, roughness: 0.18, clearcoat: 1, clearcoatRoughness: 0.02 }); for (const q of [1, -1]) { const e = fija(go, mo, q > 0 ? 'ojoI' : 'ojoD'); e.position.set(q * cR2.eX, cR2.eY, cR2.eZ); e.rotation.y = q * 0.03; e.castShadow = false }
  } else fija(geoCampo(fC, 0.0031 * calidad, [-0.125, -0.115, -0.115], [0.125, 0.14, 0.14], { color: colorCara }), suelto('#fff', 0.58, 0, { vertexColors: true }), 'cara')
  if (!real) // ojos con el iris pintado por vértice (así viajan en el GLB sin texturas)
  { const g = new T.SphereGeometry(eS, 40, 48); g.rotateX(PI / 2); const p = g.attributes.position, k = [], ir = rgb(P.iris), osc = mezcla(ir, [0, 0, 0], 0.65)
    for (let i = 0; i < p.count; i++) { const r = hyp(p.getX(i), p.getY(i)) / eS, f = p.getZ(i) > 0; let q = [0.86, 0.84, 0.82]; if (f && r < 0.52) q = r < 0.22 ? [0.004, 0.004, 0.005] : r > 0.45 ? osc : mezcla(ir, osc, ss(0.05, -0.45, p.getY(i) / eS) * 0 + ss(0.0, 0.4, p.getY(i) / eS)); const sh = mix(1, 0.6, ss(0.05, 0.5, p.getY(i) / eS)); k.push(q[0] * sh, q[1] * sh, q[2] * sh) }
    g.setAttribute('color', new T.Float32BufferAttribute(k, 3)); const mo = new T.MeshPhysicalMaterial({ vertexColors: true, roughness: 0.12, clearcoat: 1, clearcoatRoughness: 0.03 })
    for (const q of [1, -1]) { const e = fija(g, mo, q > 0 ? 'ojoI' : 'ojoD'); e.position.set(q * eX, eY, eZ); e.castShadow = false } }
  const mPelo = real ? deCerca('pelo', 0.9, { color: P.pelo, roughness: 0.85 }) : suelto(P.pelo, 0.72)
  const frente = (x, y) => { let z = 0.15; for (let i = 0; i < 40; i++) z -= fC(x, y, z) * 0.8; return z }
  if (real) {
    const az = dado(7), L = [], fr = (x, y) => { let z = 0.15; for (let i = 0; i < 60; i++) z -= fCara(x, y, z) * 0.75; return z }, den = 1 / Math.max(1, calidad)
    if (P.cejas > 0.05) for (const q of [1, -1]) for (let i = 0; i < 330 * den; i++) { const t = az() ** 0.9, an = 0.0036 * P.cejas * Math.pow(Math.sin(PI * mix(0.13, 0.97, t)), 0.7), v = (az() * 2 - 1), a = mix(0.0105, 0.053, t) * mix(1, P.separacion, 0.6), y = 0.0315 + 0.0062 * Math.sin(t * 2.35) - 0.0042 * t * t - P.ceno * 0.007 * (0.5 - t) + v * an, z = fr(q * a, y); L.push({ p: [q * a, y, z - 0.0003], d: [q * mix(0.35, 1, ss(0, 0.35, t)), mix(1.1, 0.12, ss(0, 0.45, t)) - v * 0.35, 0.22 - 0.5 * t], caida: [q * 0.3, -0.35, -0.35 - 0.3 * t], l: mix(0.0062, 0.0085, az()) * mix(1, 0.75, t), r: 0.00023 * mix(0.8, 1.25, az()) * Math.max(1, calidad) }) }
    for (const q of [1, -1]) for (const arr of [1, 0]) for (let i = 0; i < (arr ? 85 : 45) * den; i++) { const ex = mix(-0.86, 0.95, az()), a = cR2.eX + ex * cR2.eS * 1.16, w = Math.pow(1 - ex * ex, arr ? 0.72 : 0.85), y = cR2.eY + ex * 0.00096 + (arr ? cR2.eS * (0.35 - 0.12 * Math.max(0, P.ceno)) : -cR2.eS * 0.41) * w, z = cR2.eZ + Math.sqrt(Math.max(0, (cR2.eS * 1.15) ** 2 - (a - cR2.eX) ** 2 - (y - cR2.eY) ** 2)); L.push({ p: [q * a, y, z], d: [q * ex * 0.6, arr ? 0.05 : -0.35, 1], caida: [q * ex * 0.4, arr ? 1.3 : -0.6, -0.4], l: (arr ? 0.0062 : 0.0034) * mix(0.75, 1.1, az()), r: 0.00017 * Math.max(1, calidad) }) }
    if (L.length) fija(hebras(L), new T.MeshStandardMaterial({ color: new T.Color(P.pelo).multiplyScalar(0.8), roughness: 0.6 }), 'cejas y pestañas').castShadow = false
  } else if (P.cejas > 0.05) for (const q of [1, -1]) { const pts = []; for (let i = 0; i <= 6; i++) { const t = i / 6, a = mix(0.011, 0.052, t) * mix(1, P.separacion, 0.6), y = 0.0365 + 0.006 * (P.ojos - 1) + 0.0055 * Math.sin(t * 2.3) - 0.006 * t - P.ceno * 0.0085 * (0.5 - t) * 1.6; pts.push(V(q * a, y, frente(a, y) + 0.0002)) } const g = new T.TubeGeometry(new T.CatmullRomCurve3(pts), 22, 0.0026 * P.cejas, 8); const p = g.attributes.position; for (let i = 0; i < p.count; i++) { const t = Math.floor(i / 9) / 22, k = mix(1, 0.35, t * t), c0 = new T.CatmullRomCurve3(pts).getPoint(t); p.setXYZ(i, mix(c0.x, p.getX(i), k), mix(c0.y, p.getY(i), k * 1.35), mix(c0.z, p.getZ(i), k)) } g.computeVertexNormals(); fija(g, mPelo, 'ceja' + (q > 0 ? 'I' : 'D')) }

  /* ---- pelo ---- */
  const linea = real ? lineaPelo : (a, z) => { const fr = 0.091 - 1.6 * a * a; let l = mix(-0.012, fr, ss(0.022, 0.05, z)); l = mix(0.036, l, ss(0.004, 0.016, z)); return mix(-0.05, l, ss(-0.036, -0.02, z)) }
  const vol = P.volumen, lar = P.largoPelo, peine = (x, y, z, f = 1) => P.mechones * 0.0022 * f * (Math.sin(Math.atan2(x, z + 0.02) * 34 + y * 30) * 0.6 + Math.sin(x * 210 + z * 60) * 0.5)
  const gorroY = { gorra: 0.05, 'gorro de lana': 0.036, sombrero: 0.055, casco: -0.2, capucha: -0.2 }[P.gorro]
  const casq = (x, y, z, e) => Math.max(craneo(x, y, z) - e, (linea(Math.abs(x), z) - y) * 0.75), pei = P.peinado
  if (pei !== 'pelado') {
    const f = (x, y, z) => {
      const a = Math.abs(x); let d
      if (pei === 'rapado') d = casq(x, y, z, real ? -0.0014 + 0.0058 * ss(0.0, 0.035, y - lineaPelo(a, z)) : 0.0035)
      else if (pei === 'cresta') { d = casq(x, y, z, 0.0025); d = un(d, Math.max(craneo(x, y, z) - 0.05 * vol * (0.75 + 0.25 * Math.sin(z * 120)), a - 0.013, 0.045 - y + Math.max(0, -z) * 0.75) * 0.8, 0.008) }
      else if (pei === 'rulos') { const b = 0.028 * vol + 0.05 * (lar - 0.6) * 0.6; d = casq(x, y, z, b) - 0.0055 * (Math.sin(x * 190) * Math.sin(y * 190 + 1) * Math.sin(z * 190 + 2)) * (0.5 + P.mechones * 0.7) }
      else {
        d = casq(x, y, z, 0.0125 * vol + 0.007 * ss(0.05, 0.12, y) * vol)
        if (pei === 'jopo') d = un(d, cap(x, y, z, 0.022, 0.108, 0.062, 0.021 * vol, -0.03, 0.122 + 0.012 * lar, 0.052, 0.024 * vol), 0.03)
        if (pei === 'melena' || pei === 'largo') { const b = (pei === 'largo' ? -0.2 : -0.085) * lar; d = un(d, cap(a, y, z, 0.066, 0.05, -0.02, 0.022 * vol, 0.072 + 0.01 * vol, b, -0.022, 0.017 * vol), 0.03); d = un(d, el(x, y, z, 0, mix(0.03, b, 0.5), -0.075, 0.078, Math.abs(0.04 - b) * 0.62, 0.032 * vol), 0.035); d = un(d, cap(a, y, z, 0.022, 0.105, 0.07, 0.013 * vol, 0.064, 0.035, 0.05, 0.012), 0.02) }
        if (pei === 'cola') { d = un(d, hyp(x, y - 0.07, z + 0.11) - 0.019, 0.02); d = un(d, cap(x, y, z, 0, 0.075, -0.12, 0.018 * vol, 0, 0.0, -0.15, 0.027 * vol), 0.02); d = un(d, cap(x, y, z, 0, 0.0, -0.15, 0.027 * vol, 0, -0.15 * lar, -0.125, 0.006), 0.02) }
        if (pei === 'rodete') d = un(d, hyp(x, y - 0.142, z + 0.045) - 0.034 * vol, 0.01)
        if (pei === 'trenzas') { const c0 = Math.round(7 * lar); for (let i = 0; i < c0; i++) { const t = i / c0; d = un(d, el(a, y, z, 0.078 + 0.008 * t, 0.0 - i * 0.026, -0.018 + 0.03 * t, 0.0145 * vol * (1 - 0.35 * t), 0.017, 0.0145 * vol * (1 - 0.35 * t)), 0.005) } }
      }
      d += peine(x, y, z, pei === 'rapado' ? 0.15 : 1)
      return gorroY !== undefined ? Math.max(d, Math.min(craneo(x, y, z) - 0.006, y - gorroY)) : d
    }
    const b = { largo: -0.24 * lar, melena: -0.13 * lar, cola: -0.19 * lar, trenzas: -0.22 * lar }[pei] || -0.075
    if (P.gorro !== 'casco' || ['largo', 'cola', 'trenzas', 'melena'].includes(pei)) {
      const g = geoCampo(f, 0.0042 * calidad, [-0.17 * Math.max(1, vol * 0.8), Math.min(b, -0.075), -0.2], [0.17 * Math.max(1, vol * 0.8), 0.21 + 0.04 * vol, 0.15]); fija(real ? uvCaja(g, 0.05) : g, mPelo, 'pelo')
      if (real) { // hebras sueltas sobre el volumen, peinadas hacia abajo y atrás
        const az = dado(11), p = g.attributes.position, n = g.attributes.normal, L = [], corto = pei === 'rapado', cu = (corto ? 3600 : 4600) / Math.max(1, calidad) ** 2, vis = gorroY === undefined ? 9 : gorroY + 0.01
        for (let i = 0; i < cu; i++) { const v = Math.floor(az() * p.count), x = p.getX(v), y = p.getY(v), z = p.getZ(v), N = [n.getX(v), n.getY(v), n.getZ(v)]; if (y > vis || craneo(x, y, z) < 0.0006) continue; const l = corto ? 0.0055 : 0.017; L.push({ p: [x - N[0] * 0.0015, y - N[1] * 0.0015, z - N[2] * 0.0015], d: [N[0] * 0.55 + (az() - 0.5) * 0.35, N[1] * 0.4 - 0.75, N[2] * 0.55 - (y > 0.09 ? -0.5 : 0.35) + (az() - 0.5) * 0.3], caida: [-N[0] * 0.5, -0.3, -N[2] * 0.5], l: l * mix(0.7, 1.2, az()), r: (corto ? 0.00028 : 0.0004) * Math.max(1, calidad) }) }
        fija(hebras(L, 2), new T.MeshStandardMaterial({ color: P.pelo, roughness: 0.75 }), 'hebras').castShadow = false
      }
    }
  }
  if (P.barba !== 'ninguna') {
    const f = (x, y, z) => {
      const a = Math.abs(x), m = yb(a); let d
      const big = cap(a, y, z, 0.002, -0.0375, 0.0925, 0.0048, bw + 0.006, yb(bw) - 0.004, 0.077, 0.0025)
      if (P.barba === 'bigote') d = big
      else if (P.barba === 'candado') d = un(big, Math.max(craneo(x, y, z) - 0.0075, a - 0.024, y + 0.06), 0.006)
      else { const e = P.barba === 'larga' ? 0.013 : 0.0055; d = Math.max(fC(x, y, z) - e, (a - 0.066 * cA) * 0.9, (y + 0.012 + 0.024 * ss(0.03, 0.065, z)) * 0.8, 0.006 - z, 0.0075 + 0.003 * P.labios - hyp(a * 0.36, y - m)); if (P.barba === 'larga') d = un(d, el(x, y, z, 0, -0.125, 0.064, 0.036, 0.06 * lar, 0.026), 0.03); d = un(d, big, 0.004) }
      return d + peine(x, y, z, 0.35)
    }
    fija(geoCampo(f, 0.0035 * calidad, [-0.1, -0.21, -0.02], [0.1, 0.0, 0.12]), mPelo, 'barba')
  }

  // prendas a medida: ropa y equipo hechos con formas, apoyados sobre el cuerpo
  const hayPrendas = P.prendas?.length > 0, fz = hayPrendas && crearPrendas(P.prendas, {
    zonas: { torso: [fT, [-sx - 0.1, yc - 0.15, -0.25], [sx + 0.1, hy, 0.25]], brazos: [(x, y, z) => fB(Math.abs(x), y, z), [-mun[0] - 0.05, mun[1] - 0.05, -0.1], [mun[0] + 0.05, yh + 0.06, 0.1]], piernas: [(x, y, z) => fP(Math.abs(x), y, z), [-xc - 0.12, 0, -0.15], [xc + 0.12, yc + 0.08, 0.15]], pies: [(x, y, z) => fPie(Math.abs(x), y, z), [-tob[0] - 0.07, -0.01, -0.09], [tob[0] + 0.07, 0.14, 0.18]],
      craneo: [(x, y, z) => craneo(x / K, (y - hy) / K, z / K) * K, [-0.1 * K, hy - 0.1 * K, -0.12 * K], [0.1 * K, hy + 0.14 * K, 0.1 * K]], cara: [(x, y, z) => fCara(x / K, (y - hy) / K, z / K) * K, [-0.1 * K, hy - 0.11 * K, -0.12 * K], [0.1 * K, hy + 0.14 * K, 0.12 * K]] },
    marco: (o, lado) => { const M = new T.Matrix4(), q = lado < 0 ? -1 : 1; if (o === 'cabeza') M.makeTranslation(0, hy, 0).scale(V(K, K, K)); else if (o) { const m = /[ID]$/.exec(o), n = m ? o : E.pos[o] ? o : o + 'I', p = E.pos[n], br = /^(brazo|antebrazo|mano)/.test(o), dd = m && m[0] === 'D' ? -1 : 1; if (!p) throw new Error(`No existe el hueso "${o}"`); if (br) M.makeRotationZ(dd * A); M.setPosition(...p) } return lado < 0 ? new T.Matrix4().makeScale(q, 1, 1).multiply(M) : M },
    hueso: (o, lado) => I[o] === undefined ? I[o + (lado < 0 ? 'D' : 'I')] : lado < 0 && /I$/.test(o) ? I[o.slice(0, -1) + 'D'] : I[o], pesos, arrugas: crearArrugas({ sx, yh, yc, cod, mun, xc, rod, tob, dir })
  }, calidad)
  const mCuerpo = cuerpo(fCuerpo, 'cuerpo', real ? mPielR : mPiel, -0.03, hy + 0.02, real ? { h: 0.6, color: () => { const q = rgb(P.piel); return [q[0] * 0.93, q[1] * 0.86, q[2] * 0.84] } } : {})
  if (fz) {
    if (fz.tapa) { const g = mCuerpo.geometry, p = g.attributes.position, t = Uint8Array.from({ length: p.count }, (_, i) => (fz.tapa(p.getX(i), p.getY(i), p.getZ(i)) < -0.002 ? 1 : 0)), J = []; for (let i = 0; i < g.index.count; i += 3) { const a = g.index.getX(i), b = g.index.getX(i + 1), d = g.index.getX(i + 2); if (!(t[a] && t[b] && t[d])) J.push(a, b, d) } g.setIndex(J) }
    for (const q of fz.mallas) piel(q.g, q.m, E, q.n)
  }
  if (real) mCuerpo.geometry = uvCaja(mCuerpo.geometry, 0.04)

  /* ---- ropa: el mismo cuerpo, un poco más grande y recortado ---- */
  const hol = P.holgura, pr = (x, y, a, d) => (x - a[0]) * d[0] + (y - a[1]) * d[1]
  const arruga = (x, y, z) => 0.0015 * Math.sin(y * 34 + x * 41 + Math.sin(z * 22) * 1.6) * Math.sin(z * 27 + y * 13 + x * 19)
  const c1 = rgb(P.cArriba), c2 = rgb(P.cArriba2), ar = P.arriba
  if (ar !== 'nada') {
    const larga = ['buzo', 'campera', 'tunica'].includes(ar), arm = ar === 'armadura', e = { musculosa: 0.008, remera: 0.011, buzo: 0.019, campera: 0.021, armadura: 0.021, vestido: 0.01, tunica: 0.016 }[ar] * mix(1, hol, 0.7), sin = ar === 'musculosa' || ar === 'vestido'
    const hasta = larga ? [mun[0] - dir[0] * 0.015, mun[1] - dir[1] * 0.015] : arm ? [mix(sx, cod[0], 0.42), mix(yh, cod[1], 0.42)] : [mix(sx, cod[0], 0.62), mix(yh, cod[1], 0.62)]
    const dob = { vestido: yc - 0.36 * P.piernas, tunica: yc - 0.4 * P.piernas }[ar] ?? (P.abajo.startsWith('pollera') ? yc + 0.045 : yc - (arm ? -0.02 : 0.035)), falda = ar === 'vestido' || ar === 'tunica', yk = yh + (['buzo', 'campera', 'tunica'].includes(ar) ? 0.062 : 0.05)
    const f = (x, y, z) => {
      const a = Math.abs(x), baja = ss(yc + 0.14, yc + 0.02, y); let d = (baja > 0 && !falda ? un(fT(x, y, z), fP(a, y, z), 0.09) : fT(x, y, z)) - e - (P.abajo === 'ancho' ? 0.032 * mix(1, hol, 0.7) : 0.009) * baja
      if (falda) d = un(d, cono(x, y, z, yc + 0.12, dob, 0.13 * P.cadera * (1 + rG * 0.3), 0.235 * P.cadera * mix(1, hol, 0.4), 0.8), 0.05)
      d = Math.max(d, dob - y); d = Math.max(d, (y - yk + (sin ? 0.75 : 0.3) * Math.max(0, z)) * 0.8)
      if (sin) d = Math.max(d, (a - sx * 0.72) * 0.9 - Math.max(0, yh - 0.1 - y) * 2)
      else { d = un(d, Math.max(fB(a, y, z) - e * (arm ? 1.7 : 1.05), pr(a, y, hasta, dir)), 0.035) }
      if (arm) { d = un(d, Math.max(el(a, y, z, sx + 0.012, yh + 0.004, -0.008, 0.078, 0.066, 0.08), -(hyp(a - sx, y - yh + 0.012, z) - 0.052)), 0.004); d = un(d, Math.abs(y - yc - 0.03) < 0.09 ? fT(x, y, z) - e - 0.006 * (1 - ((((y - yc + 0.06) / 0.045) % 1) + 1) % 1) : 1, 0.003) }
      return arm ? d : d + arruga(x, y, z) * mix(0.6, 1.4, lim(hol / 2))
    }
    const color = (x, y, z) => {
      const a = Math.abs(x), t = pr(a, y, hasta, dir), manga = a > sx + 0.01 && !sin
      if (P.dibujo === 'rayas') return ((y / 0.055) % 1 + 1) % 1 > 0.6 ? c2 : c1
      if (P.dibujo === 'cuadros') return (Math.floor(y / 0.045) + Math.floor((x + 5) / 0.045)) % 2 ? c2 : c1
      if (P.dibujo === 'mitades') return x > 0 ? c1 : c2
      if (P.dibujo === 'puños') return (manga ? t > -0.03 : y < dob + 0.035) || (!manga && y > yk - 0.03 && a < 0.09) ? c2 : c1
      if (ar === 'campera' && z > 0 && a < 0.006) return c2
      return c1
    }
    cuerpo(f, ar, suelto('#fff', arm ? 0.32 : 0.88, arm ? 0.9 : 0, { vertexColors: true }), dob - 0.03, yk + 0.05, { color, h: 0.7, Z: Math.max(Z, falda ? 0.32 : 0) + 0.02, W: Math.max(W, falda ? 0.3 : 0) + 0.02 })
  }
  const ab = P.abajo
  if (ab !== 'nada') {
    const e = (ab === 'ancho' ? 0.03 : 0.0095) * mix(1, hol, 0.7), pol = ab.startsWith('pollera'), hasta = { short: yc - 0.17 * P.piernas, bermuda: rod[1] + 0.02, pantalon: 0.095, ancho: 0.05, pollera: yc - 0.25 * P.piernas, 'pollera larga': 0.14 }[ab]
    const f = (x, y, z) => {
      const a = Math.abs(x); let d = fT(x, y, z) - e
      if (pol) d = un(d, cono(x, y, z, yc + 0.08, hasta, 0.14 * P.cadera * (1 + rG * 0.3), (ab === 'pollera' ? 0.225 : 0.29) * P.cadera * mix(1, hol, 0.4), 0.85) + 0.004 * Math.sin(Math.atan2(x, z) * 16) * ss(yc, hasta, y), 0.04)
      else d = un(d, fP(a, y, z) - e, 0.03)
      return Math.max(d, y - yc - 0.075, hasta - y) + arruga(x, y, z)
    }
    cuerpo(f, ab, suelto(P.cAbajo, 0.9), hasta - 0.03, yc + 0.11, { h: 0.9, W: pol ? 0.36 : 0.32 + 0.1 * rG, Z: pol ? 0.34 : Z + 0.02 })
  }
  if (P.cinto) cuerpo((x, y, z) => Math.max(fT(x, y, z) - 0.024 * mix(1, hol, 0.5), Math.abs(y - yc - 0.06) - 0.02), 'cinto', suelto(P.cCinto, 0.5), yc, yc + 0.12, { h: 0.7 })
  if (P.pies !== 'descalzo') {
    const bota = P.pies === 'botas', alto = bota ? 0.33 * P.piernas : P.pies === 'zapatillas' ? 0.1 : 0.075, sue = [0.93, 0.92, 0.9], cz = rgb(P.cPies), osc = rgb('#1b1714')
    const f = (x, y, z) => { const a = Math.abs(x); let d = un(fPie(a, y, z) - 0.0095, bota ? fP(a, y, z) - 0.016 : 1, 0.02); d = Math.max(d, y - alto); return un(d, Math.max(el(a, y, z, tob[0] + 0.006, 0.012, 0.042, 0.058, 0.03, 0.134), Math.abs(y - 0.006) - 0.012), 0.004) }
    cuerpo(f, P.pies, suelto('#fff', P.pies === 'zapatos' ? 0.35 : 0.75, 0, { vertexColors: true }), -0.03, alto + 0.03, { h: 0.62, W: 0.24 + xc * 0.5, color: (x, y) => (y < 0.0175 ? (P.pies === 'zapatillas' ? sue : osc) : cz) })
  }
  if (P.capa) {
    const f = (x, y, z) => { const t = lim((yh + 0.02 - y) / (yh - 0.12)), zc = -0.075 - 0.15 * Math.pow(t, 0.7) * P.pecho + 0.012 * Math.sin(x * 38) * t + 0.9 * x * x * (1 - t) * 1.2; return Math.max(Math.abs(z - zc) * 0.8 - 0.0085, (Math.abs(x) - mix(sx * 1.0, sx * 1.55, t)) * 0.9, 0.13 - y, y - yh - 0.03) }
    cuerpo(f, 'capa', suelto(P.cCapa, 0.85), 0.1, yh + 0.06, { W: 0.36 * Math.max(1, P.hombros), Z: 0.33 })
  }
  if (P.gorro !== 'nada') {
    const mg = suelto(P.cGorro, P.gorro === 'casco' || P.gorro === 'corona' ? 0.3 : 0.85, P.gorro === 'casco' || P.gorro === 'corona' ? 0.85 : 0), e = 0.009 + (pei === 'pelado' ? 0 : 0.004)
    const f = {
      gorra: (x, y, z) => un(Math.max(craneo(x, y, z) - e, 0.043 - y), Math.max(el(x, y + 0.12 * x * x * 12 * 0.6, z, 0, 0.049, 0.095, 0.072, 0.0065, 0.068), 0.06 - z), 0.008),
      'gorro de lana': (x, y, z) => un(un(Math.max(craneo(x, y, z) - e - 0.006 - 0.0016 * Math.sin(Math.atan2(x, z) * 40), 0.03 - y), Math.max(craneo(x, y, z) - e - 0.014, Math.abs(y - 0.042) - 0.014), 0.004), hyp(x, y - 0.158, z + 0.01) - 0.022, 0.006),
      sombrero: (x, y, z) => un(Math.max(craneo(x, y * 0.86, z) - e - 0.002, 0.05 - y, y - 0.165 + 0.35 * Math.max(0, 0.03 - Math.abs(x)) ), el(x, y - 1.6 * x * x, z, 0, 0.055, 0, 0.17, 0.008, 0.165), 0.012),
      casco: (x, y, z) => { let d = Math.max(craneo(x, y, z) - 0.021, -(craneo(x, y, z) - 0.012), -0.075 - y); d = Math.max(d, -Math.max(Math.abs(x) - 0.048, Math.abs(y + 0.03) - 0.062, 0.02 - z)); return un(d, Math.max(craneo(x, y, z) - 0.03, Math.abs(x) - 0.006, 0.04 - y), 0.004) },
      capucha: (x, y, z) => { let d = un(craneo(x, y, z) - 0.03, el(x, y, z, 0, -0.1, -0.03, 0.105, 0.05, 0.09), 0.04); d = cut(d, el(x, y, z, 0, 0.0, 0.12, 0.066, 0.092, 0.085), 0.012); return Math.max(d, -(craneo(x, y, z) - 0.018), -0.14 - y) },
      corona: (x, y, z) => { const r = hyp(x * 1.12, z + 0.012), pico = 0.092 + 0.022 * Math.abs(Math.sin(Math.atan2(x, z) * 4)); return Math.max(Math.abs(r - 0.094) - 0.0045, 0.062 - y, (y - pico) * 0.7) }
    }[P.gorro]
    fija(geoCampo(f, 0.0042 * calidad, [-0.2, -0.17, -0.2], [0.2, 0.22, 0.19]), mg, P.gorro)
  }
  if (P.lentes) { const m = suelto('#15161a', 0.3, 0.3), v = new T.MeshPhysicalMaterial({ color: '#141a22', roughness: 0.05, transparent: true, opacity: 0.6 }), z = frente(eX, eY) + 0.007; for (const q of [1, -1]) { const g = fija(new T.TorusGeometry(0.0215, 0.0022, 8, 32), m, 'aro'); g.position.set(q * eX, eY, z); const d = fija(new T.CircleGeometry(0.021, 28), v, 'vidrio'); d.position.set(q * eX, eY, z); const p = fija(new T.TubeGeometry(new T.CatmullRomCurve3([V(q * (eX + 0.02), eY + 0.004, z), V(q * 0.073 * cA, eY + 0.006, 0.05), V(q * 0.08, eY + 0.004, -0.006)]), 12, 0.0018, 6), m, 'patilla'); p.castShadow = true } const p = fija(new T.CapsuleGeometry(0.0018, Math.max(0.002, 2 * eX - 0.043), 4, 8), m, 'puente'); p.rotation.z = PI / 2; p.position.set(0, eY + 0.003, z + 0.002) }

  E.raiz.scale.setScalar(P.altura / (hy + 0.131 * K))
  return { ...E, poses: POSES, anims: ANIM_HUMANO, escalaY: 1, lista: fz && fz.lista }
}
const cono = (x, y, z, y0, y1, r0, r1, kz) => { const t = lim((y0 - y) / (y0 - y1)); return Math.max((hyp(x, z / kz) - mix(r0, r1, Math.pow(t, 0.8))) * 0.8, y1 - y, y - y0) }
