# El rótulo de un grupo del cruce es el de la misma opción en las frecuencias (dashboard_tablero_resolver.R,
# `.tablero_medida_cruce`; QA desde el disco del 2026-11-25, defecto 7).
#
# El código 3 de E2_sex en acnur_acg se llama "Otro" en el instrumento. Las frecuencias lo escriben "Otros" con la regla
# de Frecuencias (`.freq_clean_other_label_es`, etiqueta_otros.R); los grupos del cruce salían de la tabla de Cruces con
# el rótulo del instrumento. La misma categoría no puede salir con dos nombres.

source("setup-load-all.R")

.trg_abrir <- function(slug = "acnur_acg", envir = parent.frame()) {
  pulso <- system.file("reference_projects", slug, paste0(slug, ".pulso"), package = "prosecnurapp")
  if (!nzchar(pulso)) pulso <- testthat::test_path("..", "..", "inst", "reference_projects", slug, paste0(slug, ".pulso"))
  testthat::skip_if_not(file.exists(pulso), paste("sin el proyecto", slug))
  copia <- withr::local_tempdir(.local_envir = envir)
  file.copy(pulso, file.path(copia, "ref.pulso"))
  ld <- suppressMessages(load_pulso(file.path(copia, "ref.pulso")))
  withr::defer(session_delete(ld$session_id), envir = envir)
  ld$session_id
}

test_that("los grupos del cruce llevan el rótulo de las frecuencias de su pregunta (acnur_acg, E2_sex código 3)", {
  sid <- .trg_abrir()
  fuente <- .tablero_fuente(sid)
  fuente$proteccion <- "aviso"
  fr <- .tablero_resolver_consulta(fuente, list(medida = "frecuencia", variables = list("E2_sex")))
  rotulo_fr <- stats::setNames(vapply(fr$celdas, `[[`, "", "etiqueta"), vapply(fr$celdas, `[[`, "", "codigo"))
  expect_identical(rotulo_fr[["3"]], "Otros")
  cr <- .tablero_resolver_consulta(fuente, list(medida = "cruce", variables = list("A7_trust"), cruce = "E2_sex"))
  seg <- unique(vapply(cr$celdas, function(c) paste(c$segmento_codigo, c$segmento_etiqueta, sep = "\001"), ""))
  rotulo_cr <- stats::setNames(sub(".*\001", "", seg), sub("\001.*", "", seg))
  expect_identical(rotulo_cr[names(rotulo_fr)], rotulo_fr)
  # Con un filtro del lector (las columnas salen del cruce sin filtro), el mismo rótulo.
  cf <- .tablero_resolver_consulta(fuente, list(medida = "cruce", variables = list("A7_trust"), cruce = "E2_sex"),
                                   corte = list(list(variable = "M3_edu", codigo = "3")))
  expect_true("Otros" %in% vapply(cf$celdas, `[[`, "", "segmento_etiqueta"))
  expect_false("Otro" %in% vapply(cf$celdas, `[[`, "", "segmento_etiqueta"))
})

test_that("las filas del cruce también llevan el rótulo de las frecuencias (acnur_acg, E2_sex por M3_edu)", {
  sid <- .trg_abrir()
  fuente <- .tablero_fuente(sid)
  fuente$proteccion <- "aviso"
  cr <- .tablero_resolver_consulta(fuente, list(medida = "cruce", variables = list("E2_sex"), cruce = "M3_edu"))
  filas <- unique(vapply(cr$celdas, function(c) paste(c$codigo, c$etiqueta, sep = "\001"), ""))
  rotulo <- stats::setNames(sub(".*\001", "", filas), sub("\001.*", "", filas))
  expect_identical(rotulo[["3"]], "Otros")
})
