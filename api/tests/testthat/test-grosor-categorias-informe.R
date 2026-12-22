# Un solo grosor de barra en todo el informe (Gonzalo, 2026-12-22, DCI p22 con 12 opciones y p24 con 4): las láminas de
# barras de una serie salen con la barra de la más apretada; con pocas opciones el gráfico ocupa menos alto.

.gci_plan_ppt <- function(ks) {
  set.seed(7); n <- 400
  d <- data.frame(id = seq_len(n))
  survey <- data.frame(type = "integer", list_name = NA, name = "id", label = "id", stringsAsFactors = FALSE)
  choices <- data.frame(list_name = character(0), name = character(0), label = character(0), stringsAsFactors = FALSE)
  for (j in seq_along(ks)) {
    k <- ks[j]; v <- paste0("p", j)
    d[[v]] <- as.character(sample(seq_len(k), n, TRUE, prob = rev(seq_len(k))))
    survey <- rbind(survey, data.frame(type = "select_one", list_name = v, name = v, label = sprintf("Pregunta con %d opciones", k)))
    choices <- rbind(choices, data.frame(list_name = v, name = as.character(seq_len(k)), label = sprintf("Opción número %d", seq_len(k))))
  }
  slides <- lapply(seq_along(ks), function(j) p_slide_1_grafico(p_barras_agrupadas(var = paste0("p", j)), titulo = sprintf("Lámina %d", j)))
  out <- tempfile(fileext = ".pptx")
  suppressMessages(reporte_ppt_plan(data = d, instrumento = list(survey = survey, choices = choices), plan = p_plan(slides = slides),
                                    path_ppt = out, mensajes_progreso = FALSE))
  out
}
.gci_grosores <- function(out, k) {
  xml <- xml2::read_xml(unz(out, sprintf("ppt/slides/slide%d.xml", k)))
  sp <- xml2::xml_find_all(xml, "//p:sp[p:nvSpPr/p:cNvPr[@name='barra']]")
  round(as.numeric(xml2::xml_attr(xml2::xml_find_first(sp, ".//a:xfrm/a:ext"), "cy")) / 914400, 3)
}

test_that("4 y 12 opciones en el mismo informe salen con la misma barra", {
  out <- .gci_plan_ppt(c(4L, 12L, 6L))
  g <- lapply(1:3, function(k) unique(.gci_grosores(out, k)))
  expect_true(all(lengths(g) >= 1L))
  expect_equal(g[[1]], g[[2]], tolerance = 0.005)
  expect_equal(g[[3]], g[[2]], tolerance = 0.005)
})

test_that("una lámina sola conserva su barra (no hay con quién igualarla)", {
  out <- .gci_plan_ppt(4L)
  expect_gt(max(.gci_grosores(out, 1)), 0.5)
})
