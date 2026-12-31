source("setup-load-all.R")

# "Opciones a ocultar" en una pregunta de una sola respuesta recalcula los porcentajes sobre las que quedan. El pie decía
# la base completa ("Base: 100") con barras calculadas sobre 64. En una múltiple la base no cambia al ocultar una opción.

.bo_inst <- function(tipo = "select_one op") list(
  survey = data.frame(type = tipo, name = "p1", label = "¿Qué medio prefiere?", list_name = "op", stringsAsFactors = FALSE),
  choices = data.frame(list_name = "op", name = c("1", "2", "3"), label = c("Correo", "Web", "No sabe"), stringsAsFactors = FALSE))
.bo_datos <- function(n = c(40, 24, 36)) data.frame(p1 = rep(c("1", "2", "3"), n), stringsAsFactors = FALSE)

.bo_pie <- function(lamina, data = .bo_datos(), inst = .bo_inst(), ...) {
  out <- tempfile(fileext = ".pptx")
  suppressMessages(suppressWarnings(reporte_ppt_plan(data = data, instrumento = inst, path_ppt = out, mensajes_progreso = FALSE, plan = list(s = lamina), ...)))
  x <- xml2::read_xml(unz(out, "ppt/slides/slide1.xml"))
  t <- vapply(xml2::xml_find_all(x, "//p:sp"), function(s) paste(xml2::xml_text(xml2::xml_find_all(s, ".//a:t")), collapse = ""), "")
  paste(t[grepl("^Base", t)], collapse = " | ")
}

test_that("el pie cuenta a quienes eligieron las opciones que quedan", {
  skip_if_not_installed("officer"); skip_if_not_installed("rvg")
  for (f in list(p_barras_apiladas, p_barras_agrupadas)) {
    expect_match(.bo_pie(p_slide_1_grafico(grafico = f("p1"), titulo = "T")), "100")
    b <- .bo_pie(p_slide_1_grafico(grafico = f("p1", overrides = list(excluir_opciones = "3")), titulo = "T"))
    expect_match(b, "64"); expect_no_match(b, "100")
  }
})

test_that("en una pregunta de opción múltiple la base no cambia", {
  skip_if_not_installed("officer"); skip_if_not_installed("rvg")
  d <- data.frame(p1.1 = rep(c(1, 0), c(60, 40)), p1.2 = rep(c(0, 1), c(40, 60)), p1.3 = rep(c(1, 0), c(30, 70)), check.names = FALSE)
  b <- .bo_pie(p_slide_1_grafico(grafico = p_barras_agrupadas("p1", overrides = list(excluir_opciones = "3")), titulo = "T"), d, .bo_inst("select_multiple op"))
  expect_match(b, "100")
})

test_that("dos gráficos de dos bases: cada una resta solo la opción que oculta su gráfico", {
  skip_if_not_installed("officer"); skip_if_not_installed("rvg")
  lam <- p_slide_2_graficos(titulo = "T", izquierda = p_barras_apiladas("doc$p1", overrides = list(excluir_opciones = "3")),
                            derecha = p_barras_apiladas("est$p1"))
  lam$meta$motor_nativo <- FALSE   # la lámina nativa pone la base en cada panel; el pie común es el de la otra ruta
  b <- .bo_pie(lam, list(doc = .bo_datos(), est = .bo_datos(c(50, 90, 60))), list(doc = .bo_inst(), est = .bo_inst()))
  expect_match(b, "64"); expect_match(b, "200"); expect_no_match(b, "100")
})
