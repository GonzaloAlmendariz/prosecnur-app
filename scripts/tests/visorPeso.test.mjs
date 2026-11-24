import assert from 'node:assert/strict'
import { mkdtempSync, rmSync, writeFileSync } from 'node:fs'
import { tmpdir } from 'node:os'
import path from 'node:path'
import { test } from 'node:test'

import { ETIQUETA_DE_LA_HOJA, ETIQUETA_DEL_VISOR, problemasParaIncrustar } from '../visor-peso.mjs'

const INDICE = `<!doctype html><html><head>${ETIQUETA_DEL_VISOR}${ETIQUETA_DE_LA_HOJA}</head><body><div id="visor"></div></body></html>`

function compilado({ js = 'console.log(1)', css = '.a{color:red}', indice = INDICE } = {}) {
  const carpeta = mkdtempSync(path.join(tmpdir(), 'visor-peso-'))
  writeFileSync(path.join(carpeta, 'visor.js'), js)
  writeFileSync(path.join(carpeta, 'visor.css'), css)
  writeFileSync(path.join(carpeta, 'index.html'), indice)
  return carpeta
}

function con(opciones) {
  const carpeta = compilado(opciones)
  try {
    return problemasParaIncrustar(carpeta)
  } finally {
    rmSync(carpeta, { recursive: true, force: true })
  }
}

test('un compilado limpio se puede incrustar', () => {
  assert.deepEqual(con(), [])
})

test('visor.js o visor.css con una secuencia que corta el bloque, sin distinguir mayúsculas, con su lugar', () => {
  const js = con({ js: 'var a = 1;\nvar b = "</SCRIPT>";' })
  assert.equal(js.length, 1)
  assert.match(js[0], /^visor\.js: trae "<\/script" \(1 veces; la primera en línea 2, columna 10/)
  assert.match(con({ js: 'x = "<!-- y"' })[0], /visor\.js: trae "<!--"/)
  assert.match(con({ css: '.a{content:"</style>"}' })[0], /visor\.css: trae "<\/style"/)
})

test('la hoja no cita URL absolutas; una relativa o un data URI valen', () => {
  assert.deepEqual(con({ css: '.a{background:url(./recursos-visor/x.png)}.b{background:url("data:image/png;base64,AAAA")}' }), [])
  assert.match(con({ css: '.a{background:url("https://ejemplo.org/x.png")}' })[0], /visor\.css: cita la URL absoluta "https:\/\/ejemplo\.org\/x\.png"/)
  assert.match(con({ css: '@import "//ejemplo.org/a.css";' })[0], /visor\.css: cita la URL absoluta/)
  assert.match(con({ css: '.a{background:url(/x.png)}' })[0], /visor\.css: cita la URL absoluta \/x\.png/)
})

test('index.html trae una sola vez la etiqueta del visor y la de la hoja', () => {
  assert.match(con({ indice: INDICE.replace(ETIQUETA_DE_LA_HOJA, '') })[0], /index\.html: trae 0 veces <link rel="stylesheet" href="\.\/visor\.css">/)
  assert.match(con({ indice: INDICE.replace(ETIQUETA_DEL_VISOR, ETIQUETA_DEL_VISOR + ETIQUETA_DEL_VISOR) })[0], /index\.html: trae 2 veces <script defer src="\.\/visor\.js"><\/script>/)
})
