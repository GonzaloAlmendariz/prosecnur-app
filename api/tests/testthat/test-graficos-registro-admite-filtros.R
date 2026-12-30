source("setup-load-all.R")

# "Filtrar respuestas" (18-12): `filtros` no viaja en `args` del registro (tiene su panel), así que el registro marca qué
# gráficos lo aceptan. Sin la marca el inspector nunca mostraba el botón.

test_that("el registro marca los gráficos que aceptan filtros y no los que no", {
  reg <- .graficos_registry_payload()
  por_nombre <- stats::setNames(reg$graficadores, vapply(reg$graficadores, `[[`, "", "name"))
  for (g in c("p_barras_apiladas", "p_barras_agrupadas", "p_barras_multiapiladas")) {
    expect_true(isTRUE(por_nombre[[g]]$admite_filtros), label = g)
    expect_false("filtros" %in% vapply(por_nombre[[g]]$args, `[[`, "", "name"), label = g)   # sigue fuera de `args`
  }
  expect_false(isTRUE(por_nombre[["p_mapa_cobertura_territorial"]]$admite_filtros))
})

test_that("una regla con varias respuestas cuenta a quien marcó cualquiera de ellas", {
  df <- data.frame(region = c("1", "2", "3", "1", NA), stringsAsFactors = FALSE)
  reglas <- list(list(variable = "region", op = "in", value = "1,3"))
  expect_identical(nrow(.apply_named_filters(df, reglas, mode = "strict")), 3L)
  reglas <- list(list(variable = "region", op = "notin", value = "1,3"))
  expect_identical(nrow(.apply_named_filters(df, reglas, mode = "strict")), 1L)   # sin dato no es "distinto de"
})

# El panel guarda `args.filtros` como reglas. El armado del plan solo aceptaba una lista nombrada: la lámina se omitía del
# PPT con un aviso y la vista de trabajo decía que no se pudieron calcular las cifras.
.af_reglas <- function(json) jsonlite::fromJSON(json, simplifyVector = FALSE)   # como llega el plan al exportar

test_that("un gráfico con las reglas de Filtrar respuestas se arma y cuenta a quienes cumplen", {
  df <- data.frame(p1 = c("1", "2", "1", "2"), g = c("Letras, Artes", "Derecho", "Letras", NA), edad = c(20, 30, 40, 50), stringsAsFactors = FALSE)
  filas <- function(json) nrow(.apply_named_filters(df, p_barras_apiladas("p1", filtros = .af_reglas(json))$filtros, mode = "strict"))
  expect_identical(filas('[{"id":"a","variable":"g","op":"in","value":"Derecho,Letras"}]'), 2L)
  expect_identical(filas('[{"id":"a","variable":"g","op":"in","value":["Letras, Artes","Derecho"],"literal":true}]'), 2L)
  expect_identical(filas('[{"id":"a","variable":"g","op":"notin","value":["Letras, Artes"],"literal":true}]'), 2L)
  expect_identical(filas('[{"id":"a","variable":"edad","op":"gte","value":"30"},{"id":"b","variable":"edad","op":"lt","value":"50"}]'), 2L)
  expect_identical(filas('[{"id":"a","variable":"","op":"in","value":""}]'), 4L)   # a medio escribir: no filtra
  # "Es alguna de" queda como el filtro nombrado de siempre: el pie puede nombrar al público.
  expect_identical(p_pie("p1", filtros = .af_reglas('[{"variable":"g","op":"in","value":"Derecho"}]'))$filtros, list(g = "Derecho"))
  expect_error(p_pie("p1", filtros = list("Derecho")), "lista nombrada")
})

test_that("las reglas se suman a las de la pregunta filtro sin perder ninguna", {
  notin <- .af_reglas('[{"variable":"g","op":"notin","value":"1"}]')
  expect_identical(.filtros_sumar(list(a = "1", b = "2"), list(a = "3")), list(a = "3", b = "2"))
  suma <- .filtros_sumar(.filtros_de_reglas(notin), list(p1 = c("1", "2")))
  df <- data.frame(g = c("1", "2", "2"), p1 = c("1", "2", "3"), stringsAsFactors = FALSE)
  expect_identical(nrow(.apply_named_filters(df, suma, mode = "strict")), 1L)
  expect_match(.cobcat_filtro_texto(.filtros_de_reglas(notin)), "g distinto de 1", fixed = TRUE)
})

test_that("la lámina con una regla sale en el PPT con la base de quienes cumplen", {
  skip_if_not_installed("officer"); skip_if_not_installed("rvg")
  d <- data.frame(p1 = rep(c("1", "2"), 50), g = rep(c("a", "b"), c(30, 70)), stringsAsFactors = FALSE)
  inst <- list(survey = data.frame(type = c("select_one sn", "select_one gr"), name = c("p1", "g"), label = c("P", "G"), list_name = c("sn", "gr"), stringsAsFactors = FALSE),
               choices = data.frame(list_name = c("sn", "sn", "gr", "gr"), name = c("1", "2", "a", "b"), label = c("Sí", "No", "Alfa", "Beta"), stringsAsFactors = FALSE))
  for (op in c("in", "notin")) {
    f <- .af_reglas(sprintf('[{"variable":"g","op":"%s","value":"a"}]', op)); out <- tempfile(fileext = ".pptx")
    suppressMessages(suppressWarnings(reporte_ppt_plan(data = d, instrumento = inst, path_ppt = out, mensajes_progreso = FALSE,
      plan = list(s = p_slide_1_grafico(grafico = p_barras_apiladas("p1", filtros = f), titulo = "T")))))
    expect_match(xml2::xml_text(xml2::read_xml(unz(out, "ppt/slides/slide1.xml"))), if (op == "in") "Base: 30" else "Base: 70", fixed = TRUE)
  }
})
