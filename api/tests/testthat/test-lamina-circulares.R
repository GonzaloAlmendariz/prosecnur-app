# Torta (lámina 69) y dona (lámina 70) con formas nativas (ADR 0093, N6).

.ci_xml <- function(doc) { out <- tempfile(fileext = ".pptx"); print(doc, target = out); xml2::read_xml(unz(out, sprintf("ppt/slides/slide%d.xml", length(doc)))) }
.ci_txt <- function(xml, n) xml2::xml_text(xml2::xml_find_all(xml, sprintf("//p:sp[p:nvSpPr/p:cNvPr[@name='%s']]", n)))
.ci_doc <- function() officer::read_pptx(system.file("plantillas", "plantilla_16_9.pptx", package = "prosecnurapp"))

test_that("los ángulos de PowerPoint arrancan a las 12 y giran en sentido horario", {
  expect_identical(.lam_angulo_ppt(0), 270L * 60000L)                         # las 12
  expect_identical(.lam_angulo_ppt(0.25), 0L)                                  # las 3
  expect_identical(.lam_angulo_ppt(0.5), 90L * 60000L)                         # las 6
})

test_that("graficar_pie adjunta su espec con las cifras del redondeo del gráfico", {
  e <- attr(graficar_pie(data.frame(c = c("Sí", "No"), p = c(56, 122) / 178, n = c(56, 122)), "c", "p", var_n = "n", tipo_pie = "pie"), "pulso_espec")
  expect_identical(e$tipo, "pie"); expect_identical(e$forma, "pie")
  expect_identical(e$cifras, c("31%", "69%")); expect_equal(e$total_n, 178)
})

# Gonzalo, 2026-12-23 (galería, G6): "los porcentajes tienen que ser más grandes y en la leyenda que vaya la categoría, no
# el porcentaje". El porcentaje va una sola vez, sobre su porción; la leyenda dice solo la categoría.
test_that("la torta nativa dibuja un sector por porción, la cifra grande dentro o fuera y la leyenda sin porcentaje", {
  e <- attr(graficar_pie(data.frame(c = c("Sí", "No", "NS"), p = c(.6, .33, .07), n = c(60, 33, 7)), "c", "p", var_n = "n", tipo_pie = "pie"), "pulso_espec")
  o <- .lam_laminas_dona_grande(.ci_doc(), e, "Torta", folio = 69, unidad_n = "egresados")
  xml <- .ci_xml(o$doc)
  sec <- xml2::xml_find_all(xml, "//p:sp[p:nvSpPr/p:cNvPr[@name='torta:porcion']]")
  expect_length(sec, 3L)
  expect_identical(unique(xml2::xml_attr(xml2::xml_find_first(sec, ".//a:prstGeom"), "prst")), "pie")
  expect_length(.ci_txt(xml, "torta:cifra_leyenda"), 0L)
  expect_identical(.ci_txt(xml, "torta:rotulo_leyenda"), c("Sí", "No", "NS"))
  textos <- xml2::xml_text(xml2::xml_find_all(xml, "//a:t"))
  for (cf in c("60%", "33%", "7%")) expect_identical(sum(textos == cf), 1L, info = cf)   # cada porcentaje, una sola vez
  expect_length(.ci_txt(xml, "torta:casos"), 0L)
  sz <- xml2::xml_attr(xml2::xml_find_first(xml2::xml_find_all(xml, "//p:sp[p:nvSpPr/p:cNvPr[@name='torta:cifra']]"), ".//a:rPr"), "sz")
  # Dentro van 60% y 33%, a más cuerpo que la cifra de una barra. El umbral de lo que sale es el de las barras apiladas (la
  # cifra a 14 pt no cabe en el arco de su porción, lamina_circular_guia.R): crecer la letra no saca a ninguna.
  geo <- .lam_dona_grande_geo(e); f <- c(.6, .33, .07)
  fuera_14 <- .lam_circular_chicas(e$cifras, f, geo$r * 0.62, .std_pt("cifra"))
  expect_length(sz, sum(!fuera_14))
  expect_true(all(as.numeric(sz) / 100 >= 20), info = paste(sz, collapse = " "))
  skip_if(!any(fuera_14))
  fuera <- xml2::xml_find_all(xml, "//p:sp[p:nvSpPr/p:cNvPr[@name='torta:cifra_fuera']]")
  expect_identical(xml2::xml_text(fuera), "7%")
  expect_identical(xml2::xml_attr(xml2::xml_find_first(fuera, ".//a:rPr"), "sz"), as.character(.LAM_CIRCULAR_SIZE_FUERA * 100))
})

