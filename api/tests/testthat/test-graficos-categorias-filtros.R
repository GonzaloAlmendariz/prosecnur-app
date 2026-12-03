source("setup-load-all.R")

# ADR 0157, paso 4b: en el inspector de una lámina, las cifras de cada categoría ("Excluir respuestas") salen sobre la
# misma base que la lámina. Una lámina de un grupo que se repite está acotada a un servicio (`current_code`); sin sus
# filtros, la ficha contaba los registros de todos los servicios (549) mientras la base de la lámina decía 372.

.ocf_fixture <- function() {
  testthat::skip_if_not_installed("openxlsx")
  df <- data.frame(
    srv_satisfaccion = c("5", "5", "4", "5", "1", "4", "5", "5"),
    current_code = c("acnur", "acnur", "acnur", "otra", "otra", "otra", "otra", "otra"),
    stringsAsFactors = FALSE
  )
  x <- tempfile(fileext = ".xlsx")
  openxlsx::write.xlsx(list(
    survey = data.frame(type = "select_one sat", name = "srv_satisfaccion", label = "Satisfacción", stringsAsFactors = FALSE),
    choices = data.frame(list_name = "sat", name = c("1", "4", "5"), label = c("Insatisfecho", "Satisfecho", "Muy satisfecho"),
                         stringsAsFactors = FALSE)
  ), x)
  list(data_sources = list(rep_servicios = df), inst_sources = list(rep_servicios = suppressMessages(reporte_instrumento(x))))
}

.ocf_n <- function(p) setNames(vapply(p$categorias, `[[`, 0L, "n"), vapply(p$categorias, `[[`, "", "codigo"))

test_that("sin filtros las categorías cuentan toda la tabla, como antes", {
  src <- .ocf_fixture()
  expect_identical(.ocf_n(.graficos_categorias_payload(src, "rep_servicios$srv_satisfaccion")), c(`1` = 1L, `4` = 2L, `5` = 5L))
})

test_that("con el filtro del servicio, cada categoría cuenta solo los registros de ese servicio", {
  src <- .ocf_fixture()
  p <- .graficos_categorias_payload(src, "rep_servicios$srv_satisfaccion", filtros = list(current_code = "acnur"))
  expect_identical(.ocf_n(p), c(`1` = 0L, `4` = 1L, `5` = 2L))
  # Los porcentajes, sobre los registros del servicio (3), no sobre los 8 de la tabla.
  expect_equal(vapply(p$categorias, `[[`, 0, "pct"), c(0, 1 / 3, 2 / 3), tolerance = 1e-3)
})

test_that("las reglas de Filtrar respuestas también acotan las cifras", {
  src <- .ocf_fixture()
  reglas <- data.frame(variable = "current_code", op = "eq", value = "otra", stringsAsFactors = FALSE)
  expect_identical(.ocf_n(.graficos_categorias_payload(src, "rep_servicios$srv_satisfaccion", filtros = reglas)),
                   c(`1` = 1L, `4` = 1L, `5` = 3L))
})

test_that("los filtros llegan como texto JSON y una forma desconocida no filtra", {
  expect_identical(.graficos_categorias_filtros('{"current_code":"acnur"}'), list(current_code = "acnur"))
  reglas <- .graficos_categorias_filtros('[{"variable":"current_code","op":"eq","value":"otra"}]')
  expect_s3_class(reglas, "data.frame")
  expect_identical(reglas$variable, "current_code")
  expect_null(.graficos_categorias_filtros(NULL))
  expect_null(.graficos_categorias_filtros(""))
  expect_null(.graficos_categorias_filtros("{no es json"))
  expect_null(.graficos_categorias_filtros("[]"))
  expect_null(.graficos_categorias_filtros('[{"var":"sexo","valores":["1"]}]'))
})

test_that("un filtro sobre una columna que no está en la base se avisa: las cifras no quedan acotadas en silencio", {
  src <- .ocf_fixture()
  p <- .graficos_categorias_payload(src, "rep_servicios$srv_satisfaccion", filtros = list(servicio_inexistente = "acnur"))
  expect_identical(.ocf_n(p), c(`1` = 1L, `4` = 2L, `5` = 5L))
  codigos <- vapply(p$avisos, `[[`, "", "codigo")
  expect_true("filtro_sin_columna" %in% codigos)
  expect_match(p$avisos[[which(codigos == "filtro_sin_columna")]]$texto, "servicio_inexistente", fixed = TRUE)
  # Con la columna presente no hay aviso.
  ok <- .graficos_categorias_payload(src, "rep_servicios$srv_satisfaccion", filtros = list(current_code = "acnur"))
  expect_false("filtro_sin_columna" %in% vapply(ok$avisos, `[[`, "", "codigo"))
})

test_that("un filtro que deja la base sin filas da ceros y porcentajes vacíos, no un 0 %", {
  src <- .ocf_fixture()
  p <- .graficos_categorias_payload(src, "rep_servicios$srv_satisfaccion", filtros = list(current_code = "no_existe"))
  expect_identical(unname(.ocf_n(p)), c(0L, 0L, 0L))
  expect_true(all(is.na(vapply(p$categorias, `[[`, 0, "pct"))))
  expect_true("pregunta_sin_respuestas" %in% vapply(p$avisos, `[[`, "", "codigo"))
})

test_that("en una selección múltiple filtrada el porcentaje es sobre quienes respondieron en ese servicio", {
  testthat::skip_if_not_installed("openxlsx")
  df <- data.frame(`temas/a` = c(1, 1, 0, 1, 0), `temas/b` = c(1, 0, 0, 0, 1), current_code = c("acnur", "acnur", "acnur", "otra", "otra"),
                   check.names = FALSE)
  x <- tempfile(fileext = ".xlsx")
  openxlsx::write.xlsx(list(
    survey = data.frame(type = "select_multiple tm", name = "temas", label = "Temas", stringsAsFactors = FALSE),
    choices = data.frame(list_name = "tm", name = c("a", "b"), label = c("Legal", "Salud"), stringsAsFactors = FALSE)
  ), x)
  src <- list(data_sources = list(rep = df), inst_sources = list(rep = suppressMessages(reporte_instrumento(x))))
  p <- .graficos_categorias_payload(src, "rep$temas", filtros = list(current_code = "acnur"))
  expect_identical(.ocf_n(p), c(a = 2L, b = 1L))
  # Dos de los tres registros de ACNUR marcaron algo: 2/2 y 1/2.
  expect_equal(vapply(p$categorias, `[[`, 0, "pct"), c(1, 0.5), tolerance = 1e-3)
})
