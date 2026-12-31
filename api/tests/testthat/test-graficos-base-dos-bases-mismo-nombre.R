source("setup-load-all.R")

# Prueba DCI v5 (2026-12-22, p77): dos bases con el mismo nombre en Carga ("Encuesta de medios PUCP y comunicación
# institucional"), cada lado de la lámina dividido por público. El pie decía "Base: 2,599 y 1,796": ahora nombra cada
# lado por los grupos de su cruce ("estudiantes de pregrado y posgrado"), cuenta lo que el gráfico muestra y pega la
# exclusión a su lado.

.dm_inst <- function() {
  survey <- data.frame(type = c("select_one lk", "select_one pb"), name = c("q1", "pub"), label = c("Reglamentos", "Público"), stringsAsFactors = FALSE)
  choices <- data.frame(list_name = c(rep("lk", 5), rep("pb", 3)), name = c(as.character(1:5), "1", "2", "3"),
                        label = c("Muy en desacuerdo", "En desacuerdo", "Ni uno ni otro", "De acuerdo", "Muy de acuerdo",
                                  "Estudiantes de pregrado", "Estudiantes de posgrado", "Docentes"), stringsAsFactors = FALSE)
  x <- tempfile(fileext = ".xlsx"); openxlsx::write.xlsx(list(survey = survey, choices = choices), x)
  suppressMessages(reporte_instrumento(x))
}

.dm_pie <- function(est, doc, excluir) {
  graf <- function(src, excluir = NULL) .rebuild_graf(list(graficador = "p_barras_multiapiladas",
    args = c(list(modo = "cruce", var = paste0(src, "$q1"), cruces = paste0(src, "$pub")), if (length(excluir)) list(excluir_grupos = excluir))))
  withr::local_options(prosecnur.rotulos_base = list(est = "Encuesta de medios", doc = "Encuesta de medios"))
  out <- tempfile(fileext = ".pptx")
  suppressMessages(suppressWarnings(reporte_ppt_plan(
    data = list(est = est, doc = doc), instrumento = list(est = .dm_inst(), doc = .dm_inst()), mensajes_progreso = FALSE, path_ppt = out,
    plan = p_plan(slides = list(p_slide_2_graficos(graf("est"), graf("doc", excluir), titulo = "Reglamentos"))))))
  paste(xml2::xml_text(xml2::xml_find_all(xml2::read_xml(unz(out, "ppt/slides/slide1.xml")), "//a:t")), collapse = " ")
}
.dm_doc <- function() data.frame(q1 = rep(as.character(1:5), 18), pub = rep(c("3", "2"), c(60, 30)), stringsAsFactors = FALSE)

test_that("dos bases con el mismo nombre se nombran por los grupos de su cruce, sin los excluidos", {
  est <- data.frame(q1 = rep(as.character(1:5), 25), pub = c(rep(c("2", "1"), c(40, 80)), rep(NA, 5)), stringsAsFactors = FALSE)
  txt <- .dm_pie(est, .dm_doc(), list("2"))
  # El otro gráfico muestra a los estudiantes de posgrado: decir "sin estudiantes de posgrado" contradecía la misma frase
  # (DCI, lámina 77, 2026-12-28).
  expect_match(txt, "Base: 120 estudiantes de pregrado y posgrado y 60 docentes", fixed = TRUE)
  expect_false(grepl("(sin ", txt, fixed = TRUE))
  expect_false(grepl("Excluye el grupo", txt, fixed = TRUE))
  expect_false(grepl("Encuesta de medios", txt, fixed = TRUE))
})

test_that("si ningún gráfico de la lámina muestra al grupo excluido, el pie lo dice", {
  est <- data.frame(q1 = rep(as.character(1:5), 16), pub = "1", stringsAsFactors = FALSE)
  txt <- .dm_pie(est, .dm_doc(), list("2"))
  expect_match(txt, "60 docentes (sin estudiantes de posgrado)", fixed = TRUE)
})
