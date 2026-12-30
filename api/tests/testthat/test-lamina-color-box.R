# Gonzalo, 2026-12-23 (galería, K4): "que el color del Top Two Box sea editable". Sale de un solo lugar (lamina_color_box.R):
# el del gráfico, el del informe o el verde del estándar.

.cb_verde <- sub("#", "", .std_color("verde_top_two_box")); .cb_informe <- "7B3FA0"; .cb_grafico <- "CA5651"
.cb_presets <- function(color = NULL) { p <- .ola2_presets(); p$base$args$color_top_two_box <- color; p }

test_that("sin elección el Top Two Box va en el verde del estándar y la opción del informe no queda puesta tras el render", {
  skip_if_not_installed("officer")
  expect_identical(.color_top_two_box(), .std_color("verde_top_two_box"))
  m <- .tp_mazo(list(p_slide_1_grafico(titulo = "Gestión", grafico = .tp_escala(1:2))), .cb_presets("#7B3FA0"))
  expect_identical(.tp_color(m[[1]], "box:cifra"), .cb_informe)
  expect_null(getOption("prosecnur.color_top_two_box"))
  m <- .tp_mazo(list(p_slide_1_grafico(titulo = "Gestión", grafico = .tp_escala(1:2))))
  expect_identical(.tp_color(m[[1]], "box:cifra"), .cb_verde)
})

test_that("el color del gráfico manda sobre el del informe en cada lámina que dibuja la columna, rótulo y cifra", {
  skip_if_not_installed("officer")
  cor <- "#CA5651"; doc <- c("docentes", "estudiantes")
  laminas <- list(
    una = p_slide_1_grafico(titulo = "Una", grafico = .tp_afirmaciones(1, color_barra_extra = cor)),
    varias = p_slide_1_grafico(titulo = "Varias", grafico = .tp_afirmaciones(1:3, color_barra_extra = cor)),
    publicos = p_slide_1_grafico(titulo = "Públicos", grafico = .tp_escala(1:2, color_barra_extra = cor)),
    panel = p_slide_2_graficos_vertical(titulo = "Panel", superior = .tp_afirmaciones(1:2, color_barra_extra = cor), inferior = p_barras_agrupadas("estudiantes$sn")),
    con_btb = p_slide_1_grafico(titulo = "Con Bottom", grafico = .tp_escala(1, doc, color_barra_extra = cor, barra_extra = list("top2box", "bottom2box"),
                                                                              bottom2box_labels = c("Totalmente en desacuerdo", "En desacuerdo"))),
    del_informe = p_slide_1_grafico(titulo = "Informe", grafico = .tp_afirmaciones(1:3)))
  m <- .tp_mazo(unname(laminas), .cb_presets("#7B3FA0")); names(m) <- names(laminas)
  for (nm in names(m)) for (pieza in c("box:rotulo", "box:cifra")) {
    expect_identical(.tp_color(m[[nm]], pieza), if (nm == "del_informe") .cb_informe else .cb_grafico, info = paste(nm, pieza))
  }
  # El Bottom Two Box conserva su naranja.
  expect_identical(.tp_color(m$con_btb, "box2:cifra"), sub("#", "", toupper(.std_color("naranja_bottom_two_box_texto"))))
})

test_that("la columna con llave y el mapa de calor por cruce leen el mismo color", {
  e <- .nor_espec(1); e$tono_box <- "#CA5651"
  expect_identical(.color_top_two_box(e), "#CA5651")
  for (f in c("lamina_columna_llave.R", "lamina_filtro_sub.R", "lamina_paneles.R", "lamina_escala.R", "graficos_heatmap_top2box.R")) {
    ruta <- testthat::test_path("..", "..", "R", f); skip_if_not(file.exists(ruta))
    expect_false(any(grepl('verde_top_two_box', readLines(ruta, warn = FALSE), fixed = TRUE)), info = f)   # nadie lo vuelve a fijar
  }
})

test_that("un color de otro tipo o mal escrito no cambia nada, y uno sin almohadilla vale", {
  p <- structure(list(), pulso_espec = list(tipo = "escala", sub = list(a = 1)))
  for (malo in list(NULL, "", "verde", "#12", NA, list())) expect_identical(.con_color_box(p, list(color_barra_extra = malo)), p)
  q <- attr(.con_color_box(p, list(color_barra_extra = "ca5651")), "pulso_espec")
  expect_identical(q$tono_box, "#CA5651"); expect_identical(q$sub$tono_box, "#CA5651")
  b <- structure(list(), pulso_multilista = list(bloques = list(list(espec = list(tipo = "escala")), list(espec = list(tipo = "escala")))))
  b <- attr(.con_color_box(b, list(color_barra_extra = "#ca5651")), "pulso_multilista")$bloques
  expect_identical(vapply(b, function(x) x$espec$tono_box, ""), rep("#CA5651", 2))
})

test_that("el informe valida su color y lo entrega a los presets; la tarjeta lo ofrece en los tres gráficos con esa columna", {
  expect_error(.ec_formato_informe_validar(list(color_top_two_box = "verde")), "debe ser un color")
  p <- .graficos_formato_informe_presets(list(), list(formato_informe = list(color_top_two_box = "#7B3FA0")))
  expect_identical(p$base$color_top_two_box, "#7B3FA0")
  for (g in c("p_barras_apiladas", "p_barras_multiapiladas", "p_heatmap_cruce")) {
    a <- Filter(function(x) identical(x$name, "color_barra_extra"), .GRAFICADORES_META[[g]]$args)
    expect_length(a, 1L); expect_identical(a[[1]]$tipo_input, "color"); expect_true(isTRUE(a[[1]]$via_overrides))
  }
  expect_true("color_barra_extra" %in% .GRAFICOS_ARGS_ESPEJO_OVERRIDES)
})

test_that("el Word dibuja la escala con el mismo color", {
  e <- .nor_espec(3); e$tono_box <- "#CA5651"
  capas <- suppressWarnings(ggplot2::ggplot_build(.word_g_escala(e)))$data
  tx <- Filter(function(l) "label" %in% names(l) && any(as.character(l$label) %in% e$box$cifras), capas)
  expect_true(any(vapply(tx, function(l) "#CA5651" %in% toupper(l$colour), TRUE)))
})
