# Regla de la casa (22-12, ADR 0164): conclusiones y recomendaciones van con el texto justificado, y el verificador lo
# comprueba sobre el archivo. El caso rojo es el mismo mazo con la justificación quitada.

.vtc_mazo <- function(...) {
  df <- data.frame(p = rep(c("a", "b"), 10))
  inst <- list(survey = data.frame(name = "p", type = "select_one l", list_name = "l", label = "P"),
               choices = data.frame(list_name = "l", name = c("a", "b"), label = c("Sí", "No")), orders_list = NULL)
  out <- tempfile(fileext = ".pptx")
  suppressMessages(suppressWarnings(reporte_ppt_plan(data = df, instrumento = inst, plan = list(...),
                                                     path_ppt = out, mensajes_progreso = FALSE)))
  out
}
.vtc_hallazgos <- function(path) {
  h <- verificar_mazo(path)$hallazgos
  h[h$regla == "R12 texto de cierre sin justificar", , drop = FALSE]
}

test_that("el mazo del motor cumple y sin la justificación el verificador señala la lámina y cuántos párrafos", {
  path <- .vtc_mazo(p_slide_texto("Conclusiones", bullets = c("Primera", "Segunda")),
                    p_slide_texto("Recomendaciones", texto = "Un solo párrafo de recomendación."),
                    p_slide_texto("Lo que dicen los actores", bullets = c("Una", "Dos", "Tres")),
                    p_slide_texto("Objetivo", texto = "Medir la satisfacción."))
  expect_identical(nrow(.vtc_hallazgos(path)), 0L)

  doc <- officer::read_pptx(path)
  for (k in seq_along(doc)) {
    s <- doc$slide$get_slide(k)
    ppr <- xml2::xml_find_all(s$get(), "//a:pPr[@algn='just']")
    xml2::xml_set_attr(ppr, "algn", "l")
    s$save()
  }
  roto <- tempfile(fileext = ".pptx"); print(doc, target = roto)
  h <- .vtc_hallazgos(roto)
  expect_identical(h$lamina, 1:3)
  expect_equal(h$valor, c(2, 1, 3))
})
