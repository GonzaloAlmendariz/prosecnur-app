#!/usr/bin/env node
// Peso comprimido del visor publicado del tablero (ADR 0151 §11 y su enmienda del
// 2026-11-25: tope de 400 kB; subió a 360 con la sala del gráfico en foco, a 380 con los gráficos de resumen, a 385
// con "Comparar por" del lector en el tablero publicado, a 400 para dejar margen, autorizado el 2026-11-27, y a 410 con
// los estilos y paletas de las láminas y los formatos del tablero, autorizado el 2026-12-17. A 415 el 2026-12-26, al
// restituir las animaciones que la poda de la hoja quitaba).
//
// Suma lo que el navegador descarga para abrir un paquete: index.html, visor.js,
// visor.css y lo que haya en recursos-visor/, cada archivo comprimido con gzip
// (nivel 9). Los datos del tablero no cuentan: son del paquete, no del visor.
//
// Uso:
//   node scripts/visor-peso.mjs                 mide api/inst/visor
//   node scripts/visor-peso.mjs <carpeta>       mide otra carpeta
//   node scripts/visor-peso.mjs --tope 415      tope en kB (por defecto 415)
//
// Comprueba además que el compilado se puede incrustar en el archivo HTML único
// (enmienda del ADR 0151, 2026-11-24; contrato, 2.2): ni visor.js ni visor.css
// traen `</script`, `</style` ni `<!--`; index.html trae una sola vez la etiqueta
// del visor y la de la hoja; la hoja no cita URL absolutas.
//
// Sale con 1 si el total pasa el tope, si falta visor.js, si la carpeta no existe
// o si el compilado no se puede incrustar.

import { existsSync, readFileSync, readdirSync, statSync } from 'node:fs'
import path from 'node:path'
import { fileURLToPath } from 'node:url'
import { gzipSync } from 'node:zlib'

const RAIZ = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..')
const KB = 1024

export function medirCarpeta(carpeta) {
  const archivos = []
  const recorrer = (dir) => {
    for (const e of readdirSync(dir, { withFileTypes: true })) {
      const completo = path.join(dir, e.name)
      if (e.isDirectory()) recorrer(completo)
      else if (!e.name.endsWith('.map')) archivos.push(completo)
    }
  }
  recorrer(carpeta)
  return archivos
    .map((f) => {
      const crudo = readFileSync(f)
      return { ruta: path.relative(carpeta, f).split(path.sep).join('/'), bytes: statSync(f).size, gzip: gzipSync(crudo, { level: 9 }).length }
    })
    .sort((a, b) => b.gzip - a.gzip)
}

export const ETIQUETA_DEL_VISOR = '<script defer src="./visor.js"></script>'
export const ETIQUETA_DE_LA_HOJA = '<link rel="stylesheet" href="./visor.css">'

/** Secuencias que cortan un `<script>` o un `<style>` en línea, sin distinguir mayúsculas. */
const CORTES = ['</script', '</style', '<!--']

function contar(texto, aguja) {
  let n = 0
  for (let i = texto.indexOf(aguja); i >= 0; i = texto.indexOf(aguja, i + aguja.length)) n += 1
  return n
}

/** Línea y columna (desde 1) de la posición `i` de `texto`. */
function lugar(texto, i) {
  const antes = texto.slice(0, i)
  const linea = antes.split('\n').length
  return `línea ${linea}, columna ${i - antes.lastIndexOf('\n')}`
}

