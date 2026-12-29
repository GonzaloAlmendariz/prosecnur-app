# Los casos de un público van en letra secundaria junto a su nombre (Gonzalo, 2026-12-29, lámina 82 de DCI: "Este n= podría verse mejor").
source("setup-load-all.R")

.rc_espec <- function(grupos, n) {
  attr(graficar_puntos_comparativos(data.frame(grupo = grupos, porcentaje = seq(40, 90, length.out = length(grupos)), n = n, stringsAsFactors = FALSE),
                                    var_grupo = "grupo", var_valor = "porcentaje", var_n = "n"), "pulso_espec")
}
.rc_laminas <- function(e) {
  doc <- officer::read_pptx(system.file("plantillas/plantilla_16_9.pptx", package = "prosecnurapp")); n0 <- length(doc)
  o <- .lam_laminas_lollipop(doc, e, "Satisfacción por público"); out <- tempfile(fileext = ".pptx"); print(o$doc, target = out)
  lapply(n0 + seq_len(o$partes), function(k) xml2::read_xml(unz(out, sprintf("ppt/slides/slide%d.xml", k))))
}
.rc_rotulos <- function(x) xml2::xml_find_all(x, "//p:sp[p:nvSpPr/p:cNvPr[@name='lollipop:rotulo']]")
.rc_tramos <- function(sp) lapply(xml2::xml_find_all(sp, ".//a:r"), function(r) {
  p <- xml2::xml_find_first(r, "a:rPr")
  list(texto = trimws(xml2::xml_text(xml2::xml_find_first(r, "a:t"))), pt = as.numeric(xml2::xml_attr(p, "sz")) / 100, i = xml2::xml_attr(p, "i"),
       color = xml2::xml_attr(xml2::xml_find_first(p, "a:solidFill/a:srgbClr"), "val"))
})

test_that("con pocos públicos el nombre va solo y sus casos debajo, más chicos, en cursiva y en gris", {
  skip_if_not_installed("officer")
  sp <- .rc_rotulos(.rc_laminas(.rc_espec(c("Docentes", "Estudiantes", "Administrativos"), c(12, 289, 1627)))[[1]])
  t <- .rc_tramos(sp[[3]])
  expect_identical(vapply(t, `[[`, "", "texto"), c("Administrativos", "N = 1,627"))
  expect_lt(t[[2]]$pt, t[[1]]$pt); expect_identical(c(t[[1]]$i, t[[2]]$i), c("0", "1"))
  expect_identical(t[[2]]$color, .lam_hex(.std_color("texto_suave")))
  expect_length(xml2::xml_find_all(sp[[3]], ".//a:br"), 1L)
})

test_that("con filas bajas los casos van en la misma línea, igual en todas las láminas del gráfico, y ningún rótulo pisa al siguiente", {
  skip_if_not_installed("officer")
  for (k in c(2L, 5L, 9L, 10L, 14L, 20L)) {
    x <- .rc_laminas(.rc_espec(paste("Facultad número", seq_len(k)), 1000 + seq_len(k)))
    br <- unlist(lapply(x, function(l) lengths(lapply(.rc_rotulos(l), function(sp) xml2::xml_find_all(sp, ".//a:br")))))
    expect_length(br, k); expect_length(unique(br), 1L)
    if (k <= 5L) expect_identical(unique(br), 1L)
    if (k == 14L) expect_identical(unique(br), 0L)
    for (l in x) {
      f <- .lam_geom_formas(l); f <- f[f$nombre == "lollipop:rotulo", ]
      expect_true(all(utils::head(f$y + f$h - 0.05, -1) <= utils::tail(f$y + 0.05, -1) + 1e-6), info = k)   # la tinta, sin los márgenes del cuadro
    }
  }
})

test_that("las leyendas escriben los casos aparte del nombre, aunque el nombre traiga paréntesis", {
  expect_identical(.lam_leyenda_casos(c("Docentes (n = 115, 93%)", "Sede (Lima) (139)", "Egresados"), c("Docentes", "Sede (Lima)", "Egresados")),
                   c("(n = 115, 93%)", "(139)", ""))
  lz <- .lam_lienzo(); .lam_puntos_leyenda(lz, 1, 1, c("Docentes (52)", "Egresados"), c("#112233", "#445566"), c("ellipse", "rect"), c("Docentes", "Egresados"))
  t <- grep("leyenda:texto", unlist(lz$formas), value = TRUE)
  expect_identical(lengths(regmatches(t, gregexpr("<a:r>", t, fixed = TRUE))), c(2L, 1L))
  expect_identical(lengths(regmatches(t, gregexpr(' i="1" ', t, fixed = TRUE))), c(1L, 0L))
})

test_that("en el Word y en un panel los casos van debajo del nombre", {
  e <- .rc_espec(c("Docentes", "Estudiantes de la maestría en gestión de la comunicación"), c(12, 289))
  l <- .word_barras_rotulos(e); expect_identical(sub(".*\n", "", l), c("N = 12", "N = 289")); expect_identical(sub("\n.*", "", l)[1], "Docentes")
  capas <- lapply(.word_grafico(structure(ggplot2::ggplot(), pulso_espec = e))$layers, function(k) k$data)
  expect_true(any(vapply(capas, function(d) is.data.frame(d) && identical(d$casos, c("N = 12", "N = 289")), TRUE)))
  lz <- .lam_lienzo(); .lam_barras_h(lz, e, 1, 1, 6, fila = 1, g = 0.3, wlab = 2.4, size = 12)
  r <- grep('name="rotulo"', unlist(lz$formas), value = TRUE)
  expect_true(all(grepl("<a:br>", r, fixed = TRUE)) && grepl(">Docentes</a:t>", r[1], fixed = TRUE) && grepl(">N = 12</a:t>", gsub("\u00a0", " ", r[1]), fixed = TRUE))
})
