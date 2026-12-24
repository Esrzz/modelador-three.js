import { defineConfig } from 'vite'
import { viteSingleFile } from 'vite-plugin-singlefile'
// Todo queda en un solo dist/index.html: se abre con doble clic o se sube a cualquier hosting.
export default defineConfig({ base: './', plugins: [viteSingleFile()] })
