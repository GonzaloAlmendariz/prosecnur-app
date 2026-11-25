# Rótulo de cada parte de una escala, batería o fila de cifras (dashboard_tablero_resolver_partes.R; hallazgos R3 y
# R4 de la prueba con un estudio real del 2026-11-24).
#
# La app rotulaba las partes con el código de la variable porque el resultado no traía el texto de cada una. Lo que
# fija este archivo, sobre acnur_acg:
#   1. Cada parte de varias preguntas trae `etiqueta`, el texto de su pregunta en el instrumento (el mismo que GET
#      /fuente publica en `variables[].etiqueta`), y no trae `etiqueta_opcion`.
#   2. Un ítem de la fila de cifras trae la `etiqueta` de su pregunta y, si elige una opción, `etiqueta_opcion` con
#      el rótulo de esa opción (o el de la agrupación con ese id); el conteo de casos no trae ninguna.
#   3. Si el instrumento no tiene el texto, el campo no va (no se manda el código en su lugar).
#   4. Las dos claves pasan la lista cerrada del paquete.

source("setup-load-all.R")

.tpr_abrir <- function(slug = "acnur_acg", envir = parent.frame()) {
  ruta <- system.file("reference_projects", slug, paste0(slug, ".pulso"), package = "prosecnurapp")
  if (!nzchar(ruta)) ruta <- testthat::test_path("..", "..", "inst", "reference_projects", slug, paste0(slug, ".pulso"))
  testthat::skip_if_not(file.exists(ruta), paste("sin el proyecto", slug))
  copia <- withr::local_tempdir(.local_envir = envir)
  file.copy(ruta, file.path(copia, "ref.pulso"))
  ld <- suppressMessages(load_pulso(file.path(copia, "ref.pulso")))
  withr::defer({ .tablero_cache_invalidar(ld$session_id); session_delete(ld$session_id) }, envir = envir)
  ld$session_id
}

.tpr_texto <- function(f, var) as.character(f$survey$label)[match(var, as.character(f$survey$name))]

test_that("cada parte de varias preguntas trae el texto de su pregunta (acnur_acg)", {
  sid <- .tpr_abrir()
  f <- .tablero_fuente(sid)
  r <- .tablero_resolver_consulta(f, list(medida = "frecuencia", variables = list("A1_leg", "A7_trust")))
  expect_identical(vapply(r$partes, `[[`, "", "clave"), c("A1_leg", "A7_trust"))
  for (p in r$partes) {
    expect_identical(p$etiqueta, trimws(.tpr_texto(f, p$clave)), info = p$clave)
    expect_false(identical(p$etiqueta, p$clave))
    expect_null(p$etiqueta_opcion)
  }
  # Es el mismo texto que la fuente publica para el editor.
  resumen <- .tablero_fuente_resumen(f)
  et <- Find(function(v) identical(v$variable, "A7_trust"), resumen$variables)$etiqueta
  expect_identical(r$partes[[2]]$etiqueta, trimws(et))
  expect_identical(names(r$partes[[1]]), c("clave", "etiqueta", "resultado"))
})

test_that("un ítem de la fila de cifras trae su pregunta y su opción; el conteo, ninguna (acnur_acg)", {
  sid <- .tpr_abrir()
  f <- .tablero_fuente(sid)
  ag <- list(A1_leg = list(list(id = "g_acuerdo", etiqueta = "De acuerdo o muy de acuerdo", codigos = list("4", "5"))))
  r <- .tablero_resolver_consulta(f, list(medida = "frecuencia", items = list(
    list(id = "i_op", medida = "frecuencia", variables = list("A1_leg"), codigo = "4"),
    list(id = "i_grupo", medida = "frecuencia", variables = list("A1_leg"), codigo = "g_acuerdo"),
    list(id = "i_media", medida = "media", variables = list("E1_age")),
    list(id = "i_casos", medida = "conteo", variables = list()))), agrupaciones = ag)
  por <- stats::setNames(r$partes, vapply(r$partes, `[[`, "", "clave"))
  entrada <- .freq_orders_entry(f$orders_list, "A1_leg")
  expect_identical(por$i_op$etiqueta, trimws(.tpr_texto(f, "A1_leg")))
  expect_identical(por$i_op$etiqueta_opcion, trimws(as.character(entrada$labels)[match("4", as.character(entrada$names))]))
  expect_identical(por$i_grupo$etiqueta_opcion, "De acuerdo o muy de acuerdo")
  expect_identical(por$i_media$etiqueta, trimws(.tpr_texto(f, "E1_age")))
  expect_null(por$i_media$etiqueta_opcion)
  expect_null(por$i_casos$etiqueta)
  expect_null(por$i_casos$etiqueta_opcion)
  expect_identical(names(por$i_casos), c("clave", "resultado"))
})

test_that("sin texto en el instrumento la parte no trae etiqueta; no se manda el código en su lugar (acnur_acg)", {
  sid <- .tpr_abrir()
  f <- .tablero_fuente(sid)
  f$survey$label[match("A7_trust", as.character(f$survey$name))] <- NA
  r <- .tablero_resolver_consulta(f, list(medida = "frecuencia", variables = list("A1_leg", "A7_trust")))
  expect_null(r$partes[[2]]$etiqueta)
  expect_false(is.null(r$partes[[1]]$etiqueta))
})

test_that("las claves de los rótulos de las partes pasan la lista cerrada del paquete", {
  expect_true(all(c("etiqueta", "etiqueta_opcion", "clave", "partes") %in% TABLERO_PAQUETE_CLAVES))
})
