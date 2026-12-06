# Tabla de indicadores en una lámina (ADR 0153 §4; F3.4 pieza 2 de la reforma de indicadores). Fila por indicador,
# columnas Total y grupos del cruce; cada cifra y cada letra salen de indicadores_resumen(), con sus mínimos de
# publicación y la regla de significancia de Analítica.

source("setup-load-all.R")

.ti_inst <- function(inds, calcs = list(), significancia = NULL, orden_grupo = c("1", "2", "3")) {
  names(inds) <- vapply(inds, `[[`, character(1), "id")
  rot <- c("1" = "Uno", "2" = "Dos", "3" = "Tres", "4" = "Cuatro", "5" = "Cinco", "6" = "Seis")
  list(
    survey = data.frame(name = c("grupo", "sat"), type = c("select_one g", "select_one s"), list_name = c("g", "s"),
                        label = c("Grupo", "Satisfacción"), stringsAsFactors = FALSE),
    choices = data.frame(list_name = c(rep("g", length(orden_grupo)), rep("s", 5)), name = c(orden_grupo, as.character(1:5)),
                         label = c(unname(rot[orden_grupo]), "Muy baja", "Baja", "Media", "Alta", "Muy alta"),
                         stringsAsFactors = FALSE),
    orders_list = NULL,
    indicadores_lamina = list(indicadores = inds, calculadas = calcs, significancia = significancia))
}

.ti_data <- function(n = 102) {
  set.seed(71)
  # Grupos 1 y 2 grandes (comparables), grupo 3 con 12 casos (base insuficiente).
  g <- c(rep("1", 45), rep("2", n - 57), rep("3", 12))
  edad <- c(sample(18:30, 45, replace = TRUE), sample(35:60, n - 57, replace = TRUE), sample(18:60, 12, replace = TRUE))
  data.frame(edad = edad, horas = sample(1:40, n, replace = TRUE), sat = as.character(sample(1:5, n, replace = TRUE)),
             grupo = g, stringsAsFactors = FALSE)
}

.ti_prom <- list(id = "e", nombre = "Edad", tipo = "promedio", columna = "edad", unidad = "años")
.ti_pct <- list(id = "s", nombre = "Satisfechos", tipo = "porcentaje", columna = "sat", codigos = list("4", "5"))
.ti_neto <- list(id = "n", nombre = "Saldo", tipo = "neto", columna = "sat", positivos = list("4", "5"), negativos = list("1", "2"))
.ti_clas <- list(id = "c", nombre = "Nivel", tipo = "clasificacion", columna = "sat",
                 niveles = list(list(codigo = "1", etiqueta = "Bajo"), list(codigo = "3", etiqueta = "Alto")))

.ti_render <- function(el, data, inst) {
  data_sources <- list(base = data)
  instrument_sources <- list(base = inst)
  .render_tabla_indicadores(el)
}

.ti_fmt <- function(celda, unidad = "", dec = 1L, neto = FALSE) {
  txt <- .pulso_fmt_half_up(celda$valor, dec)
  if (neto && celda$valor > 0) txt <- paste0("+", txt)
  if (identical(unidad, "%")) paste0(txt, "%") else trimws(paste(txt, unidad))
}

test_that("sin cruce: una fila por indicador y la columna Total, con la cifra de indicadores_resumen y su unidad", {
  d <- .ti_data()
  inst <- .ti_inst(list(.ti_prom, .ti_pct, .ti_neto))
  p <- .ti_render(p_tabla_indicadores(c("base$ind:e", "base$ind:s", "base$ind:n")), d, inst)
  e <- attr(p, "pulso_espec")
  expect_identical(e$tipo, "tabla")
  expect_identical(e$version, "tabla/1")
  expect_identical(e$encabezado, "Indicador")
  expect_identical(e$ejes, c("Edad", "Satisfechos", "Saldo"))
  expect_identical(e$grupos, "Total")
  esperado <- c(.ti_fmt(indicadores_resumen(.ti_prom, d)$total, "años"),
                .ti_fmt(indicadores_resumen(.ti_pct, d)$total, "%"),
                .ti_fmt(indicadores_resumen(.ti_neto, d)$total, "puntos", neto = TRUE))
  expect_identical(unname(e$cifras[, "Total"]), esperado)
  expect_true(.lam_compositor_aplica(p))
})

test_that("con peso, la celda lleva la cifra ponderada del resumen y no la simple", {
  d <- .ti_data()
  d$peso <- ifelse(d$horas > 20, 3, 1)
  inst <- .ti_inst(list(.ti_prom))
  e <- attr(.ti_render(p_tabla_indicadores("ind:e", decimales = 2), d, inst), "pulso_espec")
  expect_identical(e$cifras[1, "Total"], paste(.pulso_fmt_half_up(stats::weighted.mean(d$edad, d$peso), 2L), "años"))
  expect_false(identical(e$cifras[1, "Total"], paste(.pulso_fmt_half_up(mean(d$edad), 2L), "años")))
})

