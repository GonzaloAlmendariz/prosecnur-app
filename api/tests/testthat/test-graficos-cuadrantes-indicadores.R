# Cuadrantes de indicadores en una lámina (ADR 0153 §4; F3.4 pieza 3 de la reforma de indicadores). Cada grupo del cruce
# es un punto con dos indicadores; sus cifras salen de indicadores_resumen() y solo entran los grupos que publican su
# cifra en los dos ejes.

source("setup-load-all.R")

.ci_inst <- function(inds, calcs = list()) {
  names(inds) <- vapply(inds, `[[`, character(1), "id")
  list(
    survey = data.frame(name = c("grupo", "sat"), type = c("select_one g", "select_one s"), list_name = c("g", "s"),
                        label = c("Grupo", "Satisfacción"), stringsAsFactors = FALSE),
    choices = data.frame(list_name = c(rep("g", 4), rep("s", 5)), name = c("1", "2", "3", "4", as.character(1:5)),
                         label = c("Uno", "Dos", "Tres", "Cuatro", "Muy baja", "Baja", "Media", "Alta", "Muy alta"),
                         stringsAsFactors = FALSE),
    orders_list = NULL,
    indicadores_lamina = list(indicadores = inds, calculadas = calcs, significancia = NULL))
}

.ci_data <- function() {
  set.seed(29)
  # Tres grupos con 40 casos y un cuarto con 12 (base insuficiente).
  g <- c(rep("1", 40), rep("2", 40), rep("3", 40), rep("4", 12))
  n <- length(g)
  data.frame(sat = as.character(sample(1:5, n, replace = TRUE)), imp = as.character(sample(1:5, n, replace = TRUE)),
             pt_a = round(stats::runif(n, 20, 95), 1), pt_b = round(stats::runif(n, 10, 90), 1), edad = sample(18:60, n, replace = TRUE),
             grupo = g, stringsAsFactors = FALSE)
}

.ci_pct <- list(id = "s", nombre = "Satisfechos", tipo = "porcentaje", columna = "sat", codigos = list("4", "5"))
.ci_pct2 <- list(id = "i", nombre = "Lo consideran importante", tipo = "porcentaje", columna = "imp", codigos = list("4", "5"))
.ci_pa <- list(id = "a", nombre = "Puntaje A", tipo = "puntaje", columna = "pt_a")
.ci_pb <- list(id = "b", nombre = "Puntaje B", tipo = "puntaje", columna = "pt_b")
.ci_idx <- list(id = "x", nombre = "Índice", tipo = "compuesto", columna = "pt_a",
                componentes = list(list(indicador = "a", peso = 1), list(indicador = "b", peso = 1)))
.ci_prom <- list(id = "e", nombre = "Edad", tipo = "promedio", columna = "edad", unidad = "años")
.ci_clas <- list(id = "c", nombre = "Nivel", tipo = "clasificacion", columna = "sat", niveles = list(list(codigo = "1")))
.ci_calcs <- list(a = list(regla = "puntaje", rango = list(0, 100)), b = list(regla = "puntaje", rango = list(0, 100)),
                  x = list(regla = "indice"))

.ci_render <- function(el, data, inst) {
  data_sources <- list(base = data)
  instrument_sources <- list(base = inst)
  .render_cuadrantes_indicadores(el)
}

test_that("cada grupo publicado en los dos indicadores es un punto con las cifras de indicadores_resumen", {
  d <- .ci_data()
  inst <- .ci_inst(list(.ci_pct, .ci_pct2))
  p <- .ci_render(p_cuadrantes_indicadores(c("base$ind:s", "base$ind:i"), cruce = "base$grupo"), d, inst)
  e <- attr(p, "pulso_espec")
  expect_identical(e$tipo, "cuadrantes")
  rx <- indicadores_resumen(.ci_pct, d, cruce = "grupo"); ry <- indicadores_resumen(.ci_pct2, d, cruce = "grupo")
  expect_identical(e$temas, c("Uno", "Dos", "Tres"))   # el grupo de 12 casos queda fuera
  expect_equal(e$x, vapply(rx$grupos[1:3], `[[`, 0, "valor"))
  expect_equal(e$y, vapply(ry$grupos[1:3], `[[`, 0, "valor"))
  # La lista del destacado escribe la cifra de la ficha (un decimal), no la del eje redondeada.
  expect_identical(e$cifra_x, vapply(rx$grupos[1:3], function(g) paste0(.pulso_fmt_half_up(g$valor, 1L), "%"), ""))
  # Por defecto las líneas cortan en el total de cada indicador y se rotulan así.
  expect_equal(c(e$cx, e$cy), c(rx$total$valor, ry$total$valor))
  expect_identical(e$rotulo_linea, "Total")
  expect_identical(c(e$eje_x, e$eje_y), c("Satisfechos", "Lo consideran importante"))
  expect_match(attr(p, "note_outside"), "Cuatro", fixed = TRUE)
  expect_match(attr(p, "note_outside"), "menos de 30 casos", fixed = TRUE)
  expect_true(.lam_compositor_aplica(p))
})

