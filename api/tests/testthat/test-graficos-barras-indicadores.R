# Barras de indicadores en una lámina (ADR 0153 §4; F3.4 pieza 1 de la reforma de indicadores). Toda cifra sale de
# indicadores_resumen(), con sus mínimos de publicación: el graficador solo la ubica en barras.

source("setup-load-all.R")

.bi_inst <- function(inds, calcs = list(), significancia = NULL) {
  names(inds) <- vapply(inds, `[[`, character(1), "id")
  list(
    survey = data.frame(name = c("grupo", "sat"), type = c("select_one g", "select_one s"), list_name = c("g", "s"),
                        label = c("Grupo", "Satisfacción"), stringsAsFactors = FALSE),
    choices = data.frame(list_name = c("g", "g", "g", rep("s", 5)), name = c("1", "2", "3", as.character(1:5)),
                         label = c("Uno", "Dos", "Tres", "Muy baja", "Baja", "Media", "Alta", "Muy alta"),
                         stringsAsFactors = FALSE),
    orders_list = NULL,
    indicadores_lamina = list(indicadores = inds, calculadas = calcs, significancia = significancia))
}

.bi_data <- function(n = 90) {
  set.seed(53)
  # Grupo 3 con 12 casos (base insuficiente) y el resto repartido; nadie en un grupo 4 de menos de 5 casos.
  g <- c(rep("1", (n - 12) %/% 2), rep("2", n - 12 - (n - 12) %/% 2), rep("3", 12))
  data.frame(edad = sample(18:60, n, replace = TRUE), horas = sample(1:40, n, replace = TRUE),
             sat = as.character(sample(1:5, n, replace = TRUE)), grupo = g, stringsAsFactors = FALSE)
}

.bi_prom <- list(id = "e", nombre = "Edad", tipo = "promedio", columna = "edad", unidad = "años")
.bi_prom2 <- list(id = "h", nombre = "Horas de estudio", tipo = "promedio", columna = "horas", unidad = "años")
.bi_pct <- list(id = "s", nombre = "Satisfechos", tipo = "porcentaje", columna = "sat", codigos = list("4", "5"))
.bi_pct2 <- list(id = "b", nombre = "Insatisfechos", tipo = "porcentaje", columna = "sat", codigos = list("1", "2"))
.bi_neto <- list(id = "n", nombre = "Saldo", tipo = "neto", columna = "sat", positivos = list("4", "5"), negativos = list("1", "2"))
.bi_clas <- list(id = "c", nombre = "Nivel", tipo = "clasificacion", columna = "sat",
                 niveles = list(list(codigo = "1", etiqueta = "Bajo"), list(codigo = "2"), list(codigo = "3", etiqueta = "Alto")))

.bi_render <- function(el, data, inst) {
  data_sources <- list(base = data)
  instrument_sources <- list(base = inst)
  .render_barras_indicadores(el)
}

test_that("dos indicadores sin cruce: una barra por indicador con la cifra y la n de indicadores_resumen", {
  d <- .bi_data()
  inst <- .bi_inst(list(.bi_pct, .bi_pct2))
  p <- .bi_render(p_barras_indicadores(c("base$ind:s", "base$ind:b")), d, inst)
  e <- attr(p, "pulso_espec")
  expect_identical(e$tipo, "categorica")
  expect_identical(e$rotulos, c("Satisfechos", "Insatisfechos"))
  r1 <- indicadores_resumen(.bi_pct, d)$total; r2 <- indicadores_resumen(.bi_pct2, d)$total
  expect_identical(e$cifras, c(paste0(.pulso_fmt_half_up(r1$valor, 1L), "%"), paste0(.pulso_fmt_half_up(r2$valor, 1L), "%")))
  expect_equal(e$n, c(r1$n, r2$n))
  expect_equal(e$valores, c(r1$valor, r2$valor) / 100)
  expect_true(.lam_compositor_aplica(p))
})

test_that("con peso, la barra lleva la cifra ponderada del resumen y no la simple", {
  d <- .bi_data()
  d$peso <- ifelse(d$edad > 40, 3, 1)
  inst <- .bi_inst(list(.bi_prom, .bi_prom2))
  e <- attr(.bi_render(p_barras_indicadores(c("ind:e", "ind:h"), decimales = 2), d, inst), "pulso_espec")
  expect_identical(e$cifras[1], paste(.pulso_fmt_half_up(stats::weighted.mean(d$edad, d$peso), 2L), "años"))
  expect_false(identical(e$cifras[1], paste(.pulso_fmt_half_up(mean(d$edad), 2L), "años")))
})