test_that("con cruce: columnas en el orden del instrumento con su letra, letras en las celdas publicadas y nunca en Total", {
  d <- .ti_data()
  inst <- .ti_inst(list(.ti_prom, .ti_pct), orden_grupo = c("2", "1", "3"))
  p <- .ti_render(p_tabla_indicadores(c("ind:e", "ind:s"), cruce = "base$grupo"), d, inst)
  e <- attr(p, "pulso_espec")
  r <- indicadores_resumen(.ti_prom, d, cruce = "grupo")
  expect_true(r$letras)
  # Las letras son las del resumen (por código: 1 = A, 2 = B, 3 = C); la columna lleva su letra aunque cambie de lugar.
  expect_identical(e$grupos, c("Total", "Dos (B)", "Uno (A)", "Tres (C)"))
  g1 <- r$grupos[[1]]; g2 <- r$grupos[[2]]
  con_letras <- function(celda) trimws(paste(.ti_fmt(celda, "años"), celda$letras))
  expect_identical(e$cifras[1, "Uno (A)"], con_letras(g1))
  expect_identical(e$cifras[1, "Dos (B)"], con_letras(g2))
  expect_true(nzchar(g2$letras))   # la edad del grupo 2 es mayor: la prueba lo marca
  expect_identical(e$cifras[1, "Total"], .ti_fmt(r$total, "años"))
  expect_identical(r$grupos[[3]]$estado, "insuf")
  expect_identical(e$cifras[1, "Tres (C)"], "12 casos")
  nota <- attr(p, "note_outside")
  expect_match(nota, "Las letras comparan", fixed = TRUE)
  expect_match(nota, "5 a 29 casos", fixed = TRUE)
  expect_false(grepl("Desviación estándar", nota, fixed = TRUE))   # la tabla no muestra la desviación
  expect_false(grepl("\".b\"", nota, fixed = TRUE))   # la marca de Cruces no se escribe: la celda dice su base
  expect_true(.lam_compositor_aplica(p))
})

test_that("sin significancia: ni letras en las columnas ni en las celdas, ni la nota de la prueba", {
  d <- .ti_data()
  inst <- .ti_inst(list(.ti_prom))
  p <- .ti_render(p_tabla_indicadores("ind:e", cruce = "grupo", mostrar_significancia = FALSE, encabezado = "Promedio"), d, inst)
  e <- attr(p, "pulso_espec")
  r <- indicadores_resumen(.ti_prom, d, cruce = "grupo")
  expect_identical(e$grupos, c("Total", "Uno", "Dos", "Tres"))
  expect_identical(e$encabezado, "Promedio")
  expect_identical(e$cifras[1, "Dos"], .ti_fmt(r$grupos[[2]], "años"))
  expect_false(grepl("letras", attr(p, "note_outside") %||% "", fixed = TRUE))
})

test_that("con menos de 5 casos la celda queda vacía y el código sin rótulo en el instrumento no se descarta", {
  d <- .ti_data()
  d$grupo[1:3] <- "9"
  inst <- .ti_inst(list(.ti_prom))
  p <- suppressMessages(.ti_render(p_tabla_indicadores("ind:e", cruce = "grupo", mostrar_significancia = FALSE), d, inst))
  e <- attr(p, "pulso_espec")
  expect_true("9" %in% e$grupos)
  expect_identical(e$cifras[1, "9"], "")
  expect_match(attr(p, "note_outside"), "menos de 5", fixed = TRUE)
})

test_that("con más de cinco grupos va por la ruta anterior con la tabla nativa", {
  d <- .ti_data(240)
  d$grupo <- rep(as.character(1:6), length.out = nrow(d))
  inst <- .ti_inst(list(.ti_prom), orden_grupo = as.character(1:6))
  p <- .ti_render(p_tabla_indicadores("ind:e", cruce = "grupo"), d, inst)
  expect_length(attr(p, "pulso_espec")$grupos, 7L)
  expect_false(.lam_compositor_aplica(p))
  expect_true(.tabla_nativa_procede(p))
  t <- .tabla_nativa_de(p)$tabla
  expect_identical(names(t), c("Indicador", attr(p, "pulso_espec")$grupos))
  expect_gt(.tabla_nativa_de(p)$estilo$ancho_in, 10)   # ocupa el ancho de la lámina, no el mínimo de su contenido
  expect_identical(t[[2]], unname(attr(p, "pulso_espec")$cifras[, 1]))
})

