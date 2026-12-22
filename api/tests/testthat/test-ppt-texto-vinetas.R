# Las viñetas de `p_slide_texto` salen como viñetas de PowerPoint con sangría
# francesa y aire entre párrafos; antes eran un "•" escrito dentro del texto.

.tv_mazo <- function(...) {
  df <- data.frame(p = rep(c("a", "b"), 10))
  inst <- list(survey = data.frame(name = "p", type = "select_one l", list_name = "l", label = "P"),
               choices = data.frame(list_name = "l", name = c("a", "b"), label = c("Sí", "No")), orders_list = NULL)
  out <- tempfile(fileext = ".pptx")
  suppressMessages(suppressWarnings(reporte_ppt_plan(data = df, instrumento = inst, plan = list(...),
                                                     path_ppt = out, mensajes_progreso = FALSE)))
  xml2::read_xml(.pptx_leer_parte(out, "ppt/slides/slide1.xml"))
}

test_that("cada viñeta es un párrafo con buChar, sangría francesa y aire después", {
  x <- .tv_mazo(p_slide_texto("Conclusiones", bullets = c("Primera conclusión", "Segunda conclusión")))
  ns <- xml2::xml_ns(x)
  ps <- xml2::xml_find_all(x, "//p:sp//a:p[a:pPr/a:buChar]", ns)
  expect_length(ps, 2L)
  expect_identical(xml2::xml_text(ps), c("Primera conclusión", "Segunda conclusión"))
  ppr <- xml2::xml_find_all(ps, "./a:pPr", ns)
  expect_true(all(as.integer(xml2::xml_attr(ppr, "marL")) > 0))
  expect_identical(as.integer(xml2::xml_attr(ppr, "indent")), -as.integer(xml2::xml_attr(ppr, "marL")))
  expect_true(all(as.integer(xml2::xml_attr(xml2::xml_find_all(ppr, "./a:spcAft/a:spcPts", ns), "val")) > 0))
  expect_false(any(grepl("\u2022", xml2::xml_text(xml2::xml_find_all(x, "//a:t", ns)), fixed = TRUE)))
})

test_that("un texto corrido no gana viñetas", {
  x <- .tv_mazo(p_slide_texto("Objetivo", texto = "Medir la satisfacción."))
  expect_length(xml2::xml_find_all(x, "//a:buChar", xml2::xml_ns(x)), 0L)
})
