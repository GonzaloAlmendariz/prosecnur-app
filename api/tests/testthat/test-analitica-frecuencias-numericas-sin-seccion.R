# Una variable marcada "Con resumen numérico" que no está en ninguna sección guardada sale igual en Frecuencias
# (indicadores creados después de guardar las secciones; hallazgo de la práctica de la capacitación).

source("setup-load-all.R")

test_that("la numérica declarada fuera de toda sección va al final de la última", {
  inst <- list(survey = data.frame(type = c("integer", "decimal", "select_one s"), name = c("edad", "ind_x", "sexo"),
                                   label = c("Edad", "Gestión", "Sexo"), stringsAsFactors = FALSE),
               choices = data.frame(list_name = "s", name = "1", label = "Mujer", stringsAsFactors = FALSE))
  secs <- list(General = c("sexo", "edad"))
  out <- .analitica_append_numericas_sin_seccion(secs, inst, c("edad", "ind_x"), character(0), c("sexo", "edad", "ind_x"))
  expect_identical(out$General, c("sexo", "edad", "ind_x"))
  # Excluida, sin columna en la base o no declarada: no se agrega.
  expect_identical(.analitica_append_numericas_sin_seccion(secs, inst, c("edad", "ind_x"), "ind_x", c("sexo", "edad", "ind_x")), secs)
  expect_identical(.analitica_append_numericas_sin_seccion(secs, inst, c("edad", "ind_x"), character(0), c("sexo", "edad")), secs)
  expect_identical(.analitica_append_numericas_sin_seccion(secs, inst, "edad", character(0), c("sexo", "edad", "ind_x")), secs)
})

test_that("en el recetario, un indicador marcado con resumen numérico sale aunque las secciones guardadas no lo listen", {
  pulso <- testthat::test_path("..", "..", "inst", "recetario_catalogo", "recetario_catalogo.pulso")
  testthat::skip_if_not(file.exists(pulso))
  copia <- withr::local_tempdir()
  file.copy(pulso, file.path(copia, "r.pulso"))
  sid <- suppressMessages(load_pulso(file.path(copia, "r.pulso")))$session_id
  withr::defer(session_delete(sid))
  invisible(indicadores_consultar(sid, "estudiantes"))   # materializa las calculadas de los indicadores
  f <- .frecuencias_preview_fuentes(sid)
  cfg <- .analitica_config_get(sid)
  cfg$secciones <- list(list(id = "general", nombre = "General", orden = 1L,
                             variables = as.list(setdiff(f$inst$survey$name[!grepl("^ind_", f$inst$survey$name)], NA))))
  cfg$frecuencias$numericas_override <- list("edad", "ind_tec")
  .analitica_config_set(sid, cfg)
  v <- vapply(analitica_frecuencias_preview(sid, limite = 500L)$tablas, function(t) t$variable, character(1))
  expect_true("ind_tec" %in% v)
  expect_false("ind_fin" %in% v)
})
