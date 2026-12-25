/* El cargador: recibe el JSON del taller y devuelve el modelo listo para Three.js.
   El editor y los juegos usan este mismo archivo, así lo que se ve acá es lo que aparece en el juego.

     import { crearModelo } from './nucleo/modelo.js'
     const m = await crearModelo(json)
     escena.add(m.grupo)
     m.reproducir('Heroe', 'caminar')   // nombre de la parte y animación
     m.actualizar(dt)                    // en cada cuadro, dt en segundos
     m.partes.Espada                     // cada parte por su nombre
     m.puntos.agarre                     // puntos marcados en el editor
     m.hueso('Heroe', 'manoD')           // para colgarle cosas a un hueso
*/
import * as T from 'three'
import { piel } from './campo.js'
import { FORMAS, crearForma, crearMaterial } from './formas.js'
import { crearHumano, PARAMS_HUMANO, HUESOS_HUMANO } from './humano.js'
import { crearCuadrupedo, PARAMS_CUADRUPEDO, HUESOS_CUADRUPEDO } from './cuadrupedo.js'
import { crearCriatura, PARAMS_CRIATURA, expandir } from './criatura.js'
import { crearAuto, PARAMS_AUTO } from './auto.js'
import { crearDeImagen, PARAMS_IMAGEN } from './imagen.js'
import { leerMalla, geometria, pinturaDeUrl, texturaDe } from './malla.js'
import { crearEscultura, PARAMS_ESCULTURA } from './esculpido.js'
import { figuraDeMalla } from './esqueleto.js'

export const TIPOS = { humano: PARAMS_HUMANO, cuadrupedo: PARAMS_CUADRUPEDO, criatura: PARAMS_CRIATURA, auto: PARAMS_AUTO, imagen: PARAMS_IMAGEN, escultura: PARAMS_ESCULTURA }
for (const [k, f] of Object.entries(FORMAS)) TIPOS[k] = f.p
export const HUESOS = { humano: HUESOS_HUMANO, cuadrupedo: HUESOS_CUADRUPEDO }
/** Huesos que tiene una parte (en las criaturas dependen de sus piezas) */
export const huesosDe = (p) => (p.tipo === 'malla' ? p.params.esqueleto && (p.params.esqueleto.base === 'libre' ? expandir(p.params.esqueleto.huesos) : p.params.esqueleto.huesos).map((q) => q.n) : p.tipo === 'criatura' ? expandir(p.params.piezas).filter((q) => !q.resta).map((q) => q.n) : HUESOS[p.tipo])
const FIGURAS = { humano: crearHumano, cuadrupedo: crearCuadrupedo, criatura: crearCriatura }
export const esFigura = (t) => !!FIGURAS[t]
/** Partes cuya cantidad de triángulos se puede bajar con "simplificar" */
export const seSimplifica = (t) => esFigura(t) || t === 'escultura'
export const conMaterial = (t) => !!FORMAS[t] || t === 'malla' || t === 'escultura'
export const porDefecto = (tipo, p = {}) => ({ ...Object.fromEntries((TIPOS[tipo] || []).map((d) => [d.k, structuredClone(d.def)])), ...p })

