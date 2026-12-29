source("setup-load-all.R")

# Gonzalo, 2026-12-29: "todos deben tener el mismo inicio, cosa que cuando pases de lámina en lámina veas que todos inician
# igual; la única excepción es cuando el texto es muy largo y no entra". Al ver "Agua" y "Luz" eligió otro inicio, más a la
# izquierda y también uno solo, para los rótulos cortos. lamina_inicio.R, lamina_pie_capitulo.R.

.ic_plan <- function(presets = NULL, slides = NULL) {
  set.seed(7); n <- 200
  lk <- c("Totalmente en desacuerdo", "En desacuerdo", "De acuerdo", "Totalmente de acuerdo"); pub <- c("Docentes", "Estudiantes")
  medios <- c("Correo", "Instagram", "Página web"); sino <- c("Sí", "No", "No sabe")
  d <- data.frame(m = sample(medios, n, TRUE), s = sample(sino, n, TRUE), e1 = sample(lk, n, TRUE), e2 = sample(lk, n, TRUE), pub = sample(pub, n, TRUE))
  op <- list(m = medios, s = sino, lk = lk, pub = pub)
  inst <- list(survey = data.frame(name = names(d), type = "select_one x", list_name = c("m", "s", "lk", "lk", "pub"),
                                   label = c("Medio", "Conoce la oficina", "Claridad de los requisitos", "Agilidad de los trámites", "Público")),
               choices = do.call(rbind, lapply(names(op), function(l) data.frame(list_name = l, name = op[[l]], label = op[[l]]))), orders_list = NULL)
  slides <- slides %||% list(
    p_slide_seccion(titulo = "Comunicación institucional"),
    p_slide_1_grafico(p_barras_agrupadas("m"), titulo = "Medios"),
    p_slide_1_grafico(p_barras_agrupadas("s"), titulo = "Conocimiento"),
    p_slide_1_grafico(p_barras_agrupadas("m", cruces = "pub"), titulo = "Medios por público"),
    p_slide_1_grafico(p_barras_multiapiladas(modo = "var", vars = c("e1", "e2")), titulo = "Atención"),
    p_slide_1_grafico(p_barras_apiladas("e1", cruces = "pub"), titulo = "Claridad por público"),
    p_slide_1_grafico(p_barras_apiladas("e1"), titulo = "Claridad"))
  out <- tempfile(fileext = ".pptx")
  suppressMessages(suppressWarnings(reporte_ppt_plan(data = d, instrumento = inst, plan = do.call(p_plan, list(slides = slides)), path_ppt = out,
                                                     presets = presets, mensajes_progreso = FALSE)))
  lapply(seq_along(slides), function(k) xml2::read_xml(unz(out, sprintf("ppt/slides/slide%d.xml", k))))
}
.ic_x <- function(xml, nombres) {
  sp <- xml2::xml_find_all(xml, sprintf("//p:sp[%s]", paste(sprintf("p:nvSpPr/p:cNvPr[@name='%s']", nombres), collapse = " or ")))
  min(as.numeric(xml2::xml_attr(xml2::xml_find_first(sp, ".//a:off"), "x"))) / 914400
}
.ic_barras <- c("barra", "barra:pista", "barras:barra", "segmento")
.ic_texto <- function(xml, nombre) xml2::xml_text(xml2::xml_find_all(xml, sprintf("//p:sp[p:nvSpPr/p:cNvPr[@name='%s']]", nombre)))

test_that("todo gráfico con rótulos cortos empieza en el mismo lugar, el inicio corto", {
  skip_if_not_installed("officer")
  m <- .ic_plan()
  expect_equal(vapply(m[-1], .ic_x, 0, nombres = .ic_barras), rep(.std_comp("inicio", "corto"), 6L), tolerance = 0.002)
  expect_length(.ic_texto(m[[2]], "Capitulo lamina"), 0L)   # el capítulo al pie viene apagado
})

test_that("el informe elige el inicio y el capítulo al pie, y ninguna opción queda puesta tras el render", {
  skip_if_not_installed("officer")
  m <- .ic_plan(list(base = list(inicio_grafico = "11", capitulo_pie = "si")))
  expect_equal(vapply(m[-1], .ic_x, 0, nombres = .ic_barras), rep(11 / 2.54, 6L), tolerance = 0.002)
  expect_identical(.ic_texto(m[[4]], "Capitulo lamina"), "Comunicación institucional")
  expect_null(getOption("prosecnur.inicio_grafico_in")); expect_null(getOption("prosecnur.capitulo_pie"))
})

test_that("un rótulo que no entra pasa al escalón siguiente, el mismo para todos", {
  p <- .lam_inicio_pasos(); aire <- .std_comp("inicio", "aire"); x0 <- .std_geom("margen_izq")
  expect_equal(p, .lam_inicio_x() + c(0, 0.6, 1.2))
  expect_true(.lam_inicio_columna(2)$comun); expect_equal(.lam_inicio_columna(2)$x, p[1])
  r <- .lam_inicio_columna(p[2] - aire - x0 - 0.1); expect_equal(r$x, p[2]); expect_false(r$comun); expect_true(r$cabe)
  r <- .lam_inicio_columna(9); expect_equal(r$x, p[3]); expect_false(r$cabe)
  expect_equal(.lam_inicio_columna(2, x_max = 4)$x, 4)   # con un panel al costado, lo que deje el gráfico
})

test_that("el capítulo cede a la base: se corta en palabras enteras y no sale si no queda lugar", {
  expect_identical(.lam_capitulo_recortar("Comunicación", 3, 11), "Comunicación")
  t <- .lam_capitulo_recortar("Comunicación con la comunidad universitaria y sus públicos", 2.6, 11)
  expect_match(t, "\u2026$"); expect_lte(.lam_ancho_tinta(t, 11) + 0.2, 2.6)
  expect_null(.lam_capitulo_recortar("Comunicación con la comunidad universitaria", 0.9, 11))
  plan <- list(list(.slide_type = "g"), list(.slide_type = "section", slots = list(title = "Uno")), list(.slide_type = "g"),
               list(.slide_type = "section", slots = list(title = "Uno punto uno"), meta = list(nivel = "subcapitulo")), list(.slide_type = "g"))
  expect_identical(.lam_capitulos_del_plan(plan), c(NA, NA, "Uno", NA, "Uno"))
})
