source("setup-load-all.R")

test_that("los rótulos del instrumento salen sin el marcado HTML del formulario", {
  expect_identical(.inst_sin_html(c("Elige <span style=\"font-weight:bold\">hasta 3</span> opciones.", NA, "Sin marcado")),
                   c("Elige hasta 3 opciones.", NA, "Sin marcado"))
  path <- tempfile(fileext = ".xlsx")
  openxlsx::write.xlsx(list(
    survey = data.frame(type = "select_one si", name = "p1",
                        label = "Elige <span style=\"font-weight:bold\">una</span> opción", stringsAsFactors = FALSE),
    choices = data.frame(list_name = c("si", "si"), name = c("1", "2"), label = c("<b>Sí</b>", "No"),
                         stringsAsFactors = FALSE)
  ), path)
  inst <- reporte_instrumento(path = path)
  expect_identical(inst$survey$label[inst$survey$name == "p1"], "Elige una opción")
  expect_true("Sí" %in% inst$choices$label)
})
