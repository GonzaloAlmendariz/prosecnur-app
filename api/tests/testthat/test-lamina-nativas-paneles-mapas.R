source("setup-load-all.R")

# Todos los gráficos del PPT en piezas nativas (Gonzalo, 2026-12-20): el conteo de piezas no nativas, el último recurso de
# las categóricas en paneles chicos, las disposiciones leídas de las ranuras del estándar y el mapa escrito con piezas.

.mazo_con <- function(dibujar) {
  doc <- officer::read_pptx(); doc <- officer::add_slide(doc, layout = "Title and Content", master = "Office Theme")
  doc <- dibujar(doc)
  path <- withr::local_tempfile(fileext = ".pptx", .local_envir = parent.frame())
  print(doc, target = path); path
}

test_that("el conteo ve el gráfico de respaldo y no cuenta las piezas del motor", {
  g <- ggplot2::ggplot(data.frame(x = c("a", "b"), y = 1:2), ggplot2::aes(x, y)) + ggplot2::geom_col()
  con_rvg <- .mazo_con(function(doc) officer::ph_with(doc, rvg::dml(ggobj = g), location = officer::ph_location(left = 1, top = 1, width = 4, height = 3)))
  n <- .lam_contar_no_nativas(con_rvg)
  expect_equal(nrow(n), 1L); expect_gt(n$rvg, 0)

  nativo <- .mazo_con(function(doc) { lz <- .lam_lienzo(); .lam_caja(lz, 1, 1, 2, 0.3, "#0A1F5C", nombre = "barra"); .lam_txt(lz, "52%", 3.1, 1, 0.8, 0.3, nombre = "cifra")
    .lam_agrupar(doc, lz) })
  expect_equal(nrow(.lam_contar_no_nativas(nativo)), 0L)
})

test_that("una categórica de seis opciones largas que no cabe en su celda va en barras ajustadas, no al respaldo", {
  espec <- list(tipo = "categorica", largos = c(0.13, 0.14, 0.19, 0.20, 0.20, 0.13), cifras = c("13%", "14%", "19%", "20%", "20%", "13%"),
                rotulos = paste(c("Quinto", "Sexto", "Séptimo", "Octavo", "Noveno", "Décimo"), "ciclo (tercer año de estudios)"))
  base <- .lam_panel_geo(espec, 0.5, 1.6, 3.9, 1.8, pregunta = "Nivel curricular del estudiante")
  expect_false(isTRUE(base$cabe))   # la regla del recetario (la que leen las compuertas) no lo deja: antes iba con su ggplot
  geo <- .lam_panel_geo_dibujo(espec, 0.5, 1.6, 3.9, 1.8, pregunta = "Nivel curricular del estudiante")
  expect_true(isTRUE(geo$cabe)); expect_true(isTRUE(geo$ajustada)); expect_identical(geo$tipo, "barras")
  expect_gte(geo$size, .LAM_AJUSTADO_PISO_PT)
  # Lo que dibuja cabe en la celda: seis filas desde y0 sin pasar el fondo.
  expect_lte(geo$y0 + 6 * geo$fila, 1.6 + 1.8 + 1e-6)
  expect_true(all(vapply(espec$rotulos, function(r) .lam_alto_tinta(r, geo$wlab, geo$size, FALSE), 0) - 0.1 <= geo$fila))
  # Lo que ya cabía no cambia.
  ancha <- .lam_panel_geo_dibujo(espec, 0.5, 1.6, 12, 4.6, pregunta = "Nivel curricular del estudiante")
  expect_null(ancha$ajustada)
})