test_that("un indicador con cruce: una barra por grupo con su rótulo; de 5 a 29 casos dice la base y no la cifra", {
  d <- .bi_data()
  inst <- .bi_inst(list(.bi_prom))
  p <- .bi_render(p_barras_indicadores("base$ind:e", cruce = "base$grupo"), d, inst)
  e <- attr(p, "pulso_espec")
  r <- indicadores_resumen(.bi_prom, d, cruce = "grupo")
  expect_identical(e$rotulos, c("Uno", "Dos", "Tres"))
  ok <- r$grupos[[1]]
  expect_identical(e$cifras[1], paste(.pulso_fmt_half_up(ok$valor, 1L), "años"))
  expect_identical(r$grupos[[3]]$estado, "insuf")
  expect_identical(e$cifras[3], "12 casos")
  expect_identical(e$valores[3], 0)
  expect_match(attr(p, "note_outside"), "5 a 29 casos", fixed = TRUE)
})

test_that("con menos de 5 casos la barra va sin cifra y la nota lo dice", {
  d <- .bi_data()
  d$grupo[1:3] <- "4"   # grupo sin opción en el instrumento y con 3 casos
  inst <- .bi_inst(list(.bi_prom))
  p <- suppressMessages(.bi_render(p_barras_indicadores("ind:e", cruce = "grupo"), d, inst))
  e <- attr(p, "pulso_espec")
  k <- match("4", e$rotulos)
  expect_false(is.na(k))   # el código sin rótulo en el instrumento queda con su código, no se descarta
  expect_identical(e$cifras[k], "")
  expect_match(attr(p, "note_outside"), "menos de 5", fixed = TRUE)
})

test_that("mayor_menor ordena por la cifra y deja al final las barras sin cifra", {
  d <- .bi_data()
  inst <- .bi_inst(list(.bi_pct, .bi_pct2))
  e <- attr(.bi_render(p_barras_indicadores(c("ind:s", "ind:b"), orden = "mayor_menor"), d, inst), "pulso_espec")
  expect_true(all(diff(e$valores) <= 0))
})

test_that("una clasificación sola: una barra por nivel con la distribución de indicadores_resumen", {
  d <- .bi_data()
  inst <- .bi_inst(list(.bi_clas))
  e <- attr(suppressMessages(.bi_render(p_barras_indicadores("ind:c"), d, inst)), "pulso_espec")
  r <- indicadores_resumen(.bi_clas, d)
  esperado <- vapply(r$total$valor, function(x) paste0(.pulso_fmt_half_up(x$valor, 1L), "%"), "")
  expect_identical(e$cifras, esperado)
  # Etiqueta del nivel si la trae; si no, la del instrumento (código 2 = "Baja").
  expect_identical(e$rotulos, c("Bajo", "Baja", "Alto"))
})

test_that("los rechazos dicen qué usar", {
  d <- .bi_data()
  inst <- .bi_inst(list(.bi_prom, .bi_prom2, .bi_pct, .bi_neto, .bi_clas))
  expect_error(.bi_render(p_barras_indicadores(c("ind:e", "ind:h"), cruce = "grupo"), d, inst), "tabla de indicadores")
  expect_error(.bi_render(p_barras_indicadores(c("ind:e", "ind:s")), d, inst), "unidad")
  expect_error(.bi_render(p_barras_indicadores("ind:n"), d, inst), "neto")
  expect_error(.bi_render(p_barras_indicadores(c("ind:c", "ind:s")), d, inst), "clasificación")
  expect_error(.bi_render(p_barras_indicadores("ind:c", cruce = "grupo"), d, inst), "clasificación")
  expect_error(.bi_render(p_barras_indicadores(c("base$ind:e", "otra$ind:h")), d, inst), "misma base")
  expect_error(.bi_render(p_barras_indicadores(c("base$edad")), d, inst), "indicador")
  expect_error(.bi_render(p_barras_indicadores("ind:x"), d, inst), "Indicador retirado")
  expect_error(.bi_render(p_barras_indicadores("ind:e"), d, list(indicadores_lamina_error = "No se pudieron leer los indicadores del estudio: documento dañado")),
               "documento dañado")
  expect_error(p_barras_indicadores(character(0)), "indicador")
  expect_error(p_barras_indicadores("ind:e", orden = "alfabetico"), "orden")
})

