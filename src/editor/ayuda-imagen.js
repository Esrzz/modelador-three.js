import { PARAMS_IMAGEN, prepararImagen, paletaDe } from '../nucleo/imagen.js'
export { prepararImagen, paletaDe }
export const porDefectoImagen = (imagen, modo = 'inflar') => ({ ...Object.fromEntries(PARAMS_IMAGEN.map((d) => [d.k, d.def])), imagen, modo, ...(modo === 'relieve' ? { detalle: 140 } : {}) })
