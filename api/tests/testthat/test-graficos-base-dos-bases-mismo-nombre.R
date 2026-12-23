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

test_that("dos bases con el mismo nombre se nombran por los grupos de su cruce, sin los excluidos", {
  set.seed(4)
  est <- data.frame(q1 = sample(as.character(1:5), 125, TRUE), pub = c(rep(c("2", "1"), c(40, 80)), rep(NA, 5)), stringsAsFactors = FALSE)
  doc <- data.frame(q1 = sample(as.character(1:5), 90, TRUE), pub = rep(c("3", "2"), c(60, 30)), stringsAsFactors = FALSE)
  graf <- function(src, excluir = NULL) .rebuild_graf(list(graficador = "p_barras_multiapiladas",
    args = c(list(modo = "cruce", var = paste0(src, "$q1"), cruces = paste0(src, "$pub")), if (length(excluir)) list(excluir_grupos = excluir))))
  withr::local_options(prosecnur.rotulos_base = list(est = "Encuesta de medios", doc = "Encuesta de medios"))
  out <- tempfile(fileext = ".pptx")
  suppressMessages(suppressWarnings(reporte_ppt_plan(
    data = list(est = est, doc = doc), instrumento = list(est = .dm_inst(), doc = .dm_inst()), mensajes_progreso = FALSE, path_ppt = out,
    plan = p_plan(slides = list(p_slide_2_graficos(graf("est"), graf("doc", list("2")), titulo = "Reglamentos"))))))
  txt <- paste(xml2::xml_text(xml2::xml_find_all(xml2::read_xml(unz(out, "ppt/slides/slide1.xml")), "//a:t")), collapse = " ")
  expect_match(txt, "Base: 120 estudiantes de pregrado y posgrado y 60 docentes (sin estudiantes de posgrado)", fixed = TRUE)
  expect_false(grepl("Excluye el grupo", txt, fixed = TRUE))   # la exclusión va pegada a su lado, no a toda la lámina
  expect_false(grepl("Encuesta de medios", txt, fixed = TRUE))
})