test_that("los rechazos dicen qué usar", {
  d <- .ti_data()
  inst <- .ti_inst(list(.ti_prom, .ti_clas))
  expect_error(.ti_render(p_tabla_indicadores(c("ind:e", "ind:c")), d, inst), "barras de indicadores")
  expect_error(.ti_render(p_tabla_indicadores(c("base$ind:e", "otra$ind:e")), d, inst), "misma base")
  expect_error(.ti_render(p_tabla_indicadores(c("ind:e", "base$edad")), d, inst), "indicador")
  expect_error(.ti_render(p_tabla_indicadores("ind:x"), d, inst), "Indicador retirado")
  expect_error(p_tabla_indicadores(character(0)), "indicador")
  expect_error(p_tabla_indicadores("ind:e", decimales = -1), "decimales")
  expect_error(p_tabla_indicadores("ind:e", mostrar_significancia = "quizá"), "mostrar_significancia")
})

test_that("el rótulo de base de la tabla dice la n de sus indicadores sin aviso", {
  d <- .ti_data()
  inst <- .ti_inst(list(.ti_prom))
  data_sources <- list(estudiantes = d)
  instrument_sources <- list(estudiantes = inst)
  el <- p_tabla_indicadores("ind:e", cruce = "grupo")
  expect_true(.graficos_elemento_cita_indicador(el))
  expect_no_warning(cap <- .plan_base_caption_segura(function(el, ...) stop("no debe llamarse"), el))
  expect_identical(cap, "Base: 102 estudiantes")
})

test_that("la lámina de la tabla sale nativa en el PPT del plan", {
  d <- .ti_data()
  inst <- .ti_inst(list(.ti_prom, .ti_pct))
  out <- tempfile(fileext = ".pptx")
  plan <- p_plan(slides = list(p_slide_1_grafico(p_tabla_indicadores(c("ind:e", "ind:s"), cruce = "grupo"), titulo = "Indicadores")))
  suppressMessages(suppressWarnings(reporte_ppt_plan(data = d, instrumento = inst, plan = plan, path_ppt = out,
                                                     mensajes_progreso = FALSE)))
  expect_identical(.preview_partes(out)$partes[[1]]$estado, "nativa")
})

test_that("en el recetario, la tabla por ciclo lleva las cifras y letras de indicadores_resumen_servicio", {
  path <- file.path(catalogo_recetario_dir(), "recetario_catalogo.pulso")
  skip_if_not(file.exists(path))
  sid <- suppressMessages(load_pulso(path))$session_id
  on.exit(try(session_delete(sid), silent = TRUE), add = TRUE)
  suppressMessages(indicadores_consultar(sid, "estudiantes"))
  src <- suppressMessages(.graficos_processing_sources(sid))
  data_sources <- src$data_sources
  instrument_sources <- src$inst_sources
  ids <- c("tec", "fin", "neg", "comp")
  p <- .render_tabla_indicadores(p_tabla_indicadores(paste0("estudiantes$ind:", ids), cruce = "estudiantes$ciclo"))
  e <- attr(p, "pulso_espec")
  for (k in seq_along(ids)) {
    ficha <- suppressMessages(indicadores_resumen_servicio(sid, "estudiantes", paste0("ind:", ids[k]), cruce = "ciclo"))
    dec <- as.integer(ficha$decimales %||% 1L)
    esperado <- vapply(ficha$grupos, function(g) {
      if (identical(g$estado, "ok")) trimws(paste(.pulso_fmt_half_up(g$valor, dec), g$letras))
      else if (identical(g$estado, "insuf")) sprintf("%d casos", g$n) else ""
    }, "")
    expect_identical(unname(e$cifras[k, -1]), esperado, info = ids[k])
    expect_identical(unname(e$cifras[k, 1]), .pulso_fmt_half_up(ficha$total$valor, dec), info = ids[k])
  }
  # Por ciclo ninguna diferencia es significativa: sin letras en las celdas, ni en el encabezado ni en la nota.
  expect_identical(e$grupos[1:2], c("Total", "Quinto ciclo"))
  expect_false(grepl("letras", attr(p, "note_outside") %||% "", fixed = TRUE))
})

test_that("con cruce y sin diferencias significativas: sin letras en el encabezado ni nota de letras", {
  d <- .ti_data()
  d$edad <- rep(c(20, 30), length.out = nrow(d))   # la misma edad media en cada grupo
  inst <- .ti_inst(list(.ti_prom))
  p <- .ti_render(p_tabla_indicadores("ind:e", cruce = "grupo"), d, inst)
  e <- attr(p, "pulso_espec")
  r <- indicadores_resumen(.ti_prom, d, cruce = "grupo")
  expect_true(r$letras)   # la prueba se hizo
  expect_false(any(vapply(r$grupos, function(g) identical(g$estado, "ok") && nzchar(trimws(g$letras %||% "")), TRUE)))
  expect_identical(e$grupos, c("Total", "Uno", "Dos", "Tres"))
  nota <- attr(p, "note_outside") %||% ""
  expect_false(grepl("letras", nota, fixed = TRUE))
  expect_match(nota, "5 a 29 casos", fixed = TRUE)   # la nota de publicación se queda
})
