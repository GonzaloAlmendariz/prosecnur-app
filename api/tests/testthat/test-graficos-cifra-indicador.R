# La cifra destacada de un indicador en una lámina (ADR 0153 §4 y §5; F3.1 de la reforma de indicadores): sale de
# indicadores_resumen(), con sus mínimos de publicación, y es la misma cifra que la ficha del indicador.

.ci_inst <- function(inds, calcs = list()) {
  names(inds) <- vapply(inds, `[[`, character(1), "id")
  list(indicadores_lamina = list(indicadores = inds, calculadas = calcs))
}

.ci_data <- function(n = 40) {
  set.seed(31)
  data.frame(edad = sample(18:60, n, replace = TRUE), sat = as.character(sample(1:5, n, replace = TRUE)),
             stringsAsFactors = FALSE)
}

test_that("la referencia a un indicador se reconoce con y sin base", {
  expect_true(.graficos_es_ref_indicador("ind:tec"))
  expect_true(.graficos_es_ref_indicador("estudiantes$ind:tec"))
  expect_false(.graficos_es_ref_indicador("estudiantes$edad"))
  expect_false(.graficos_es_ref_indicador("indice_x"))
  expect_false(.graficos_es_ref_indicador(NULL))
})

test_that("un promedio y un porcentaje salen de indicadores_resumen, con su unidad", {
  d <- .ci_data()
  prom <- list(id = "e", nombre = "Edad", tipo = "promedio", columna = "edad", unidad = "años")
  pct <- list(id = "s", nombre = "Satisfechos", tipo = "porcentaje", columna = "sat", codigos = list("4", "5"))
  inst <- .ci_inst(list(prom, pct))
  it <- .cifra_desde_indicador(d, inst, "base$ind:e")
  esperado <- indicadores_resumen(prom, d)$total
  expect_identical(it$valor, paste(.pulso_fmt_half_up(esperado$valor, 1L), "años"))
  expect_identical(it$rotulo, "Edad")
  expect_identical(it$base, esperado$n)
  it2 <- .cifra_desde_indicador(d, inst, "ind:s", list(rotulo = "están satisfechos"))
  # Sin decimales declarados, los de la ficha: 1, también en un porcentaje.
  expect_identical(it2$valor, paste0(.pulso_fmt_half_up(indicadores_resumen(pct, d)$total$valor, 1L), "%"))
  expect_identical(it2$rotulo, "están satisfechos")
})

test_that("con peso, la cifra es la ponderada del resumen y no la simple", {
  d <- .ci_data()
  d$peso <- ifelse(d$edad > 40, 3, 1)
  prom <- list(id = "e", nombre = "Edad", tipo = "promedio", columna = "edad", decimales = 2)
  it <- .cifra_desde_indicador(d, .ci_inst(list(prom)), "ind:e")
  expect_identical(it$valor, .pulso_fmt_half_up(stats::weighted.mean(d$edad, d$peso), 2L))
  expect_false(identical(it$valor, .pulso_fmt_half_up(mean(d$edad), 2L)))
})

test_that("de 5 a 29 casos dice la base y no la cifra; con menos de 5, que no se publica", {
  prom <- list(id = "e", nombre = "Edad", tipo = "promedio", columna = "edad")
  it <- .cifra_desde_indicador(.ci_data(12), .ci_inst(list(prom)), "ind:e")
  expect_identical(it$valor, "-")
  expect_match(it$detalle, "Base insuficiente: 12 casos")
  it2 <- .cifra_desde_indicador(.ci_data(3), .ci_inst(list(prom)), "ind:e")
  expect_identical(it2$valor, "-")
  expect_match(it2$detalle, "Menos de 5")
})

test_that("un indicador que ya no existe o una clasificación no dan cifra y lo dicen", {
  d <- .ci_data()
  expect_error(.cifra_desde_indicador(d, .ci_inst(list(list(id = "e", tipo = "promedio", columna = "edad"))), "ind:x"),
               "Indicador retirado")
  cl <- list(id = "c", nombre = "Nivel", tipo = "clasificacion", columna = "sat")
  expect_error(.cifra_desde_indicador(d, .ci_inst(list(cl)), "ind:c"), "clasificación")
})