# Gonzalo, 2026-12-24 (galería, G7): los textos grises bajo cada respuesta "deberían ser opcionales, con un interruptor para
# encenderlos (apagados de fábrica)".
test_that("los casos bajo cada respuesta de la leyenda van apagados de fábrica y se encienden con `casos_leyenda`", {
  d <- function(k) data.frame(c = c("Sí", "No", paste("Opción", seq_len(k)))[seq_len(k)], p = rep(1 / k, k), n = rep(10, k))
  espec <- function(k, forma, ...) attr(graficar_pie(d(k), "c", "p", var_n = "n", tipo_pie = forma, ...), "pulso_espec")
  casos <- function(e) {
    pre <- if (identical(e$forma, "pie")) "torta" else "dona"
    .ci_txt(.ci_xml(.lam_laminas_dona_grande(.ci_doc(), e, "Título", unidad_n = "egresados")$doc), paste0(pre, ":casos"))
  }
  for (forma in c("pie", "donut")) {
    expect_length(casos(espec(4, forma)), 0L)
    expect_identical(casos(espec(4, forma, casos_leyenda = TRUE)), rep("10 de 40 egresados", 4L), info = forma)
  }
  # Sin los casos la categoría no pierde cuerpo; con ellos y muchas categorías, cede la letra y no se callan.
  expect_identical(.lam_dona_grande_geo(espec(4, "donut"))$rotulo, 16)
  largo <- .lam_dona_grande_geo(espec(8, "donut", casos_leyenda = TRUE))
  expect_gte(largo$casos, 10)
  # Encendidos sobre un resumen sin conteos, no se inventa ninguno.
  sin_n <- espec(4, "donut", casos_leyenda = TRUE); sin_n$n <- NULL; sin_n$n_casos <- NULL; sin_n$total_n <- NULL
  expect_true(is.na(.lam_dona_grande_geo(sin_n)$casos))
})

test_that("la dona nativa usa arcos, la cifra clave al centro y la lectura con las cifras en negrita", {
  e <- attr(graficar_pie(data.frame(c = c("Sí", "No"), p = c(133, 39) / 172, n = c(133, 39)), "c", "p", var_n = "n", tipo_pie = "donut"), "pulso_espec")
  o <- .lam_laminas_dona(.ci_doc(), e, "Dona", folio = 70, unidad_n = "estudiantes", rotulo_centro = "conoce la misión")
  xml <- .ci_xml(o$doc)
  arc <- xml2::xml_find_all(xml, "//p:sp[p:nvSpPr/p:cNvPr[@name='dona:porcion']]//a:prstGeom")
  expect_identical(unique(xml2::xml_attr(arc, "prst")), "blockArc")
  expect_identical(.ci_txt(xml, "dona:cifra"), "77%")
  b <- xml2::xml_attr(xml2::xml_find_all(xml, "//p:sp[p:nvSpPr/p:cNvPr[@name='dona:lectura']]//a:rPr"), "b")
  expect_true(any(b == "1") && any(b == "0"))
  expect_match(paste(.ci_txt(xml, "dona:lectura"), collapse = ""), "172 estudiantes")
})

