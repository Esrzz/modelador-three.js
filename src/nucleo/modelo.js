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
import { FORMAS, crearForma, crearMaterial } from './formas.js'
import { crearHumano, PARAMS_HUMANO, HUESOS_HUMANO } from './humano.js'
import { crearCuadrupedo, PARAMS_CUADRUPEDO, HUESOS_CUADRUPEDO } from './cuadrupedo.js'
import { crearCriatura, PARAMS_CRIATURA, expandir } from './criatura.js'
import { crearAuto, PARAMS_AUTO } from './auto.js'
import { crearDeImagen, PARAMS_IMAGEN } from './imagen.js'
import { leerMalla } from './malla.js'

export const TIPOS = { humano: PARAMS_HUMANO, cuadrupedo: PARAMS_CUADRUPEDO, criatura: PARAMS_CRIATURA, auto: PARAMS_AUTO, imagen: PARAMS_IMAGEN }
for (const [k, f] of Object.entries(FORMAS)) TIPOS[k] = f.p
export const HUESOS = { humano: HUESOS_HUMANO, cuadrupedo: HUESOS_CUADRUPEDO }
/** Huesos que tiene una parte (en las criaturas dependen de sus piezas) */
export const huesosDe = (p) => (p.tipo === 'criatura' ? expandir(p.params.piezas).filter((q) => !q.resta).map((q) => q.n) : HUESOS[p.tipo])
const FIGURAS = { humano: crearHumano, cuadrupedo: crearCuadrupedo, criatura: crearCriatura }
export const esFigura = (t) => !!FIGURAS[t]
export const conMaterial = (t) => !!FORMAS[t] || t === 'malla'
export const porDefecto = (tipo, p = {}) => ({ ...Object.fromEntries((TIPOS[tipo] || []).map((d) => [d.k, structuredClone(d.def)])), ...p })

/** Construye una sola parte, sin ubicarla */
export async function construir(parte, calidad = 1) {
  const p = porDefecto(parte.tipo, parte.params), g = new T.Group()
  calidad *= parte.simplificar || 1
  let fig = null
  if (parte.tipo === 'grupo' || parte.tipo === 'punto') return { obj: g }
  if (FORMAS[parte.tipo] || parte.tipo === 'malla') {
    const m = new T.Mesh(parte.tipo === 'malla' ? leerMalla(p.malla) : crearForma(parte.tipo, p), crearMaterial({ ...parte.material, ...(parte.tipo === 'plano' ? { dobleCara: true } : {}) }, parte.tipo === 'malla'))
    m.castShadow = m.receiveShadow = true; g.add(m); await m.material.map?.userData.lista
    if (parte.espejo) { const e = new T.Group(); e.scale.x = -1; const o = m.clone(); e.add(o); g.add(e); g.userData.espejo = e }
  } else if (parte.tipo === 'imagen') g.add(await crearDeImagen(p))
  else if (parte.tipo === 'glb') { const { GLTFLoader } = await import('three/addons/loaders/GLTFLoader.js'); const b = Uint8Array.from(atob(p.datos), (c) => c.charCodeAt(0)).buffer, r = await new GLTFLoader().parseAsync(b, ''); r.scene.traverse((o) => { if (o.isMesh) o.castShadow = o.receiveShadow = true }); g.add(r.scene) }
  else if (parte.tipo === 'auto') { fig = crearAuto(p); g.add(fig.raiz) }
  else if (FIGURAS[parte.tipo]) { fig = FIGURAS[parte.tipo](p, calidad); g.add(fig.raiz); fig.p = p; fig.t = 0; fig.anim = p.animacion; posar(fig, 0) }
  else throw new Error('No conozco el tipo de parte "' + parte.tipo + '"')
  return { obj: g, fig }
}
/** Pone los huesos según la pose, los ajustes a mano y la animación (f de 0 a 1) */
export function posar(fig, f) {
  if (!fig.B) return
  const p = fig.p, a = fig.anims[fig.anim], pose = fig.poses[p.pose] || {}, base = a?.base || pose, r = a ? a.en(f) : {}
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