test_that("el rótulo de base dice la n común o el rango, con la palabra de la base y sin aviso", {
  d <- .bi_data()
  d$horas[1:5] <- NA
  inst <- .bi_inst(list(.bi_prom, .bi_prom2))
  data_sources <- list(estudiantes = d)
  instrument_sources <- list(estudiantes = inst)
  el <- p_barras_indicadores(c("ind:e", "ind:h"))
  expect_true(.graficos_elemento_cita_indicador(el))
  expect_true(.graficos_elemento_cita_indicador(p_cifra("ind:e", modo = "media", rotulo = "x")))
  expect_false(.graficos_elemento_cita_indicador(list(var = "base$edad")))
  expect_identical(.indicadores_lamina_base_caption(el, "Base: %s"), "Base: 85 a 90 estudiantes")
  el1 <- p_barras_indicadores("ind:e", cruce = "grupo")
  expect_no_warning(cap <- .plan_base_caption_segura(function(el, ...) stop("no debe llamarse"), el1))
  expect_identical(cap, "Base: 90 estudiantes")
  # Base única sin nombre (un solo data frame): sin palabra, o la que declaró el proyecto.
  data_sources <- d
  instrument_sources <- inst
  expect_identical(.indicadores_lamina_base_caption(el1, "Base: %s"), "Base: 90")
  expect_identical(.indicadores_lamina_base_caption(el1, "Base: %s", sufijo_auto = "personas"), "Base: 90 personas")
  # Un indicador retirado no da rótulo de base: la causa la dice el render del elemento.
  expect_null(.indicadores_lamina_base_caption(p_barras_indicadores("ind:x"), "Base: %s"))
})

test_that("la lámina de un gráfico sale nativa en el PPT del plan", {
  d <- .bi_data()
  inst <- .bi_inst(list(.bi_pct, .bi_pct2))
  out <- tempfile(fileext = ".pptx")
  plan <- p_plan(slides = list(p_slide_1_grafico(p_barras_indicadores(c("ind:s", "ind:b")), titulo = "Indicadores")))
  suppressMessages(suppressWarnings(reporte_ppt_plan(data = d, instrumento = inst, plan = plan, path_ppt = out,
                                                     mensajes_progreso = FALSE)))
  expect_identical(.preview_partes(out)$partes[[1]]$estado, "nativa")
})

test_that("en el recetario, las barras por ciclo son las cifras y n de indicadores_resumen_servicio", {
  path <- file.path(catalogo_recetario_dir(), "recetario_catalogo.pulso")
  skip_if_not(file.exists(path))
  sid <- suppressMessages(load_pulso(path))$session_id
  on.exit(try(session_delete(sid), silent = TRUE), add = TRUE)
  suppressMessages(indicadores_consultar(sid, "estudiantes"))
  ficha <- suppressMessages(indicadores_resumen_servicio(sid, "estudiantes", "ind:tec", cruce = "ciclo"))
  src <- suppressMessages(.graficos_processing_sources(sid))
  expect_true("significancia" %in% names(src$inst_sources$estudiantes$indicadores_lamina))
  data_sources <- src$data_sources
  instrument_sources <- src$inst_sources
  e <- attr(.render_barras_indicadores(p_barras_indicadores("estudiantes$ind:tec", cruce = "estudiantes$ciclo")), "pulso_espec")
  dec <- as.integer(ficha$decimales %||% 1L)
  esperado <- vapply(ficha$grupos, function(g) {
    if (identical(g$estado, "ok")) .pulso_fmt_half_up(g$valor, dec) else if (identical(g$estado, "insuf")) sprintf("%d casos", g$n) else ""
  }, "")
  expect_identical(e$cifras, esperado)
  expect_equal(e$n_casos[!is.na(e$n_casos)], vapply(Filter(function(g) identical(g$estado, "ok"), ficha$grupos), `[[`, 0, "n"))
  expect_identical(e$rotulos[1], "Quinto ciclo")
  # Tres indicadores sin cruce, como la lámina del catálogo.
  e3 <- attr(.render_barras_indicadores(p_barras_indicadores(paste0("estudiantes$ind:", c("tec", "fin", "neg")))), "pulso_espec")
  tot <- vapply(c("tec", "fin", "neg"), function(id) {
    f <- suppressMessages(indicadores_resumen_servicio(sid, "estudiantes", paste0("ind:", id)))
    .pulso_fmt_half_up(f$total$valor, as.integer(f$decimales %||% 1L))
  }, "")
  expect_identical(e3$cifras, unname(tot))
})

test_that("el consolidado lleva los indicadores al worker", {
  path <- file.path(catalogo_recetario_dir(), "recetario_catalogo.pulso")
  skip_if_not(file.exists(path))
  sid <- suppressMessages(load_pulso(path))$session_id
  on.exit(try(session_delete(sid), silent = TRUE), add = TRUE)
  suppressMessages(indicadores_consultar(sid, "estudiantes"))
  src <- suppressMessages(.graficos_consolidado_sources(sid))
  expect_false(is.null(src$inst_sources$estudiantes$indicadores_lamina$indicadores$tec))
})