test_that("en la ruta real p_pie y p_donut salen nativos, también la torta de cinco porciones (C3: como la dona grande sin hueco)", {
  skip_if_not_installed("officer"); skip_if_not_installed("rvg")
  dat <- data.frame(s = rep(c("1", "2"), c(56, 122)), c5 = rep(c("a", "b", "c", "d", "e"), c(54, 44, 36, 26, 18)), stringsAsFactors = FALSE)
  inst <- list(survey = data.frame(name = c("s", "c5"), type = c("select_one sn", "select_one l5"), list_name = c("sn", "l5"), label = c("¿Tiene título?", "Cinco"),
                                   stringsAsFactors = FALSE),
               choices = data.frame(list_name = c("sn", "sn", rep("l5", 5)), name = c("1", "2", letters[1:5]), label = c("Sí", "No", toupper(letters[1:5])),
                                    stringsAsFactors = FALSE), orders_list = NULL)
  plan <- list(a = p_slide_1_grafico(grafico = p_pie("s"), titulo = "Torta"), b = p_slide_1_grafico(grafico = p_donut("s"), titulo = "Dona"),
               c = p_slide_1_grafico(grafico = p_pie("c5"), titulo = "Cinco porciones"))
  out <- tempfile(fileext = ".pptx")
  suppressMessages(suppressWarnings(reporte_ppt_plan(data = dat, instrumento = inst, plan = plan, path_ppt = out, mensajes_progreso = FALSE)))
  g <- function(k) xml2::xml_attr(xml2::xml_find_all(xml2::read_xml(unz(out, sprintf("ppt/slides/slide%d.xml", k))), "//p:grpSp/p:nvGrpSpPr/p:cNvPr"), "name")
  expect_true("prosecnur:grafico:torta" %in% g(1))
  expect_true("prosecnur:grafico:dona" %in% g(2))
  expect_true("prosecnur:grafico:torta" %in% g(3))
})

# ---- Hallazgos del verificador de N6 (ruta real con datos de borde) ----------

test_that("torta y dona nativas llevan la base; la dona de más de dos porciones o de rótulo largo va nativa en grande", {
  skip_if_not_installed("officer"); skip_if_not_installed("rvg")
  dat <- data.frame(s = rep(c("Sí", "No"), c(133, 39)), q4 = rep(c("A", "B", "C", "D"), 43),
                    l = rep(c("Sí, conoce la misión y los propósitos", "No los conoce"), c(100, 72)), stringsAsFactors = FALSE)
  inst <- list(survey = data.frame(name = c("s", "q4", "l"), type = c("select_one sn", "select_one l4", "select_one ll"), list_name = c("sn", "l4", "ll"),
                                   label = c("¿Conoce?", "Cuatro", "Largo"), stringsAsFactors = FALSE),
               choices = data.frame(list_name = c("sn", "sn", rep("l4", 4), "ll", "ll"), name = c("Sí", "No", "A", "B", "C", "D", "Sí, conoce la misión y los propósitos", "No los conoce"),
                                    label = c("Sí", "No", "A", "B", "C", "D", "Sí, conoce la misión y los propósitos", "No los conoce"), stringsAsFactors = FALSE), orders_list = NULL)
  plan <- list(a = p_slide_1_grafico(grafico = p_pie("s"), titulo = "Torta"), b = p_slide_1_grafico(grafico = p_donut("s"), titulo = "Dona"),
               c = p_slide_1_grafico(grafico = p_donut("q4"), titulo = "Dona de cuatro"), d = p_slide_1_grafico(grafico = p_donut("l"), titulo = "Dona larga"))
  out <- tempfile(fileext = ".pptx")
  suppressMessages(suppressWarnings(reporte_ppt_plan(data = dat, instrumento = inst, plan = plan, path_ppt = out, mensajes_progreso = FALSE)))
  x <- function(k) xml2::read_xml(unz(out, sprintf("ppt/slides/slide%d.xml", k)))
  g <- function(k) xml2::xml_attr(xml2::xml_find_all(x(k), "//p:grpSp/p:nvGrpSpPr/p:cNvPr"), "name")
  expect_match(paste(.ci_txt(x(1), "Base lamina"), collapse = ""), "Base")                   # hallazgo 1
  expect_match(paste(.ci_txt(x(2), "Base lamina"), collapse = ""), "Base")
  expect_identical(.ci_txt(x(1), "torta:cifra"), c("77%", "23%"))
  expect_identical(.ci_txt(x(1), "torta:rotulo_leyenda"), c("Sí", "No"))
  # L4 (CCSS Perfil 2026): la dona de más de dos porciones y la de rótulo largo ya no van por la ruta anterior: se componen
  # nativas en grande, con la leyenda de cifras (test-lamina-dona-lamina-completa.R).
  expect_true("prosecnur:grafico:dona" %in% g(3))                                             # hallazgo 2: cuatro porciones
  expect_true("prosecnur:grafico:dona" %in% g(4))                                             # hallazgo 3: rótulo largo en el centro
})
