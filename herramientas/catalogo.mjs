// Qué se puede escribir en un .modelo.json y qué está mal. Sale todo del núcleo: si se agrega un parámetro, aparece solo.
import { TIPOS, huesosDe, porDefecto, conMaterial } from '../src/nucleo/modelo.js'
import { DOC } from '../src/nucleo/esculpido.js'
import { MATERIAL, TEXTURAS } from '../src/nucleo/formas.js'
import { RELIEVES } from '../src/nucleo/relieves.js'
import { HUESOS_HUMANO } from '../src/nucleo/humano.js'

const corto = (v) => { const s = JSON.stringify(v); return s.length > 90 ? s.slice(0, 87) + '...' : s }
const rango = (d) => (d.op ? d.op.join(' | ') : d.si ? 'true | false' : d.color ? '#rrggbb' : d.min !== undefined ? `${d.min} a ${d.max}` : d.texto ? 'texto' : d.json ? 'ver "catalogo formas" y "catalogo prendas"' : 'lista')
const params = (t) => TIPOS[t].map((d) => `  ${d.k.padEnd(16)} ${rango(d).padEnd(28)} fábrica: ${corto(d.def)}   ${d.et}`).join('\n')
const obj = (o) => Object.entries(o).map(([k, v]) => `  ${k.padEnd(14)} ${typeof v === 'string' ? v : Object.entries(v).map(([a, b]) => `${a}: ${b}`).join('; ')}`).join('\n')
export function catalogo(q) {
  if (q === 'formas') return `FORMAS (campo "forma")\n${obj(DOC.formas)}\n\nOPERACIONES (campo "op"; se aplican en orden)\n${obj(DOC.ops)}\n\nCOMUNES A TODAS\n${obj(DOC.comunes)}`
  if (q === 'prendas') return `PRENDAS: params.prendas de un "humano". Se arman en orden y calzan sobre el cuerpo.\nCada una es { campos de prenda + campos de material + formas }.\n\nPRENDA\n${obj(DOC.prenda)}\n\nMATERIAL (va suelto en la prenda)\n${obj(DOC.material)}\n\nHuesos para "origen": ${HUESOS_HUMANO.join(', ')}.\nLa posición de cada hueso la da "info". Ejemplo completo: ejemplos/policia.modelo.json\n\n${catalogo('formas')}`
  if (q === 'material') return `MATERIAL de las formas básicas y mallas\n${Object.entries(MATERIAL).map(([k, v]) => `  ${k.padEnd(14)} fábrica: ${v}`).join('\n')}\n  textura: ${TEXTURAS.join(' | ')} (con "imagen", poner la URL de datos en "imagen"; puede ser SVG)\n  relieve: ${Object.keys(RELIEVES).join(' | ')}\n\nMATERIAL de "escultura"\n${obj(DOC.material)}`
  if (q === 'escultura') return `escultura: un objeto hecho con formas que se suman, restan y tallan.\n${params(q)}\n  calcos: [{ svg | imagen, tam: [ancho, alto], pos, rot (su +z mira hacia afuera), relieve, rugosidad, metal }]\n\n${catalogo('formas')}\n\n${catalogo('material')}`
  if (q && !TIPOS[q]) throw new Error(`No existe "${q}". Hay: ${[...Object.keys(TIPOS), 'formas', 'prendas', 'material'].join(', ')}`)
  if (q) return `${q}\n${params(q)}`
  return `Archivo: { formato: "taller3d", version: 1, nombre, uso, colision, notas, partes: [...] }
Parte: { id, tipo, nombre, params, pos, rot (radianes), esc, padre (id), hueso, material, espejo, oculta, simplificar, notas }
Metros; +y arriba; el frente mira a +z; la izquierda del personaje es +x.

Tipos: ${Object.keys(TIPOS).join(', ')}, malla, glb, grupo, punto
Elegir: persona → humano (realismo: 1 para que sea detallada; ropa y equipo con "prendas"). Animal → cuadrupedo. Bicho → criatura.
        Objeto detallado → escultura. Objeto simple → formas básicas. Lugar marcado (agarre, luz) → punto.

"catalogo <tipo>" da sus parámetros; "catalogo formas", "catalogo prendas" y "catalogo material" explican cómo esculpir.`
}