test_that("promedio y valor: las líneas cortan donde se pide y su rótulo lo dice", {
  d <- .ci_data()
  inst <- .ci_inst(list(.ci_pct, .ci_pct2))
  e <- attr(.ci_render(p_cuadrantes_indicadores(c("ind:s", "ind:i"), cruce = "grupo", linea = "promedio"), d, inst), "pulso_espec")
  expect_equal(c(e$cx, e$cy), c(mean(e$x), mean(e$y)))
  expect_identical(e$rotulo_linea, "Promedio")
  e2 <- attr(.ci_render(p_cuadrantes_indicadores(c("ind:s", "ind:i"), cruce = "grupo", linea = "valor", linea_x = 50, linea_y = 40,
                                                  nombres = list(arriba_izq = "Prioridad"), destacado = "ninguno"), d, inst), "pulso_espec")
  expect_equal(c(e2$cx, e2$cy), c(50, 40))
  expect_identical(e2$rotulo_linea, "Corte")
  expect_identical(e2$nombres$arriba_izq, "Prioridad")
  expect_identical(e2$destacado, "ninguno")
})

test_that("un puntaje de 0 a 100 y un índice de ellos van sin el signo de porcentaje", {
  d <- .ci_data()
  inst <- .ci_inst(list(.ci_pa, .ci_idx, .ci_pb), calcs = .ci_calcs)
  p <- .ci_render(p_cuadrantes_indicadores(c("ind:a", "ind:x"), cruce = "grupo", eje_x = "Eje A"), d, inst)
  e <- attr(p, "pulso_espec")
  expect_identical(c(e$unidad_x, e$unidad_y), c("", ""))
  expect_identical(e$eje_x, "Eje A")
  expect_identical(.cuadrantes_fmt(64, e$unidad_x), "64")
  expect_identical(.cuadrantes_fmt(64, "%"), "64%")
})

test_that("con peso, el punto lleva la cifra ponderada del resumen", {
  d <- .ci_data()
  d$peso <- ifelse(d$pt_b > 50, 3, 1)
  inst <- .ci_inst(list(.ci_pa, .ci_pb), calcs = .ci_calcs)
  e <- attr(.ci_render(p_cuadrantes_indicadores(c("ind:a", "ind:b"), cruce = "grupo"), d, inst), "pulso_espec")
  uno <- d$grupo == "1"
  expect_equal(e$x[1], stats::weighted.mean(d$pt_a[uno], d$peso[uno]))
  expect_false(isTRUE(all.equal(e$x[1], mean(d$pt_a[uno]))))
})

test_that("los rechazos dicen la causa", {
  d <- .ci_data()
  inst <- .ci_inst(list(.ci_pct, .ci_pct2, .ci_prom, .ci_clas, .ci_pa), calcs = .ci_calcs)
  expect_error(p_cuadrantes_indicadores("ind:s", cruce = "grupo"), "dos indicadores")
  expect_error(p_cuadrantes_indicadores(c("ind:s", "ind:i")), "cruce")
  expect_error(p_cuadrantes_indicadores(c("ind:s", "ind:i"), cruce = "grupo", linea = "valor"), "dónde corta")
  expect_error(p_cuadrantes_indicadores(c("ind:s", "ind:i"), cruce = "grupo", linea = "mediana"), "linea")
  expect_error(.ci_render(p_cuadrantes_indicadores(c("ind:s", "ind:e"), cruce = "grupo"), d, inst), "0 a 100")
  expect_error(.ci_render(p_cuadrantes_indicadores(c("ind:s", "ind:c"), cruce = "grupo"), d, inst), "clasificación")
  expect_error(.ci_render(p_cuadrantes_indicadores(c("ind:s", "ind:z"), cruce = "grupo"), d, inst), "Indicador retirado")
  expect_error(.ci_render(p_cuadrantes_indicadores(c("base$ind:s", "otra$ind:i"), cruce = "grupo"), d, inst), "misma base")
  # Ningún grupo con 30 casos en los dos ejes: la matriz quedaría sin puntos y lo dice.
  chica <- d[d$grupo == "4", ]
  expect_error(.ci_render(p_cuadrantes_indicadores(c("ind:s", "ind:i"), cruce = "grupo"), chica, inst), "30 casos")
})

