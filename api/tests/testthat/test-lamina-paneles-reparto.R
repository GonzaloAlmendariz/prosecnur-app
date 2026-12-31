# Dos gráficos lado a lado (DCI, lámina 77, 2026-12-28): la pregunta común una vez, el alto repartido y un pie que cuenta a
# los públicos de los dos paneles. lamina_paneles_reparto.R.

.pr_espec <- function(n) {
  d <- data.frame(item = paste0("a", seq_len(n)), actor = paste("Grupo", seq_len(n)), N = 100, s1 = .7, s2 = .3)
  preparar_escala(d, "item", "N", c("s1", "s2"), c(s1 = "Sí", s2 = "No"), var_etiqueta_categoria = "actor", colores_grupos = list("Sí" = "#081F5C", "No" = "#9DC3E6"))
}
.pr_formas <- function(n, preguntas, titulo = "Conocimiento de la misión") {
  doc <- .lam_laminas_paneles(officer::read_pptx(system.file("plantillas", "plantilla_16_9.pptx", package = "prosecnurapp")), lapply(n, .pr_espec), preguntas,
                              "p_slide_2_graficos", titulo, base = "Base: 100", folio = 1)
  sp <- xml2::xml_find_all(doc$slide$get_slide(doc$cursor)$get(), "//p:grpSp/p:sp"); v <- function(e, a) as.numeric(xml2::xml_attr(xml2::xml_find_first(sp, paste0("p:spPr/a:xfrm/", e)), a)) / 914400
  data.frame(nombre = xml2::xml_attr(xml2::xml_find_first(sp, "p:nvSpPr/p:cNvPr"), "name"), x = v("a:off", "x"), y = v("a:off", "y"), w = v("a:ext", "cx"), h = v("a:ext", "cy"), texto = xml2::xml_text(sp))
}
.pr_de <- function(f, n) f[f$nombre == n, , drop = FALSE]

test_that("la pregunta que comparten los dos paneles va una vez y a todo el ancho", {
  f <- .pr_de(.pr_formas(c(3, 3), list("¿Conoce la misión?", "¿Conoce la misión?")), "panel:pregunta")
  expect_identical(f$texto, "¿Conoce la misión?"); expect_gt(f$w, 11)
  expect_equal(nrow(.pr_de(.pr_formas(c(3, 3), list("¿Conoce la misión?", "¿Conoce la visión?")), "panel:pregunta")), 2L)
  # La que ya es el título de la lámina no se escribe.
  expect_equal(nrow(.pr_de(.pr_formas(c(3, 3), list("Conocimiento de la misión", "Conocimiento de la misión")), "panel:pregunta")), 0L)
})

test_that("el conjunto queda centrado, la leyenda sigue a las barras y los dos paneles terminan juntos", {
  for (n in list(c(2, 2), c(3, 3), c(2, 3), c(4, 3), c(6, 5))) {
    f <- .pr_formas(n, list("¿Conoce la misión?", "¿Conoce la visión?")); b <- .pr_de(f, "segmento"); info <- paste(n, collapse = "-")
    expect_gt(nrow(b), 0L)
    izq <- b[b$x < 6.6, ]; der <- b[b$x > 7, ]
    expect_equal(max(izq$y), max(der$y), tolerance = 0.01, info = info); expect_equal(min(izq$y), min(der$y), tolerance = 0.01, info = info)
    ley <- min(.pr_de(f, "leyenda:texto")$y); fin <- max(b$y + b$h)
    expect_lt(ley - fin, 0.6); expect_gt(ley - fin, 0.05)
    arriba <- min(.pr_de(f, "panel:pregunta")$y) - .std_geom("zona_datos_y0"); abajo <- .std_geom("leyenda_y") + 0.26 - (ley + 0.3)
    expect_lt(abs(arriba - abajo), 0.15)
  }
})

test_that("con dos filas contra cuatro, las dos van al centro del alto de las otras", {
  b <- .pr_de(.pr_formas(c(2, 4), list("a", "b")), "segmento"); centro <- function(d) (min(d$y) + max(d$y + d$h)) / 2
  expect_equal(centro(b[b$x < 6.6, ]), centro(b[b$x > 7, ]), tolerance = 0.02)
})

test_that("el pie cuenta a los públicos de los dos gráficos aunque comparen con `vars`", {
  expect_identical(.base_vars_de_elemento(list(var = "doc$p1", vars = list("x"))), "doc$p1")
  expect_identical(.base_vars_de_elemento(list(vars = list(Tema = c("doc$p1", "est$p1")))), c("doc$p1", "est$p1"))
  expect_identical(.base_vars_de_elemento(list(bloques = list(list(vars = list("doc$p1")), list(var = "est$p2")))), c("doc$p1", "est$p2"))
  expect_length(.base_vars_de_elemento(list(titulo = "x")), 0L)
})

test_that("la exclusión de un panel no se dice de toda la lámina si el otro panel muestra a ese grupo", {
  els <- list(list(), list(.excluir_grupos_aplicado = list(rotulos = "Estudiantes de posgrado")))
  r <- .base_exclusiones_de_lamina(els, list(c("Estudiantes de pregrado", "Estudiantes de posgrado"), "Docentes"), "Excluye el grupo Estudiantes de posgrado.")
  expect_null(r$nota); expect_length(r$els[[2]]$.excluir_grupos_aplicado$rotulos, 0L)
  # Si ningún panel lo muestra, se dice.
  r <- .base_exclusiones_de_lamina(els, list("Estudiantes de pregrado", "Docentes"), "Excluye el grupo Estudiantes de posgrado.")
  expect_identical(r$nota, "Excluye el grupo Estudiantes de posgrado."); expect_identical(r$els[[2]]$.excluir_grupos_aplicado$rotulos, "Estudiantes de posgrado")
  els[[2]]$.excluir_grupos_aplicado$rotulos <- c("Estudiantes de posgrado", "Egresados")
  expect_identical(.base_exclusiones_de_lamina(els, list("Estudiantes de posgrado", "Docentes"), "Excluye los grupos Estudiantes de posgrado y Egresados.")$nota, "Excluye el grupo Egresados.")
})
