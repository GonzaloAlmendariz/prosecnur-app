# La guía de la cifra chica fuera de la barra va siempre; sólo se quita cuando no cabe sin chocar con la barra de arriba
# (Gonzalo, 2026-12-22, DCI v4 p15). Con una barra por premisa el aire se medía como `fila - g` sin el que queda entre
# premisas y la guía se perdía en todas.

test_that("cuatro premisas de una barra con cifra chica llevan su guía", {
  set.seed(4); n <- 100
  d <- data.frame(id = 1:n)
  for (k in 1:4) d[[paste0("u", k)]] <- as.character(sample(1:4, n, TRUE, prob = c(.6, .3, .07, .03)))
  inst <- list(survey = data.frame(type = c("integer", rep("select_one", 4)), list_name = c(NA, rep("fr", 4)), name = c("id", paste0("u", 1:4)),
                                   label = c("id", "Uso de la web", "Uso del correo", "Uso de la app", "Uso del teléfono"), stringsAsFactors = FALSE),
               choices = data.frame(list_name = "fr", name = as.character(1:4), label = c("Diario", "Semanal", "Mensual", "Nunca"), stringsAsFactors = FALSE))
  plan <- p_plan(slides = list(p_slide_1_grafico(p_barras_multiapiladas(modo = "var", vars = paste0("u", 1:4)), titulo = "Frecuencia de uso")))
  out <- tempfile(fileext = ".pptx")
  suppressMessages(reporte_ppt_plan(data = d, instrumento = inst, plan = plan, path_ppt = out, mensajes_progreso = FALSE))
  x <- officer::read_pptx(out)
  xml <- xml2::read_xml(unz(out, sprintf("ppt/slides/slide%d.xml", length(x))))
  cuenta <- function(nombre) length(xml2::xml_find_all(xml, sprintf("//p:sp[p:nvSpPr/p:cNvPr[@name='%s']]", nombre)))
  expect_gte(cuenta("cifra_fuera"), 4L)
  expect_gte(cuenta("guia"), cuenta("cifra_fuera"))
})
