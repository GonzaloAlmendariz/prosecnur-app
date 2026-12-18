# Rótulo de una base sin nombre puesto (dashboard_tablero_bases_rotulo.R; decisión D6).
#
# Lo que fija este archivo (R16): en un estudio con una hija de repeticiones ninguna
# base se rotula "Base" a secas; la hija lleva el rótulo de su grupo repetido y la base
# interna "default" es "Base principal". El rótulo que el analista puso manda siempre.

source("setup-load-all.R")

.tbr_sesion <- function(bases, ...) list(estudio = list(bases = bases), ...)

.TBR_DOS <- list(default = list(nombre = "default"),
                 datos_crianza = list(nombre = "datos_crianza", parent_base = "default", repeat_group = "datos_crianza",
                                      source_kind = "xlsx_repeat"))

test_that("con una hija de repeticiones, la madre es 'Base principal' y la hija lleva el nombre de su grupo", {
  s <- .tbr_sesion(.TBR_DOS)
  doc <- list(bases = list(predeterminada = NULL, rotulos = list()))
  expect_identical(.tablero_rotulo_base(s, doc, "default"), list(rotulo = "Base principal", origen = "nombre"))
  expect_identical(.tablero_rotulo_base(s, doc, "datos_crianza"), list(rotulo = "Datos crianza", origen = "nombre"))
  # Ninguna de las dos queda con el rótulo genérico.
  expect_false(any(vapply(names(.TBR_DOS), function(b) .tablero_rotulo_base(s, doc, b)$rotulo, "") == "Base"))
})

test_that("la hija toma el rótulo de su grupo repetido del instrumento si la sesión lo tiene", {
  sv <- data.frame(type = c("text", "begin repeat", "select_one sexo", "end repeat"),
                   name = c("nombre", "datos_crianza", "sexo_hijo", ""),
                   `label::Español (es)` = c("Nombre", "Hijos e hijas a su cargo", "Sexo", ""),
                   check.names = FALSE, stringsAsFactors = FALSE)
  s <- .tbr_sesion(.TBR_DOS, analitica_rp_inst_sources = list(default = list(survey = sv)))
  expect_identical(.tablero_rotulo_base(s, list(), "datos_crianza")$rotulo, "Hijos e hijas a su cargo")
})

test_that("con una sola base, 'default' sigue siendo 'Base'; el rótulo del tablero, de Gráficos o de Carga mandan", {
  expect_identical(.tablero_rotulo_base(.tbr_sesion(list(default = list())), list(), "default")$rotulo, "Base")
  s <- .tbr_sesion(.TBR_DOS)
  doc <- list(bases = list(predeterminada = "default", rotulos = list(default = "Estudiantes")))
  expect_identical(.tablero_rotulo_base(s, doc, "default"), list(rotulo = "Estudiantes", origen = "tablero"))
  s$estudio$bases$datos_crianza$source_alias <- "Crianza"
  expect_identical(.tablero_rotulo_base(s, list(), "datos_crianza"), list(rotulo = "Crianza", origen = "carga"))
  # Otra base sin nombre: su nombre en formato título, como antes.
  expect_identical(.tablero_rotulo_base(.tbr_sesion(list(a = list(), mi_base = list())), list(), "mi_base")$rotulo, "Mi Base")
})

test_that("en un estudio real con hija, el rótulo de cada base la distingue (acnur_pdm)", {
  ruta <- system.file("reference_projects", "acnur_pdm", "acnur_pdm.pulso", package = "prosecnurapp")
  if (!nzchar(ruta)) ruta <- testthat::test_path("..", "..", "inst", "reference_projects", "acnur_pdm", "acnur_pdm.pulso")
  testthat::skip_if_not(file.exists(ruta), "sin el proyecto acnur_pdm")
  copia <- withr::local_tempdir()
  file.copy(ruta, file.path(copia, "ref.pulso"))
  ld <- suppressMessages(load_pulso(file.path(copia, "ref.pulso")))
  withr::defer({ .tablero_cache_invalidar(ld$session_id); session_delete(ld$session_id) })
  r <- .tablero_fuente_respuesta(ld$session_id)
  rotulos <- vapply(r$bases_estudio, `[[`, "", "rotulo")
  expect_gte(length(rotulos), 2L)
  expect_false(anyDuplicated(rotulos) > 0L)
  expect_false("Base" %in% rotulos)
})

test_that("una base nombrada con su propia escritura conserva sus minúsculas en el rótulo", {
  s <- .tbr_sesion(list(a = list(), Estudiantes_de_posgrado_CENTRUM = list()))
  expect_identical(.tablero_rotulo_base(s, list(), "Estudiantes_de_posgrado_CENTRUM")$rotulo, "Estudiantes de posgrado CENTRUM")
  expect_identical(.tablero_rotulo_desde_nombre("mi_base"), "Mi Base")
})