test_that("fila de tres, asimétrico, uno sobre otro y gráfico con texto salen de las ranuras del estándar", {
  for (tipo in c("graficos_3_fila", "graficos_2_asimetrico", "graficos_2_vertical", "text_r", "text_l")) {
    geo <- .lam_mixta_geo(tipo)
    expect_false(is.null(geo), info = tipo)
    for (p in geo$paneles) expect_lte(p$y + p$h, .std_geom("contenido_y1") + 1e-6)
  }
  expect_length(.lam_mixta_geo("graficos_3_fila")$paneles, 3L)
  expect_length(.lam_mixta_geo("graficos_3_fila")$filetes, 2L)
  tr <- .lam_mixta_geo("text_r"); expect_length(tr$paneles, 1L); expect_gt(tr$texto$x, tr$paneles[[1]]$x + tr$paneles[[1]]$w)
  tl <- .lam_mixta_geo("text_l"); expect_lt(tl$texto$x + tl$texto$w, tl$paneles[[1]]$x)
  v <- .lam_mixta_geo("graficos_2_vertical"); expect_lte(v$paneles[[1]]$y + v$paneles[[1]]$h, v$paneles[[2]]$y)
})

test_that("el recorte al marco del mapa deja el polígono dentro y los trazos en tramos", {
  r <- .lam_recortar_poligono(c(-1, 2, 2, -1), c(-1, -1, 2, 2), c(0, 1, 0, 1))
  expect_true(all(r$x >= 0 & r$x <= 1 & r$y >= 0 & r$y <= 1)); expect_gte(length(r$x), 4L)
  dentro <- .lam_recortar_poligono(c(0.2, 0.8, 0.5), c(0.2, 0.2, 0.8), c(0, 1, 0, 1))
  expect_equal(dentro$x, c(0.2, 0.8, 0.5))
  tr <- .lam_recortar_trazo(c(0.1, 0.2, 5, 0.3, 0.4), c(0.1, 0.2, 5, 0.3, 0.4), c(0, 1, 0, 1))
  expect_length(tr, 2L)
})

test_that("el mapa se escribe con piezas nativas: áreas, trazos, puntos y rótulos, sin rvg", {
  d <- data.frame(x = c(0, 1, 1, 0, 1, 2, 2, 1), y = c(0, 0, 1, 1, 0, 0, 1, 1), group = rep(c("a", "b"), each = 4), fill = rep(c("#0A1F5C", "#9DB4D6"), each = 4))
  g <- ggplot2::ggplot() +
    ggplot2::annotate("rect", xmin = 0, xmax = 2, ymin = 0, ymax = 1, fill = "#E6EEF5") +
    ggplot2::geom_polygon(data = d, ggplot2::aes(x, y, group = group, fill = fill), colour = "#FFFFFF", linewidth = 0.3) +
    ggplot2::annotate("segment", x = 0.5, y = 0.5, xend = 0.3, yend = 0.2, colour = "#C0504D") +
    ggplot2::annotate("point", x = 0.5, y = 0.5, shape = 21, size = 1.8, fill = "#C0504D", colour = "#FFFFFF") +
    ggplot2::annotate("text", x = 0.3, y = 0.15, label = "Facultad", vjust = 1, fontface = "bold", colour = "#C0504D") +
    ggplot2::scale_fill_identity() + ggplot2::coord_fixed(xlim = c(0, 2), ylim = c(0, 1), expand = FALSE) + ggplot2::theme_void()
  lz <- .lam_gg_a_piezas(g, 1, 1, 4, 2)
  expect_false(is.null(lz))
  nombres <- vapply(lz$formas, function(f) sub('.*name="([^"]*)".*', "\\1", substr(f, 1, 200)), "")
  expect_equal(sum(nombres == "mapa:area"), 2L)
  expect_true(all(c("mapa:fondo", "mapa:trazo", "mapa:punto", "mapa:rotulo") %in% nombres))
  # El área izquierda ocupa la mitad izquierda del rectángulo de la lámina (x de 1 a 3 in).
  bb <- lz$cajas[[which(nombres == "mapa:area")[1]]]
  expect_equal(unname(bb[c(1, 3)]), c(1, 3), tolerance = 1e-3)
  path <- .mazo_con(function(doc) .lam_mapa_colocar(doc, g, 1, 1, 4, 2))
  expect_equal(nrow(.lam_contar_no_nativas(path)), 0L)
  # Una capa que no se sabe escribir deja el dibujo anterior.
  expect_null(.lam_gg_a_piezas(g + ggplot2::geom_tile(data = data.frame(x = 1, y = 0.5), ggplot2::aes(x, y)), 1, 1, 4, 2))
})
