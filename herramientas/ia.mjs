#!/usr/bin/env node
// Todo el taller por línea de comandos, para agentes de IA. "node herramientas/ia.mjs ayuda" lo explica.
import { readFileSync, writeFileSync, mkdirSync } from 'node:fs'
import { dirname, resolve } from 'node:path'
import { catalogo, validar } from './catalogo.mjs'

const [orden = 'ayuda', ...resto] = process.argv.slice(2), op = {}, libres = []
for (let i = 0; i < resto.length; i++) { const a = resto[i]; if (a.startsWith('--')) { const [k, v] = a.slice(2).split('='); op[k] = v ?? (resto[i + 1] && !resto[i + 1].startsWith('--') ? resto[++i] : true) } else libres.push(a) }
const AYUDA = `Taller 3D para IA. Se modela escribiendo un .modelo.json; estos comandos dicen qué se puede poner, qué está mal y cómo quedó.

  catalogo [tipo]            tipos de parte, parámetros, rangos y valores de fábrica (tipo: humano, escultura, prendas, material...)
  validar <archivo>          busca errores: parámetros que no existen, valores fuera de rango, padres o huesos inexistentes
  info <archivo>             medidas, triángulos por parte, huesos con su posición y animaciones
  captura <archivo>          saca una imagen para mirar el resultado
      --salida foto.png      dónde guardarla (si no, al lado del archivo)
      --vistas a,b           frente, atras, costado, derecha, tres, tresD, atras3, arriba, abajo o una dirección "x;y;z"
      --zona a,b             todo, un hueso (cabeza), una parte (Pistola) o "x;y;z", con radio opcional en metros: cabeza:0.12
      --anim caminar --f 0.3 en un momento de una animación (0 a 1); varios: --f 0,0.25,0.5,0.75
      --ancho 700 --alto 900 --columnas 2 --malla --calidad 2
  glb <archivo> [--salida]   exporta a GLB

Ciclo de trabajo: catalogo → escribir el JSON → validar → captura (entero y de cerca) → corregir → repetir.`
const leer = () => { if (!libres[0]) throw new Error('Falta el archivo .modelo.json'); return JSON.parse(readFileSync(libres[0], 'utf8')) }
const revisar = (j) => { const r = validar(j); for (const x of r.errores) console.error('ERROR  ' + x); for (const x of r.avisos) console.error('aviso  ' + x); return r }
const conPagina = async (f) => { const { abrirPagina } = await import('./navegador.mjs'), p = await abrirPagina(); try { return await f(p) } finally { for (const e of [...new Set(p.errores)]) console.error('navegador: ' + e.slice(0, 400)); await p.cerrar() } }
const guardar = (ruta, url) => { mkdirSync(dirname(resolve(ruta)), { recursive: true }); writeFileSync(ruta, Buffer.from(url.slice(url.indexOf(',') + 1), 'base64')); console.log(resolve(ruta)) }
const base = () => libres[0].replace(/(\.modelo)?\.json$/i, ''), lista = (s) => String(s).split(',').map((v) => v.replaceAll(';', ','))
try {
  if (orden === 'catalogo') console.log(catalogo(libres[0]))
  else if (orden === 'validar') { const r = revisar(leer()); console.log(r.errores.length ? `${r.errores.length} errores` : 'Está bien'); process.exitCode = r.errores.length ? 1 : 0 }
  else if (['info', 'captura', 'glb'].includes(orden)) {
    const j = leer(); if (revisar(j).errores.length) { process.exitCode = 1 } else await conPagina(async (p) => {
      if (orden === 'glb') return guardar(op.salida || base() + '.glb', await p.llamar('glb', j))
      const i = await p.llamar('cargar', j, +op.calidad || 1)
      if (orden === 'info') return console.log(JSON.stringify(i, null, 1).replace(/\[\s+([^[\]{}]+?)\s+\]/g, (_, x) => '[' + x.replace(/\s+/g, ' ') + ']'))
      const o = { malla: !!op.malla, anim: op.anim || '', f: op.f ? lista(op.f).map(Number) : 0 }; for (const k of ['ancho', 'alto', 'columnas']) if (op[k]) o[k] = +op[k]; if (op.vistas) o.vistas = lista(op.vistas); if (op.zona) o.zonas = lista(op.zona)
      guardar(op.salida || base() + '.png', await p.llamar('foto', o)); console.log(`${i.triangulos.toLocaleString('es')} triángulos, ${i.dibujos} mallas, ${i.milisegundos} ms, ${i.medidas.join(' × ')} m`)
    })
  } else { console.log(AYUDA); if (orden !== 'ayuda') process.exitCode = 1 }
} catch (e) { console.error('ERROR  ' + e.message); process.exitCode = 1 }
