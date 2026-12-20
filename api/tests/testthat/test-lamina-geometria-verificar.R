source("setup-load-all.R")

# Verificador de geometría del mazo escrito (lamina_geometria_verificar.R): cada regla con el caso que la pone roja.

.fx_forma <- function(nombre, tipo, x, y, w, h, texto = "", pt = 12, relleno = FALSE, align = "l", anclaje = "t") {
  data.frame(nombre = nombre, tipo = tipo, x = x, y = y, w = w, h = h, relleno = relleno, visible = TRUE, texto = texto, color = "081F5C",
             pt = pt, bold = FALSE, align = align, anclaje = anclaje, ajuste = "square", stringsAsFactors = FALSE)
}

test_that("dos textos cuya tinta se pisa son un choque; separados, no", {
  a <- .fx_forma("a", "texto", 1, 1, 3, 0.4, "Totalmente de acuerdo")
  b <- .fx_forma("b", "texto", 1, 1.15, 3, 0.4, "Empleadores")
  expect_identical(.lam_geom_choques(rbind(a, b), 13.333, 7.5)$regla, "texto_sobre_texto")
  b$y <- 1.6
  expect_equal(nrow(.lam_geom_choques(rbind(a, b), 13.333, 7.5)), 0)
})

test_that("la tinta cuenta las líneas que parte el texto, no el alto del cuadro", {
  titulo <- .fx_forma("Titulo lamina", "texto", 0.5, 0.4, 6, 0.5, strrep("Una frase larga de título ", 6), pt = 24)
  sub <- .fx_forma("Subtitulo lamina", "texto", 0.5, 1.2, 6, 0.4, "Pregunta", pt = 16)
  expect_gt(.lam_geom_tinta(titulo)[["h"]], 1)
  expect_identical(.lam_geom_choques(rbind(titulo, sub), 13.333, 7.5)$regla, "texto_sobre_texto")
})

test_that("un texto a medias sobre una barra choca; entero dentro de su segmento, no", {
  barra <- .fx_forma("segmento", "forma", 2, 3, 4, 0.44, relleno = TRUE)
  dentro <- .fx_forma("cifra", "texto", 3, 3.02, 1, 0.4, "40%", align = "ctr")
  expect_equal(nrow(.lam_geom_choques(rbind(barra, dentro), 13.333, 7.5)), 0)
  cruza <- .fx_forma("cifra_fuera", "texto", 3, 2.85, 1, 0.3, "5%", align = "ctr")
  expect_identical(.lam_geom_choques(rbind(barra, cruza), 13.333, 7.5)$regla, "texto_sobre_forma")
})

test_that("una forma o una tinta fuera de la lámina se marca; el mismo texto dos veces en el mismo lugar es duplicado", {
  expect_identical(.lam_geom_choques(.fx_forma("tabla", "forma", 12, 1, 3, 1), 13.333, 7.5)$regla, "fuera")
  ancho <- .fx_forma("leyenda", "texto", 11, 6, 6, 0.3, "Totalmente de acuerdo con la afirmación")
  expect_identical(.lam_geom_choques(ancho, 13.333, 7.5)$regla, "fuera")
  f <- .fx_forma("tx1", "texto", 2, 2, 1.5, 0.3, "Facultad")
  expect_identical(.lam_geom_choques(rbind(f, f), 13.333, 7.5)$regla, "texto_duplicado")
  halo <- f; halo$color <- "FFFFFF"; halo$x <- 2.01
  expect_equal(nrow(.lam_geom_choques(rbind(halo, f), 13.333, 7.5)), 0)
})

test_that("una lámina de escala compuesta por el motor sale sin choques al leerla del .pptx", {
  niv <- c(t1 = "Totalmente en desacuerdo", t2 = "En desacuerdo", t3 = "De acuerdo", t4 = "Totalmente de acuerdo", t5 = "SIN INF")
  d <- data.frame(item = sprintf("p%02d", 1:4), N = 51, t1 = 0.1, t2 = 0.2, t3 = 0.3, t4 = 0.4, t5 = 0, rotulo = sprintf("Competencia %d", 1:4))
  e <- preparar_escala(d, "item", "N", paste0("t", 1:5), niv, var_etiqueta_categoria = "rotulo",
                       colores_grupos = as.list(setNames(.std_paleta("likert"), niv)), barra_extra_preset = "top2box", top2box_labels = niv[3:4])
  doc <- officer::read_pptx(system.file("plantillas", "plantilla_16_9.pptx", package = "prosecnurapp"))
  o <- suppressMessages(.lam_laminas_escala(doc, e, "Comunicación", folio = 1))
  p <- withr::local_tempfile(fileext = ".pptx")
  print(o$doc, target = p)
  g <- .lam_verificar_geometria(p)
  expect_equal(nrow(g), 0, info = paste(g$regla, g$a, g$b, collapse = "\n"))
  formas <- .lam_geom_formas(o$doc$slide$get_slide(o$doc$cursor)$get())
  expect_true(any(formas$nombre == "segmento" & formas$relleno))
})
