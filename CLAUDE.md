# Taller 3D: guía para Claude

Modelador web (Three.js + Vite, sin framework). Interfaz y código en español.

- `src/nucleo/`: genera los modelos. No depende del editor y es lo que se copia a los juegos. No importar nada de `src/editor` desde acá.
  - `campo.js`: campos de distancia, conversión a malla, huesos y pesos.
  - `humano.js`, `cuadrupedo.js`, `auto.js`: figuras. Cada una exporta `PARAMS_*`; el editor arma sus controles solo a partir de esa lista.
  - `criatura.js`: bichos libres a partir de una lista de piezas.
  - `formas.js`: formas básicas, deformadores, materiales y texturas. `imagen.js`: imagen a volumen. `malla.js`: mallas editables (guardar, refinar, extruir, pintura en textura).
  - `esqueleto.js`: huesos, animaciones por rol, plantillas y pesos automáticos.
  - `modelo.js`: `crearModelo(json)`, el cargador.
- `src/editor/`: interfaz (`main.js`), biblioteca, guardado y exportación. `taller-malla.js` tiene los modos esculpir, pintar y editar.

## Formato `.modelo.json`

`{ formato: 'taller3d', version: 1, nombre, uso, colision, notas, partes: [...] }`

Cada parte: `{ id, nombre, tipo, params, pos, rot (radianes, XYZ), esc, padre, hueso, material, espejo, oculta, notas }`.
Metros; +y arriba; el frente mira a +z. La izquierda del personaje es +x. Los parámetros que faltan toman el valor de fábrica.

## Mallas (`tipo: 'malla'`)

- `params.malla`: posiciones, color por vértice, triángulos y, si venía de una figura, huesos y pesos. `params.sombreado`: suave, bordes o facetado.
- `params.pintura`: PNG donde cada triángulo ocupa medio cuadradito, **en el orden de los triángulos** (ver `celda` y `esquinas`). Si se cambia la geometría hay que llamar a `marcarUV` antes y `reempacar` después; si no, la pintura se mezcla.
- `params.esqueleto`: `{ base: 'libre' | 'humano' | 'cuadrupedo', huesos, marco, eje }`. En `libre`, los huesos son `{ n, padre, rol, a, b, espejo }`, como las piezas de una criatura.
- `params.animaciones`: `{ nombre: { dur, claves: [{ t: 0 a 1, huesos: { n: [x, y, z] } }] } }`. Sirve para cualquier figura, no solo mallas.
- Se esculpe y se pinta siempre con los huesos en reposo (`descansar`).

## Crear una criatura nueva

No hace falta programar: es una parte de tipo `criatura`. Ver ejemplos en `src/editor/criaturas.js`.
`params.piezas`: `{ n, padre, rol, a, b, c?, r0, r1, k, color, espejo, resta, chato, sinDibujo }`.
- `a` y `b` son las puntas, con radios `r0` y `r1`. Con `c` pasa a ser una lámina triangular (ala, aleta) de espesor `r0`.
- `k`: cuánto se funde con las vecinas. `espejo`: la duplica al otro lado y sus huesos se llaman `nI` y `nD`.
- `rol`: cuerpo, cabeza, mandibula, pata, brazo, ala, cola, tentaculo o fija. Define las animaciones quieto, caminar, volar, nadar y atacar.
- Encadenar: que `a` de la hija coincida con `b` del padre. Los ojos se apoyan solos sobre la piel.
- Después de armarla, mirar siempre una captura de frente y de costado.

## Al recibir un modelo del usuario

1. Leer `uso`, `colision` y las `notas` (del modelo y de cada parte): ahí dice cómo se comporta en el juego.
2. Las partes de tipo `punto` marcan lugares (agarre, cañón, luz): usarlas con `m.puntos`.
3. No rehacer la geometría a mano: cargar el JSON con `crearModelo`.

## Reglas

- Agregar un parámetro: sumarlo a `PARAMS_*` con un valor de fábrica que deje iguales a los modelos viejos.
- No cambiar nombres de parámetros, huesos ni tipos: rompería los archivos guardados. Si hace falta, subir `version` y convertir al abrir.
- Peso: una persona ronda los 150 mil triángulos. Para juegos con muchos personajes, usar `simplificar: 2` en la parte (o `crearModelo(json, { calidad: 2 })` para todo).