/** Construye una sola parte, sin ubicarla */
export async function construir(parte, calidad = 1) {
  const p = porDefecto(parte.tipo, parte.params), g = new T.Group()
  calidad *= parte.simplificar || 1
  let fig = null
  if (parte.tipo === 'grupo' || parte.tipo === 'punto') return { obj: g }
  if (parte.tipo === 'malla') {
    const M = leerMalla(p.malla), pintura = p.pintura ? await pinturaDeUrl(p.pintura) : null, mat = crearMaterial(parte.material, true); if (pintura) mat.map = texturaDe(pintura)
    if (p.esqueleto) fig = figuraDeMalla(M, p)
    const geo = geometria(M, { sombreado: p.sombreado, lado: pintura?.lado }), malla = fig ? piel(geo, mat, fig, 'malla') : new T.Mesh(geo, mat); malla.castShadow = malla.receiveShadow = true
    if (fig) { const marco = new T.Group(); if (p.esqueleto.marco) new T.Matrix4().fromArray(p.esqueleto.marco).decompose(marco.position, marco.quaternion, marco.scale); marco.add(fig.raiz); fig.raiz = marco; g.add(marco); prepararFigura(fig, p) } else g.add(malla)
    if (parte.espejo && !fig) { const e = new T.Group(); e.scale.x = -1; e.add(malla.clone()); g.add(e) }
    return { obj: g, fig, M, malla, pintura }
  }
  if (FORMAS[parte.tipo]) {
    const m = new T.Mesh(crearForma(parte.tipo, p), crearMaterial({ ...parte.material, ...(parte.tipo === 'plano' ? { dobleCara: true } : {}) }))
    m.castShadow = m.receiveShadow = true; g.add(m); await m.material.map?.userData.lista
    if (parte.espejo) { const e = new T.Group(); e.scale.x = -1; const o = m.clone(); e.add(o); g.add(e); g.userData.espejo = e }
  } else if (parte.tipo === 'escultura') { const r = crearEscultura(p, { ...parte.material }, calidad); g.add(r.obj); await r.lista; if (parte.espejo) { const e = new T.Group(); e.scale.x = -1; e.add(r.obj.clone()); g.add(e) } }
  else if (parte.tipo === 'imagen') g.add(await crearDeImagen(p))
  else if (parte.tipo === 'glb') { const { GLTFLoader } = await import('three/addons/loaders/GLTFLoader.js'); const b = Uint8Array.from(atob(p.datos), (c) => c.charCodeAt(0)).buffer, r = await new GLTFLoader().parseAsync(b, ''); r.scene.traverse((o) => { if (o.isMesh) o.castShadow = o.receiveShadow = true }); g.add(r.scene) }
  else if (parte.tipo === 'auto') { fig = crearAuto(p); g.add(fig.raiz) }
  else if (FIGURAS[parte.tipo]) { fig = FIGURAS[parte.tipo](p, calidad); g.add(fig.raiz); prepararFigura(fig, p); await fig.lista }
  else throw new Error('No conozco el tipo de parte "' + parte.tipo + '"')
  return { obj: g, fig }
}
function prepararFigura(fig, p) { fig.p = p; fig.t = 0; fig.anims = { ...fig.anims, ...animacionesPropias(p) }; fig.anim = p.animacion || 'ninguna'; posar(fig, 0) }
/** Animaciones propias: poses clave que se mezclan en el tiempo. Con `continuo` no frena en cada clave; `y` en una clave sube o baja la cadera (m) */
export function animacionesPropias(p) {
  return Object.fromEntries(Object.entries(p.animaciones || {}).filter(([, a]) => a.claves.length).map(([n, a]) => { const K = [...a.claves].sort((x, y) => x.t - y.t); return [n, { dur: a.dur, propia: true, en(f) {
    let i = K.length - 1; while (i > 0 && K[i].t > f) i--; let A = K[i], B = K[(i + 1) % K.length], t0 = A.t, t1 = B.t; if (f < K[0].t) { A = K.at(-1); B = K[0]; t0 = A.t - 1; t1 = B.t } else if (i === K.length - 1) t1 = B.t + 1
    let u = t1 - t0 > 1e-6 ? (f - t0) / (t1 - t0) : 0; const mix = a.continuo ? (() => { const n = K.length, P = K[(K.indexOf(A) - 1 + n) % n], Q = K[(K.indexOf(B) + 1) % n], u2 = u * u, u3 = u2 * u; return (g) => { const p = g(P), x = g(A), y = g(B), q = g(Q); return x + 0.5 * u * (y - p) + u2 * (p - 2.5 * x + 2 * y - 0.5 * q) + 0.5 * u3 * (3 * (x - y) + q - p) } })() : ((s) => (g) => g(A) + (g(B) - g(A)) * s)(u * u * (3 - 2 * u))
    const R = { y: mix((k) => k.y || 0) }; for (const h of new Set([...Object.keys(A.huesos), ...Object.keys(B.huesos)])) R[h] = [0, 1, 2].map((j) => mix((k) => k.huesos[h]?.[j] || 0)); return R } }] }))
}
/** Pone todos los huesos en reposo: así se esculpe y se pinta */
export function descansar(fig) { for (const b of Object.values(fig.B)) { b.rotation.set(0, 0, 0); b.position.copy(b.userData.reposo) } }
/** Pone los huesos según la pose, los ajustes a mano y la animación (f de 0 a 1) */
export function posar(fig, f) {
  if (!fig.B) return
  const p = fig.p, a = fig.anims[fig.anim]
  if (a?.propia) { const r = a.en(f); fig.ajustar?.(''); for (const [n, b] of Object.entries(fig.B)) { const x = b.userData.base || [0, 0, 0], q = r[n] || [0, 0, 0]; b.position.copy(b.userData.reposo); b.rotation.set(x[0] + q[0], x[1] + q[1], x[2] + q[2]) } fig.B[fig.base || 'cadera'].position.y += r.y || 0; return }
  const pose = fig.poses[p.pose] || {}, base = a?.base || pose, r = a ? a.en(f) : {}
  fig.ajustar?.(a?.base === undefined && fig.anim !== 'quieto' && a ? 'parado' : p.pose)
  const b0 = a && !a.base && fig.anim !== 'quieto' ? {} : base
  for (const [n, b] of Object.entries(fig.B)) { const x = b.userData.base || [0, 0, 0], q = b0[n] || [0, 0, 0], w = r[n] || [0, 0, 0], m = p.huesos?.[n] || [0, 0, 0]; b.rotation.set(x[0] + q[0] + w[0] + m[0], x[1] + q[1] + w[1] + m[1], x[2] + q[2] + w[2] + m[2]) }
  const c = fig.B[fig.base || 'cadera']
  if (!fig.ajustar) c.position.copy(c.userData.reposo)
  c.position.y += r.y || 0
}
export function avanzar(fig, dt) { if (!fig) return; if (fig.animar) return fig.animar(dt); const a = fig.anims[fig.anim]; if (!a) return; fig.t += dt; posar(fig, (fig.t / a.dur) % 1) }
export function ubicar(obj, parte) { obj.position.fromArray(parte.pos || [0, 0, 0]); obj.rotation.set(...(parte.rot || [0, 0, 0])); obj.scale.fromArray(parte.esc || [1, 1, 1]); obj.visible = !parte.oculta; obj.name = parte.nombre }

