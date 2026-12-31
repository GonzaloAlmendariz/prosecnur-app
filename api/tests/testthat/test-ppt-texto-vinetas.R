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
  # A 18 pt, el texto termina a 1.35 cm del borde derecho (donde acaba el logo) y la caja baja hasta 1.2 cm del borde.
  sp <- xml2::xml_find_first(ps[[1]], "ancestor::p:sp", ns)
  cx <- as.numeric(xml2::xml_attr(xml2::xml_find_first(sp, "./p:spPr/a:xfrm/a:ext", ns), "cx"))
  x0 <- as.numeric(xml2::xml_attr(xml2::xml_find_first(sp, "./p:spPr/a:xfrm/a:off", ns), "x"))
  expect_equal((x0 + cx) / 914400 * 2.54, 33.867 - 1.35, tolerance = 0.02)
  y0 <- as.numeric(xml2::xml_attr(xml2::xml_find_first(sp, "./p:spPr/a:xfrm/a:off", ns), "y"))
  cy <- as.numeric(xml2::xml_attr(xml2::xml_find_first(sp, "./p:spPr/a:xfrm/a:ext", ns), "cy"))
  expect_equal((y0 + cy) / 914400 * 2.54, 19.05 - 1.2, tolerance = 0.02)
  expect_true(all(xml2::xml_attr(xml2::xml_find_all(ps, ".//a:rPr", ns), "sz") == "1800"))
  expect_false(any(grepl("\u2022", xml2::xml_text(xml2::xml_find_all(x, "//a:t", ns)), fixed = TRUE)))
})

test_that("un texto corrido no gana viñetas", {
  x <- .tv_mazo(p_slide_texto("Objetivo", texto = "Medir la satisfacción."))
  expect_length(xml2::xml_find_all(x, "//a:buChar", xml2::xml_ns(x)), 0L)
})

test_that("si el bloque no cabe a 18 pt, sigue a todo el ancho con la letra del preset", {
  largas <- rep(paste(rep("La infraestructura y el acceso a recursos bibliográficos son los aspectos con menor valoración", 2), collapse = " "), 10)
  x <- .tv_mazo(p_slide_texto("Conclusiones", bullets = largas))
  ns <- xml2::xml_ns(x)
  ps <- xml2::xml_find_all(x, "//p:sp//a:p[a:pPr/a:buChar]", ns)
  expect_length(ps, 10L)
  cx <- as.numeric(xml2::xml_attr(xml2::xml_find_first(ps[[1]], "ancestor::p:sp/p:spPr/a:xfrm/a:ext", ns), "cx"))
  expect_gt(cx / 914400 * 2.54, 30)
  expect_false(any(xml2::xml_attr(xml2::xml_find_all(ps, ".//a:rPr", ns), "sz") == "1800"))
})

test_that("conclusiones, recomendaciones y toda lista pura de viñetas van justificadas; el texto corrido no", {
  for (tt in c("Conclusiones", "Recomendaciones")) {
    x <- .tv_mazo(p_slide_texto(tt, bullets = c("Primera", "Segunda")))
    algn <- xml2::xml_attr(xml2::xml_find_all(x, "//p:sp//a:p[a:pPr/a:buChar]/a:pPr", xml2::xml_ns(x)), "algn")
    expect_true(all(algn == "just"), info = tt)
  }
  # Con otro título, una lista pura de viñetas también (Acreditación p86, "Lo que dicen los actores").
  x <- .tv_mazo(p_slide_texto("Lo que dicen los actores", bullets = c("Primera", "Segunda")))
  algn <- xml2::xml_attr(xml2::xml_find_all(x, "//p:sp//a:p[a:pPr/a:buChar]/a:pPr", xml2::xml_ns(x)), "algn")
  expect_true(all(algn == "just"))
  # Texto corrido con otro título: no.
  x <- .tv_mazo(p_slide_texto("Objetivo", texto = "Medir la satisfacción."))
  algn <- xml2::xml_attr(xml2::xml_find_all(x, "//p:sp[substring(p:nvSpPr/p:cNvPr/@name, string-length(p:nvSpPr/p:cNvPr/@name) - 4) = ':text']//a:pPr", xml2::xml_ns(x)), "algn")
  expect_false(any(algn == "just"))
})