test_that("la ruta de la lámina (.render_cifra) usa la cifra del indicador y no el cálculo de una pregunta", {
  data_sources <- list(base = .ci_data())
  instrument_sources <- list(base = .ci_inst(list(list(id = "e", nombre = "Edad", tipo = "promedio", columna = "edad", unidad = "años"))))
  el <- p_cifra("base$ind:e", modo = "media", rotulo = "Edad promedio")
  p <- .render_cifra(el)
  it <- attr(p, "pulso_cifra")
  expect_identical(it$valor, paste(.pulso_fmt_half_up(mean(data_sources$base$edad), 1L), "años"))
  expect_identical(it$rotulo, "Edad promedio")
})

test_that("en el recetario, la cifra de la lámina de un puntaje es la misma que la de su ficha", {
  path <- file.path(catalogo_recetario_dir(), "recetario_catalogo.pulso")
  skip_if_not(file.exists(path))
  sid <- suppressMessages(load_pulso(path))$session_id
  on.exit(try(session_delete(sid), silent = TRUE), add = TRUE)
  suppressMessages(indicadores_consultar(sid, "estudiantes"))   # la primera lectura migra Dimensiones, como en la app
  ficha <- suppressMessages(indicadores_resumen_servicio(sid, "estudiantes", "ind:tec"))
  src <- suppressMessages(.graficos_processing_sources(sid))
  expect_false(is.null(src$inst_sources$estudiantes$indicadores_lamina$indicadores$tec))
  it <- .cifra_desde_indicador(src$data_sources$estudiantes, src$inst_sources$estudiantes, "estudiantes$ind:tec")
  expect_identical(it$valor, .pulso_fmt_half_up(ficha$total$valor, as.integer(ficha$decimales %||% 1L)))
  expect_identical(it$base, ficha$total$n)
})

test_that("si los indicadores no se pudieron leer, la lámina dice esa causa y no que el indicador se retiró", {
  inst <- list(indicadores_lamina_error = "No se pudieron leer los indicadores del estudio: documento dañado")
  expect_error(.cifra_desde_indicador(.ci_data(), inst, "ind:e"), "documento dañado")
})

test_that("una cifra de un indicador de porcentaje no pide categoría (se cayó en la práctica de la capacitación)", {
  el <- p_cifra("estudiantes$ind:porcentaje_1", modo = "porcentaje")
  expect_identical(el$var, "estudiantes$ind:porcentaje_1")
  expect_error(p_cifra("estudiantes$p5", modo = "porcentaje"), "categoria")
})

test_that("un informe que cita indicadores migra Dimensiones antes de armar las fuentes, sin pasar por la ficha", {
  path <- file.path(catalogo_recetario_dir(), "recetario_catalogo.pulso")
  skip_if_not(file.exists(path))
  sid <- suppressMessages(load_pulso(path))$session_id
  on.exit(try(session_delete(sid), silent = TRUE), add = TRUE)
  expect_identical(.indicadores_leer(session_get(sid))$revision, 0L)
  src <- suppressMessages(.graficos_processing_sources(sid))
  expect_gte(.indicadores_leer(session_get(sid))$revision, 1L)
  expect_true(all(c("ind_tec", "ind_comp") %in% names(src$data_sources$estudiantes)))
  expect_false(is.null(src$inst_sources$estudiantes$indicadores_lamina$indicadores$tec))
})

test_that("un informe que no cita indicadores no migra al abrir Gráficos", {
  path <- file.path(catalogo_recetario_dir(), "recetario_catalogo.pulso")
  skip_if_not(file.exists(path))
  sid <- suppressMessages(load_pulso(path))$session_id
  on.exit(try(session_delete(sid), silent = TRUE), add = TRUE)
  cfg <- session_get(sid)$graficos_config
  cfg$plan$slides <- Filter(function(sl) !any(grepl("ind:", unlist(sl), fixed = TRUE)), cfg$plan$slides)
  .graficos_config_set(sid, cfg)
  suppressMessages(.graficos_processing_sources(sid))
  expect_identical(.indicadores_leer(session_get(sid))$revision, 0L)
})