test_that("la lámina de los cuadrantes sale nativa en el PPT del plan, con el rótulo de las líneas", {
  d <- .ci_data()
  inst <- .ci_inst(list(.ci_pct, .ci_pct2))
  out <- tempfile(fileext = ".pptx")
  plan <- p_plan(slides = list(p_slide_1_grafico(p_cuadrantes_indicadores(c("ind:s", "ind:i"), cruce = "grupo"), titulo = "Matriz")))
  suppressMessages(suppressWarnings(reporte_ppt_plan(data = d, instrumento = inst, plan = plan, path_ppt = out,
                                                     mensajes_progreso = FALSE)))
  expect_identical(.preview_partes(out)$partes[[1]]$estado, "nativa")
  x <- paste(readLines(unz(out, "ppt/slides/slide1.xml"), warn = FALSE), collapse = "")
  expect_match(x, ">Total ", fixed = TRUE)
})

test_that("en el recetario, los puntos por sexo son las cifras de indicadores_resumen_servicio", {
  path <- file.path(catalogo_recetario_dir(), "recetario_catalogo.pulso")
  skip_if_not(file.exists(path))
  sid <- suppressMessages(load_pulso(path))$session_id
  on.exit(try(session_delete(sid), silent = TRUE), add = TRUE)
  suppressMessages(indicadores_consultar(sid, "estudiantes"))
  src <- suppressMessages(.graficos_processing_sources(sid))
  data_sources <- src$data_sources
  instrument_sources <- src$inst_sources
  p <- .render_cuadrantes_indicadores(p_cuadrantes_indicadores(c("estudiantes$ind:tec", "estudiantes$ind:comp"), cruce = "estudiantes$ciclo"))
  e <- attr(p, "pulso_espec")
  fx <- suppressMessages(indicadores_resumen_servicio(sid, "estudiantes", "ind:tec", cruce = "ciclo"))
  fy <- suppressMessages(indicadores_resumen_servicio(sid, "estudiantes", "ind:comp", cruce = "ciclo"))
  ok <- vapply(seq_along(fx$grupos), function(i) identical(fx$grupos[[i]]$estado, "ok") && identical(fy$grupos[[i]]$estado, "ok"), TRUE)
  expect_equal(e$x, vapply(fx$grupos[ok], `[[`, 0, "valor"))
  expect_equal(e$y, vapply(fy$grupos[ok], `[[`, 0, "valor"))
  expect_equal(c(e$cx, e$cy), c(fx$total$valor, fy$total$valor))
  expect_identical(e$cifra_x, vapply(fx$grupos[ok], function(g) .pulso_fmt_half_up(g$valor, as.integer(fx$decimales %||% 1L)), ""))
})

test_that("sin nombres escritos, los cuadrantes se nombran con el nombre de cada eje", {
  d <- .ci_data()
  inst <- .ci_inst(list(.ci_pct, .ci_pct2))
  e <- attr(.ci_render(p_cuadrantes_indicadores(c("ind:s", "ind:i"), cruce = "grupo"), d, inst), "pulso_espec")
  expect_identical(e$nombres, list(arriba_izq = "Alto en Lo consideran importante", arriba_der = "Altos en ambos",
                                   abajo_izq = "Bajos en ambos", abajo_der = "Alto en Satisfechos"))
  # Con el eje renombrado, el cuadrante usa ese nombre; lo que el usuario escribe manda.
  e2 <- attr(.ci_render(p_cuadrantes_indicadores(c("ind:s", "ind:i"), cruce = "grupo", eje_y = "Importancia",
                                                  nombres = list(abajo_der = "Mantener")), d, inst), "pulso_espec")
  expect_identical(e2$nombres$arriba_izq, "Alto en Importancia")
  expect_identical(e2$nombres$abajo_der, "Mantener")
  # La matriz de preguntas conserva los nombres neutros.
  e3 <- attr(graficar_matriz_cuadrantes(data.frame(tema = c("A", "B"), x = c(20, 80), y = c(30, 70))), "pulso_espec")
  expect_identical(e3$nombres$arriba_izq, "Alto en el eje vertical")
})
