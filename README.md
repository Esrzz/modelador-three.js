# Taller 3D

Modelador web hecho con Three.js. Se modela acá, se exporta un `.modelo.json` y el juego lo carga con un solo archivo.

## Usarlo

```bash
npm install
npm run dev      # editor en http://localhost:5173
npm run build    # deja todo en dist/index.html, un solo archivo que se abre con doble clic
```

## Qué trae

- **Personas**: policía, hombre, mujer, niño, niña, abuelo, caballero, mago, elfa y caricatura. Cuerpo, cara, 11 peinados, barbas, ropa, calzado, sombreros, capa, poses y 6 animaciones.
- **Animales**: perros, gatos, lobo, zorro, oso y conejo. Todos salen del mismo modelo con otros valores.
- **Criaturas**: araña, dragón, raptor, slime, fantasma, pulpo, tiburón, serpiente, murciélago y pajarito. Son listas de piezas de arcilla: se pueden modificar arrastrando sus puntas, o armar un bicho nuevo desde cero. Cada pieza es también un hueso y se mueve según su rol.
- **Objetos**: auto, espada, hacha, escudo, antorcha, cofre, barril, árbol, pino, roca, casa, farol, mesa y silla.
- **Escultura y prendas**: objetos, ropa y equipo hechos con formas que se suman, restan y tallan, con costuras, pliegues, relieves de tela, cuero o piel y dibujos SVG. Están pensadas para que las escriba una IA.
- **Formas**: caja, esfera, cilindro, cono, cápsula, aro, estrella, torno, tubo y terreno, con torsión, ahusado, doblado y más.
- **Desde una imagen**: inflar, recortar, tornear, cubitos o relieve. También sirve de referencia para calcar.
- **Esculpir** con 11 pinceles. "Agregar detalle" suma puntos solo donde pasás el pincel.
- **Pintar** con pincel, lápiz, difuminar, balde, copiar color y formas (línea, rectángulo, círculo, triángulo, estrella, corazón). La pintura va en una textura, no en los puntos de la malla.
- **Editar geometría**: elegir caras, bordes o puntos y moverlos, extruir, hacer un marco, subdividir, juntar, borrar y más.
- **Esqueleto para cualquier malla**: plantillas de persona, cuatro patas, con alas, serpiente o un solo hueso, que se acomodan a la forma. Las personas, animales y criaturas conservan el suyo al convertirse en malla.
- **Animaciones propias** con poses clave. Se exportan en el GLB junto con las demás.
- **Al crear**: cantidad, disposición, tamaño, variación y color.
- **Exportar** a `.modelo.json`, GLB (con huesos y animaciones) y PNG.

## Teclas

| Tecla | Hace |
|---|---|
| W, E, R | Mover, rotar, escalar |
| 1, 2, 3, 4 | Esculpir, pintar, editar, ver huesos |
| C | Copiar un color de la escena |
| Espacio | Animar |
| [ y ] | Tamaño del pincel |
| F | Encuadrar lo elegido |
| Flechas | Girar la cámara |
| Botón derecho + WASD, Q, E | Volar |
| Doble clic | Centrar la cámara en ese punto |
| Ctrl+Z, Ctrl+Y | Deshacer, rehacer |
| Ctrl+D, Supr | Duplicar, borrar |
| Alt + clic | Elegir una pieza suelta dentro de un grupo |

## Usarlo con una IA

Una IA no hace clics: escribe el `.modelo.json` y usa comandos para saber qué puede poner, revisar errores y mirar el resultado. Necesita Chrome o Edge instalado.

```bash
npm run ia -- catalogo                    # qué tipos hay; "catalogo prendas", "catalogo formas"...
npm run ia -- validar modelo.modelo.json  # errores y avisos, con sugerencias
npm run ia -- captura modelo.modelo.json --zona todo,cabeza --vistas frente,costado
npm run ia -- info modelo.modelo.json     # medidas, triángulos, huesos
npm run ia -- glb modelo.modelo.json
```

`ejemplos/policia.modelo.json` muestra casi todo. Se genera con `node herramientas/policia.mjs`.

## Simplificar

Las figuras se calculan sobre una grilla. "Simplificar" agranda el cuadradito: con 2, cada triángulo mide el doble de lado y hacen falta unas cuatro veces menos. El tamaño, los huesos y las animaciones no cambian; se pierden costuras y pliegues finos.

| Policía | Triángulos | Para |
|---|---|---|
| 1 | unos 620 mil | Primer plano, menú, protagonista |
| 2 | unos 170 mil | Personaje cercano |
| 3 | unos 90 mil | Personajes a media distancia |

En el editor está en "Peso para el juego". Desde el juego, sin tocar el archivo: `crearModelo(json, { calidad: 2 })`.

## Llevarlo a un juego

1. Copiá la carpeta `src/nucleo/` al juego. Solo necesita `three`.
2. Guardá el `.modelo.json` en el juego.

```js
import { crearModelo } from './nucleo/modelo.js'

const m = await crearModelo(await (await fetch('/modelos/caballero.modelo.json')).json())
escena.add(m.grupo)
m.reproducir('Caballero', 'caminar')

// en cada cuadro
m.actualizar(dt)
```

| | |
|---|---|
| `m.grupo` | El modelo entero, para agregar a la escena |
| `m.partes.Nombre` | Cada parte por el nombre que le pusiste |
| `m.puntos.agarre` | Puntos marcados en el editor |
| `m.hueso('Caballero', 'manoD')` | Un hueso, para colgarle cosas |
| `m.reproducir(parte, animación)` | Cambia la animación |
| `m.actualizar(dt)` | Avanza las animaciones; `dt` en segundos |
| `m.liberar()` | Saca el modelo y libera la memoria |

Construir una persona común tarda cerca de un segundo; una con realismo y muchas prendas, como el policía, unos diez. Hacelo en la pantalla de carga, no en medio de la partida.

## Límites

- **Desde una imagen** se le da volumen a la silueta. No inventa lo que la foto no muestra: la espalda repite el frente. Para eso existen IA como Hunyuan3D o Meshy; su GLB se puede abrir acá.
- El **peso** de cada personaje se baja con "Simplificar", en "Peso para el juego", que muestra los triángulos.
- El **pelo de los animales** es un efecto de Three.js y no entra en el GLB. En el juego se ve si cargás el `.modelo.json`. Es lo más pesado: para muchos animales a la vez, bajá "Largo de pelo" a 0.
- **Convertir en malla** una persona, un animal o una criatura conserva huesos y animaciones, pero pierde los controles de cuerpo, pelo y ropa. El pelo de los animales queda corto.
- Los **pesos** de los huesos propios son automáticos: si dos zonas están muy pegadas (un brazo contra el cuerpo) se van a estirar juntas. Conviene modelar con los brazos separados.
- Lo guardado en "Mis modelos" vive en el navegador. Exportá lo que te importe.
