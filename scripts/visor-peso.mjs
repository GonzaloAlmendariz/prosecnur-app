#!/usr/bin/env node
// Peso comprimido del visor publicado del tablero (ADR 0151 §11: tope de 300 kB).
//
// Suma lo que el navegador descarga para abrir un paquete: index.html, visor.js,
// visor.css y lo que haya en recursos-visor/, cada archivo comprimido con gzip
// (nivel 9). Los datos del tablero no cuentan: son del paquete, no del visor.
//
// Uso:
//   node scripts/visor-peso.mjs                 mide api/inst/visor
//   node scripts/visor-peso.mjs <carpeta>       mide otra carpeta
//   node scripts/visor-peso.mjs --tope 300      tope en kB (por defecto 300)
//
// Sale con 1 si el total pasa el tope, si falta visor.js o si la carpeta no existe.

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

function argumentos(argv) {
  let carpeta = path.join(RAIZ, 'api', 'inst', 'visor')
  let tope = 300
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
  if (total > tope * KB) {
    console.error(`El visor pesa ${(total / KB).toFixed(1)} kB comprimido y el tope es ${tope} kB.`)
    return 1
  }
  return 0
}

if (import.meta.url === `file://${process.argv[1]}`) process.exit(principal())