export async function crearModelo(json, { calidad = 1 } = {}) {
  if (json?.formato !== 'taller3d') throw new Error('Esto no es un modelo del Taller 3D')
  const grupo = new T.Group(), hechas = {}, partes = {}, puntos = {}, figs = {}; grupo.name = json.nombre
  for (const p of json.partes) { const r = await construir(p, calidad); ubicar(r.obj, p); hechas[p.id] = r; partes[p.nombre] = r.obj; r.obj.userData.notas = p.notas; if (p.tipo === 'punto') puntos[p.nombre] = r.obj; if (r.fig) figs[p.nombre] = r.fig }
  for (const p of json.partes) { const q = hechas[p.padre]; ((p.hueso && q?.fig?.B?.[p.hueso]) || q?.obj || grupo).add(hechas[p.id].obj) }
  return {
    grupo, partes, puntos, figuras: figs, datos: json,
    hueso: (n, h) => figs[n]?.B?.[h],
    animaciones: (n) => Object.keys(figs[n]?.anims || {}),
    reproducir(n, a) { const f = figs[n]; if (f && f.anim !== a) { f.anim = a; f.t = 0; posar(f, 0) } },
    actualizar(dt) { for (const f of Object.values(figs)) avanzar(f, dt) },
    liberar() { grupo.removeFromParent(); grupo.traverse((o) => { o.geometry?.dispose(); for (const m of [o.material].flat()) m?.dispose?.() }) }
  }
}
