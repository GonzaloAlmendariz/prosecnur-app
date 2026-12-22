source("setup-load-all.R")

# Formato › Portada, títulos, sección y pie fija `presets.base.color_titulo_slide`. El título de la lámina nativa
# (`.lam_titulo`, lamina_compositor.R) pintaba siempre el coral del estándar y no lo leía (lamina_titulo_color.R).

.tc_render <- function(presets = NULL) {
  set.seed(3)
  datos <- data.frame(id = 1:80, p1 = sample(c("Sí", "No"), 80, TRUE), grupo = rep(c("Mujer", "Hombre"), 40), stringsAsFactors = FALSE)
  inst <- list(survey = data.frame(type = c("integer", "select_one sn", "select_one gr"), name = c("id", "p1", "grupo"),
                                   label = c("id", "¿Tiene beca?", "Sexo"), list_name = c(NA, "sn", "gr"), stringsAsFactors = FALSE),
               choices = data.frame(list_name = c("sn", "sn", "gr", "gr"), name = c("Sí", "No", "Mujer", "Hombre"),
                                    label = c("Sí", "No", "Mujer", "Hombre"), stringsAsFactors = FALSE))
  out <- tempfile(fileext = ".pptx")
  suppressMessages(suppressWarnings(reporte_ppt_plan(data = datos, instrumento = inst, presets = presets,
    plan = list(a = p_slide_1_grafico(grafico = p_barras_apiladas("p1", cruces = "grupo"), titulo = "La mitad tiene beca")), path_ppt = out, mensajes_progreso = FALSE)))
  x <- xml2::read_xml(unz(out, "ppt/slides/slide1.xml")); ns <- xml2::xml_ns(x)
  sp <- xml2::xml_find_first(x, "//p:sp[.//p:cNvPr[@name='Titulo lamina']]", ns)
  toupper(xml2::xml_attr(xml2::xml_find_first(sp, ".//a:rPr/a:solidFill/a:srgbClr", ns), "val"))
}

test_that("el título de la lámina nativa toma el color del informe", {
  skip_if_not_installed("officer"); skip_if_not_installed("rvg")
  expect_equal(.tc_render(list(base = list(color_titulo_slide = "#122842"))), "122842")
  expect_equal(.tc_render(list(base = list(args = list(color_titulo_slide = "#4f9c3f")))), "4F9C3F")
})

test_that("sin color del informe sigue el coral del estándar y la opción no queda puesta", {
  skip_if_not_installed("officer"); skip_if_not_installed("rvg")
  expect_equal(.tc_render(), toupper(sub("^#", "", .std_color("coral"))))
  expect_equal(.tc_render(list(base = list(color_titulo_slide = "rojo"))), toupper(sub("^#", "", .std_color("coral"))))
  expect_null(getOption("prosecnur.lam_titulo_color"))
})
