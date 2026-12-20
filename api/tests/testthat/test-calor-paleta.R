# Paleta y color del mapa de calor (Gonzalo, 2026-12-20; lamina_calor_paleta.R).

test_that("de fábrica el mapa de calor va en azul y continuo; lo desconocido cae a fábrica", {
  expect_identical(.lam_calor_modo(NULL), list(paleta = "azul", color = "continuo"))
  expect_identical(.lam_calor_modo(list(paleta = "LIKERT", color = "tramos")), list(paleta = "likert", color = "tramos"))
  expect_identical(.lam_calor_modo(list(paleta = "rojo", color = "a rayas")), list(paleta = "azul", color = "continuo"))
})

test_that("por tramos usa los cinco colores; continuo interpola entre ellos y respeta los extremos", {
  az <- .lam_calor_tramos("azul"); lk <- .lam_calor_tramos("likert")
  expect_length(lk, 5L)
  expect_identical(lk, unlist(.std_paleta("calor_likert")$tramos))
  tr <- list(paleta = "likert", color = "tramos"); co <- list(paleta = "likert", color = "continuo")
  expect_identical(.lam_calor_color(c(50, 59, 80), 50, 80, tr), lk[c(1, 2, 5)])
  ext <- .lam_calor_color(c(50, 80), 50, 80, co)
  expect_identical(toupper(ext), toupper(lk[c(1, 5)]))
  medio <- .lam_calor_color(c(60, 61), 50, 80, co)
  expect_false(identical(medio[1], medio[2]))   # dos cifras vecinas ya no comparten tono
  expect_false(any(medio %in% c(lk, az)))
})

test_that("la paleta Likert no tiene gris en el centro (se veía apagada)", {
  rgb <- grDevices::col2rgb(.lam_calor_color(seq(50, 80, 2), 50, 80, list(paleta = "likert", color = "continuo")))
  # Saturación: diferencia entre el canal mayor y el menor; un gris la tiene cerca de 0.
  expect_true(all(apply(rgb, 2, function(x) max(x) - min(x)) >= 40))
})

test_that("los overrides de la tarjeta llegan a la especificación del mapa de calor", {
  g <- ggplot2::ggplot()
  attr(g, "pulso_espec") <- list(tipo = "heatmap_dim", rango = c(50, 80))
  e <- attr(.calor_aplicar_mandos(g, list(paleta_calor = "likert", color_calor = "tramos")), "pulso_espec")
  expect_identical(c(e$paleta, e$color), c("likert", "tramos"))
  e0 <- attr(.calor_aplicar_mandos(g, list()), "pulso_espec")
  expect_identical(c(e0$paleta, e0$color), c("azul", "continuo"))
  otro <- ggplot2::ggplot(); attr(otro, "pulso_espec") <- list(tipo = "radar")
  expect_identical(attr(.calor_aplicar_mandos(otro, list(paleta_calor = "likert")), "pulso_espec"), list(tipo = "radar"))
})

test_that("la lámina pinta con la paleta y el color de la especificación, y la escala continua es una franja", {
  V <- matrix(c(52, 60, 67, 78), 2, dimnames = list(c("A", "B"), c("X", "Y")))
  espec <- list(version = "heatmap/1", tipo = "heatmap_dim", filas = c("A", "B"),
                columnas = data.frame(rotulo = c("X", "Y"), n = NA_real_), valores = V, col_total = NA_integer_,
                bloques = list(), rango = c(50, 80), rotulo_escala = "%", paleta = "likert", color = "continuo")
  lamina <- function(espec) {
    doc <- officer::read_pptx(system.file("plantillas", "plantilla_16_9.pptx", package = "prosecnurapp"))
    o <- .lam_laminas_heatmap_dim(doc, espec, "Prueba")
    out <- tempfile(fileext = ".pptx"); print(o$doc, target = out)
    xml2::read_xml(unz(out, sprintf("ppt/slides/slide%d.xml", length(o$doc))))
  }
  tramos_de <- function(xml) length(xml2::xml_find_all(xml, "//p:sp[p:nvSpPr/p:cNvPr[@name='calor:escala_tramo']]"))
  rellenos <- function(xml) toupper(xml2::xml_attr(xml2::xml_find_all(xml,
    "//p:sp[p:nvSpPr/p:cNvPr[@name='calor:celda']]/p:spPr/a:solidFill/a:srgbClr"), "val"))
  co <- lamina(espec)
  modo <- list(paleta = "likert", color = "continuo")
  expect_identical(rellenos(co), toupper(sub("^#", "", .lam_calor_color(c(52, 67, 60, 78), 50, 80, modo))))
  expect_identical(tramos_de(co), 60L)
  espec$color <- "tramos"
  tr <- lamina(espec)
  expect_identical(tramos_de(tr), 5L)
  expect_identical(rellenos(tr), toupper(sub("^#", "", .lam_calor_tramos("likert")[c(1, 3, 2, 5)])))
})

test_that("la imagen de respaldo también respeta paleta y color (mapas que no caben en la lámina nativa)", {
  df <- data.frame(x = factor(1:4), y = factor(1), v = c(52, 60, 67, 78))
  g <- ggplot2::ggplot(df, ggplot2::aes(.data$x, .data$y, fill = .data$v)) + ggplot2::geom_tile() +
    ggplot2::scale_fill_gradientn(colours = c("#FFFFFF", "#000000"), limits = c(50, 80))
  attr(g, "pulso_espec") <- list(tipo = "heatmap_dim", rango = c(50, 80))
  relleno <- function(ov) toupper(substr(ggplot2::layer_data(.calor_aplicar_mandos(g, ov))$fill, 1, 7))
  lk <- toupper(.lam_calor_tramos("likert"))
  expect_identical(relleno(list(paleta_calor = "likert", color_calor = "tramos")), lk[c(1, 2, 3, 5)])
  co <- relleno(list(paleta_calor = "likert", color_calor = "continuo"))
  expect_false(any(co[2:3] %in% lk))
  expect_false(any(relleno(list()) %in% c("#FFFFFF", "#000000")))   # de fábrica toma la azul, no la escala original
})
