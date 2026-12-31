// scripts/suite-r.R decide si las pruebas de R de un PR quedan en verde: si dejara de ver un rojo, nadie lo notaría.
// Corre en el job que restaura la librería de R (necesita testthat), sobre archivos de prueba inventados.
import assert from 'node:assert/strict'
import { spawnSync } from 'node:child_process'
import { mkdtempSync, rmSync, writeFileSync } from 'node:fs'
import { tmpdir } from 'node:os'
import path from 'node:path'
import { test } from 'node:test'
import { fileURLToPath } from 'node:url'

const RAIZ = fileURLToPath(new URL('../..', import.meta.url))
const BIEN = 'test_that("uno", { expect_equal(1, 1); expect_true(TRUE) })\n'

function correr(archivos, ...args) {
  const carpeta = mkdtempSync(path.join(tmpdir(), 'suite-r-'))
  try {
    for (const [nombre, texto] of Object.entries(archivos)) writeFileSync(path.join(carpeta, `test-${nombre}.R`), texto)
    const r = spawnSync('Rscript', ['scripts/suite-r.R', '--paquete', 'ninguno', '--carpeta', carpeta, ...args], { cwd: RAIZ, encoding: 'utf8' })
    return { estado: r.status, salida: `${r.stdout}${r.stderr}` }
  } finally {
    rmSync(carpeta, { recursive: true, force: true })
  }
}

test('todo en verde sale con 0, y lo que mide tiempo corre al final', () => {
  const r = correr({ 'a-mide': 'test_that("t", { expect_lt(system.time(1)[["elapsed"]], 5) })\n', bien: BIEN, salta: 'test_that("s", skip("no hay red"))\n' }, '--procesos', '2')
  assert.equal(r.estado, 0, r.salida)
  assert.match(r.salida, /3 comprobaciones bien, 0 en rojo, 1 sin correr/)
  assert.match(r.salida, /3\/3 .* a-mide /)
  assert.match(r.salida, /no hay red/)
})

test('una falla, un error fuera de una prueba y un proceso que se corta salen en rojo, y el resto corre igual', () => {
  const r = correr({
    bien: BIEN,
    corta: 'test_that("c", { cat("antes de cortar\\n"); quit(status = 0) })\n',
    falla: 'test_that("f", { expect_equal(1, 2) })\n',
    suelto: 'stop("error suelto")\n',
    zeta: BIEN,
  }, '--procesos', '2')
  assert.equal(r.estado, 1, r.salida)
  assert.match(r.salida, /4 comprobaciones bien, 3 en rojo/)
  assert.match(r.salida, /test-falla\.R:1, "f"\nExpected 1 to equal 2/)
  assert.match(r.salida, /error suelto/)
  assert.match(r.salida, /test-corta\.R no terminó[\s\S]*antes de cortar/)
})

test('si los procesos se cortan todos, lo que quedó sin tomar también sale en rojo', () => {
  const corta = 'quit(status = 0)\n'
  const r = correr({ a: corta, b: corta, c: BIEN }, '--procesos', '2')
  assert.equal(r.estado, 1, r.salida)
  assert.match(r.salida, /Ningún proceso pudo empezar|test-c\.R no terminó/)
})

test('el proceso que pasa el margen de memoria se releva por otro, y no se pierde ningún archivo ni ningún rojo', () => {
  const anota = 'test_that("p", { cat(Sys.getpid(), "\\n", file = "procesos.txt", append = TRUE); expect_true(TRUE) })\n'
  const cuenta = 'test_that("c", { system.time(1); expect_length(unique(readLines("procesos.txt")), 4) })\n'
  const falla = 'test_that("f", { expect_equal(1, 2) })\n'
  // Con un margen negativo, cada proceso se cierra al terminar su primer archivo.
  const r = correr({ a: anota, b: anota, c: anota, d: anota, falla, 'z-cuenta': cuenta }, '--procesos', '2', '--margen-mb', '-1')
  assert.equal(r.estado, 1, r.salida)
  assert.match(r.salida, /6\/6 .* z-cuenta /)
  assert.match(r.salida, /5 comprobaciones bien, 1 en rojo/)
})

test('las partes cubren todos los archivos una sola vez, con los lentos repartidos', () => {
  const codigo = `source("scripts/suite-r.R")
    f <- sort(c(sprintf("test-%03d.R", 1:203), paste0("test-", LENTOS, ".R")))
    partes <- lapply(1:8, function(k) elegir(f, parte = paste0(k, "/8")))
    lentos <- vapply(partes, function(p) sum(nombre_corto(p) %in% LENTOS), integer(1))
    stopifnot(identical(sort(unlist(partes)), f), max(lentos) - min(lentos) <= 1L)`
  const r = spawnSync('Rscript', ['-e', codigo], { cwd: RAIZ, encoding: 'utf8' })
  assert.equal(r.status, 0, r.stderr)
})