/** URL absoluta: con esquema (`https:`, `file:`), de protocolo relativo (`//`) o desde la raíz (`/`). `data:` vale. */
function esAbsoluta(url) {
  const u = url.trim().replace(/^["']|["']$/g, '').trim()
  if (/^data:/i.test(u)) return false
  return /^(?:[a-z][a-z0-9+.-]*:|\/)/i.test(u)
}

/**
 * Problemas que impiden incrustar el compilado de `carpeta` en el archivo HTML único, cada uno con el archivo y su
 * lugar. Lista vacía si se puede.
 */
export function problemasParaIncrustar(carpeta) {
  const problemas = []
  const leer = (nombre) => {
    const f = path.join(carpeta, nombre)
    if (!existsSync(f)) {
      problemas.push(`${nombre}: no existe.`)
      return null
    }
    return readFileSync(f, 'utf8')
  }
  for (const nombre of ['visor.js', 'visor.css']) {
    const texto = leer(nombre)
    if (texto === null) continue
    const bajo = texto.toLowerCase()
    for (const corte of CORTES) {
      const i = bajo.indexOf(corte)
      if (i >= 0) problemas.push(`${nombre}: trae "${corte}" (${contar(bajo, corte)} veces; la primera en ${lugar(texto, i)}: ${JSON.stringify(texto.slice(Math.max(0, i - 40), i + 40))}).`)
    }
  }
  const hoja = existsSync(path.join(carpeta, 'visor.css')) ? readFileSync(path.join(carpeta, 'visor.css'), 'utf8') : ''
  for (const m of hoja.matchAll(/url\(\s*([^)]*)\)|@import\s+(["'][^"']*["'])/gi)) {
    const url = m[1] ?? m[2]
    if (esAbsoluta(url)) problemas.push(`visor.css: cita la URL absoluta ${url.trim()} en ${lugar(hoja, m.index)}.`)
  }
  const indice = leer('index.html')
  if (indice !== null) {
    for (const etiqueta of [ETIQUETA_DEL_VISOR, ETIQUETA_DE_LA_HOJA]) {
      const n = contar(indice, etiqueta)
      if (n !== 1) problemas.push(`index.html: trae ${n} veces ${etiqueta} y tiene que traerla una sola vez.`)
    }
  }
  return problemas
}

function argumentos(argv) {
  let carpeta = path.join(RAIZ, 'api', 'inst', 'visor')
  let tope = 415
  for (let i = 0; i < argv.length; i += 1) {
    if (argv[i] === '--tope') tope = Number(argv[++i])
    else carpeta = path.resolve(argv[i])
  }
  return { carpeta, tope }
}

function principal() {
  const { carpeta, tope } = argumentos(process.argv.slice(2))
  if (!Number.isFinite(tope) || tope <= 0) {
    console.error('El tope tiene que ser un número de kB mayor que cero.')
    return 1
  }
  if (!existsSync(carpeta)) {
    console.error(`No existe ${carpeta}. Compila antes con: pnpm -C frontend run build:visor`)
    return 1
  }
  const filas = medirCarpeta(carpeta)
  if (!filas.some((f) => f.ruta === 'visor.js')) {
    console.error(`${carpeta} no tiene visor.js.`)
    return 1
  }
  const total = filas.reduce((s, f) => s + f.gzip, 0)
  const crudo = filas.reduce((s, f) => s + f.bytes, 0)
  for (const f of filas) console.log(`${(f.gzip / KB).toFixed(1).padStart(8)} kB gzip  ${(f.bytes / KB).toFixed(1).padStart(8)} kB  ${f.ruta}`)
  console.log(`${(total / KB).toFixed(1).padStart(8)} kB gzip  ${(crudo / KB).toFixed(1).padStart(8)} kB  total (tope ${tope} kB comprimido)`)
  let codigo = 0
  if (total > tope * KB) {
    console.error(`El visor pesa ${(total / KB).toFixed(1)} kB comprimido y el tope es ${tope} kB.`)
    codigo = 1
  }
  const problemas = problemasParaIncrustar(carpeta)
  if (problemas.length) {
    console.error('El visor no se puede incrustar en el archivo HTML único:')
    for (const p of problemas) console.error(`  ${p}`)
    codigo = 1
  } else console.log('Se puede incrustar en el archivo HTML único.')
  return codigo
}

if (import.meta.url === `file://${process.argv[1]}`) process.exit(principal())