const PARTE = ['id', 'tipo', 'nombre', 'params', 'pos', 'rot', 'esc', 'padre', 'hueso', 'material', 'espejo', 'oculta', 'traba', 'simplificar', 'notas']
const EXTRA = { humano: ['huesos', 'animaciones'], cuadrupedo: ['huesos', 'animaciones'], criatura: ['huesos', 'animaciones'], malla: ['malla', 'pintura', 'sombreado', 'esqueleto', 'animaciones', 'animacion', 'pose', 'huesos', 'energia'], glb: ['datos'], imagen: ['imagen'] }
const color = /^#[0-9a-f]{6}$/i, claves = (o) => Object.keys(o || {})
const parecido = (k, L) => { const d = (a, b) => { const m = Array.from({ length: a.length + 1 }, (_, i) => [i]); for (let j = 0; j <= b.length; j++) m[0][j] = j; for (let i = 1; i <= a.length; i++) for (let j = 1; j <= b.length; j++) m[i][j] = Math.min(m[i - 1][j] + 1, m[i][j - 1] + 1, m[i - 1][j - 1] + (a[i - 1] === b[j - 1] ? 0 : 1)); return m[a.length][b.length] }, o = [...L].map((x) => [d(String(k).toLowerCase(), x.toLowerCase()), x]).sort((a, b) => a[0] - b[0])[0]; return o && o[0] <= 3 ? ` ¿Quisiste decir "${o[1]}"?` : '' }
export function validar(j) {
  const errores = [], avisos = [], mal = (s) => errores.push(s), ojo = (s) => avisos.push(s)
  if (j?.formato !== 'taller3d') mal('Falta "formato": "taller3d"'); if (!Array.isArray(j?.partes)) { mal('Falta la lista "partes"'); return { errores, avisos } }
  const ids = new Map(j.partes.map((p) => [p.id, p])), nombres = new Set(); if (ids.size < j.partes.length) mal('Hay partes con el mismo id')
  const vec = (v, donde) => { if (v !== undefined && !(Array.isArray(v) && v.length === 3 && v.every(Number.isFinite))) mal(`${donde} tiene que ser [x, y, z]`) }
  const formas = (L, donde, previas) => {
    if (!Array.isArray(L) || !L.length) return mal(`${donde}: falta la lista "formas"`)
    L.forEach((s, i) => {
      const D = `${donde}, forma ${i + 1}`, op = s.op || 'sumar', def = DOC.formas[s.forma]
      if (!DOC.ops[op]) return mal(`${D}: no existe op "${op}".${parecido(op, claves(DOC.ops))}`)
      if (i === 0 && op !== 'sumar') mal(`${D}: la primera tiene que sumar`)
      if (['ruido', 'arrugas'].includes(op)) { if (op === 'arrugas' && !previas) mal(`${D}: "arrugas" es solo para prendas`); return }
      if (!def) return mal(`${D}: no existe la forma "${s.forma}".${parecido(s.forma, claves(DOC.formas))}`)
      if (['cuerpo', 'prenda'].includes(s.forma) && !previas) return mal(`${D}: "${s.forma}" es solo para prendas de una persona`)
      if (s.forma === 'prenda' && !previas.has(s.n)) mal(`${D}: no hay una prenda anterior llamada "${s.n}"`)
      for (const k of { caja: ['tam'], esfera: ['radio'], elipsoide: ['radios'], capsula: ['a', 'b', 'r0'], cilindro: ['radio', 'alto'], aro: ['radio', 'tubo'], contorno: ['puntos', 'alto'], torno: ['puntos'], tubo: ['puntos'], plano: ['normal'] }[s.forma] || []) if (s[k] === undefined) mal(`${D} (${s.forma}): falta "${k}"`)
      const val = [...claves(def), ...claves(DOC.comunes), 'forma', 'ancho', 'hondo', 'levanta', 'borde', 'notas']; for (const k of claves(s)) if (!val.includes(k)) ojo(`${D} (${s.forma}): "${k}" no hace nada.${parecido(k, val)}`)
      if (s.color && !color.test(s.color)) mal(`${D}: el color va como #rrggbb`)
      vec(s.pos, D + ' pos'); vec(s.rot, D + ' rot')
    })
  }
  for (const p of j.partes) {
    const D = `"${p.nombre || p.id}"`; if (!p.id) mal(`${D}: falta "id"`); if (!p.nombre) mal(`Parte ${p.id}: falta "nombre"`); if (nombres.has(p.nombre)) ojo(`Dos partes se llaman ${D}: el juego solo encuentra una`); nombres.add(p.nombre)
    const defs = TIPOS[p.tipo]; if (!defs && !['malla', 'glb', 'grupo', 'punto'].includes(p.tipo)) { mal(`${D}: no existe el tipo "${p.tipo}".${parecido(p.tipo, claves(TIPOS))}`); continue }
    for (const k of claves(p)) if (!PARTE.includes(k)) ojo(`${D}: el campo "${k}" no hace nada.${parecido(k, PARTE)}`)
    for (const k of ['pos', 'rot', 'esc']) vec(p[k], `${D} ${k}`)
    if (p.padre) { const q = ids.get(p.padre); if (!q) mal(`${D}: no existe el padre "${p.padre}" (va el id, no el nombre)`); else { let a = q, n = 0; while (a && n++ < 99) a = ids.get(a.padre); if (n >= 99) mal(`${D}: los padres forman un círculo`); if (p.hueso) { const H = huesosDe({ ...q, params: porDefecto(q.tipo, q.params) }); if (!H?.includes(p.hueso)) mal(`${D}: "${q.nombre}" no tiene el hueso "${p.hueso}". Tiene: ${H?.join(', ') || 'ninguno'}`) } } } else if (p.hueso) mal(`${D}: tiene hueso pero no padre`)
    const val = [...(defs || []).map((d) => d.k), ...(EXTRA[p.tipo] || [])]
    for (const [k, v] of Object.entries(p.params || {})) {
      const d = defs?.find((x) => x.k === k); if (!d) { if (!val.includes(k)) ojo(`${D}: el parámetro "${k}" no existe en ${p.tipo}.${parecido(k, val)}`); continue }
      if (d.op && !d.op.includes(v) && !(k === 'animacion' && p.params.animaciones?.[v])) mal(`${D}: ${k} no puede ser "${v}". Opciones: ${d.op.join(', ')}`)
      if (d.color && !color.test(v)) mal(`${D}: ${k} va como #rrggbb`); if (d.min !== undefined) { if (!Number.isFinite(v)) mal(`${D}: ${k} tiene que ser un número`); else if (v < d.min || v > d.max) ojo(`${D}: ${k} = ${v} está fuera de lo previsto (${d.min} a ${d.max})`) }
    }
    if (p.material && conMaterial(p.tipo)) { const vm = p.tipo === 'escultura' ? claves(DOC.material) : [...claves(MATERIAL), 'imagen', 'relieveTam']; for (const k of claves(p.material)) if (!vm.includes(k) && !(k in MATERIAL)) ojo(`${D}: material "${k}" no hace nada.${parecido(k, vm)}`); if (p.material.relieve && !(p.material.relieve in RELIEVES)) mal(`${D}: no existe el relieve "${p.material.relieve}"`) }
    if (p.tipo === 'escultura') formas(p.params?.formas, D)
    if (p.tipo === 'humano' && p.params?.prendas) {
      const previas = new Set(), vp = [...claves(DOC.prenda), ...claves(DOC.material), 'notas']
      for (const q of p.params.prendas) {
        const N = `Prenda "${q.n}"`; if (!q.n) mal(`${D}: hay una prenda sin nombre "n"`); if (previas.has(q.n)) mal(`${N}: nombre repetido`)
        for (const k of claves(q)) if (!vp.includes(k)) ojo(`${N}: "${k}" no hace nada.${parecido(k, vp)}`)
        if (q.origen && !HUESOS_HUMANO.includes(q.origen) && !HUESOS_HUMANO.includes(q.origen + 'I')) mal(`${N}: no existe el hueso "${q.origen}"`); if (q.relieve && !(q.relieve in RELIEVES)) mal(`${N}: no existe el relieve "${q.relieve}"`); if (q.color && !color.test(q.color)) mal(`${N}: el color va como #rrggbb`)
        if (q.rigido && !q.origen) mal(`${N}: "rigido" necesita "origen" (a qué hueso sigue)`)
        if (q.apoyar) { if (q.apoyar.sobre !== 'cuerpo' && !previas.has(q.apoyar.sobre)) mal(`${N}: se apoya en "${q.apoyar.sobre}", que no está antes en la lista`); if (!Array.isArray(q.apoyar.en)) mal(`${N}: a "apoyar" le falta "en"`) }
        if (q.calco) { if (!q.apoyar) mal(`${N}: un calco necesita "apoyar"`); if (!q.calco.svg && !q.calco.imagen) mal(`${N}: al calco le falta "svg" o "imagen"`); if (!Array.isArray(q.calco.tam)) mal(`${N}: al calco le falta "tam"`) } else formas(q.formas, N, previas)
        previas.add(q.n)
      }
    }
  }
  return { errores, avisos }
}
