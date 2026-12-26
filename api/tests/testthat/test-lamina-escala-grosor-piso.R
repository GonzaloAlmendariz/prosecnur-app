# N1 (Renzo, 2026-10-22): «barras muy delgadas». Decisión del usuario: piso de 1,12 cm (el grosor que la tabla del estándar
# da con 6 barras) en las láminas de ESCALA de Arte; si con ese piso no caben, se parten. Se declara con `grosor_piso_cm`
# (slot de la lámina o `presets$base$args` del informe). Desde 2026-10-26 (Gonzalo: «las barras se ven muy delgadas cuando
# pensé que ya habíamos solucionado eso en el motor actual») el piso del estándar (`ppt.grosor.piso_escala_cm`, 1,12 cm)
# rige sin declaración. Desde el ADR 0164 es una norma: el informe puede pedir barras más gruesas, nunca más delgadas (antes un
# 0 lo apagaba y esta prueba daba por buena la barra de 0,61 cm que llegó al informe de Acreditación). Las categóricas quedan fuera.

.niv_gp <- c(t1 = "Totalmente en desacuerdo", t2 = "En desacuerdo", t3 = "De acuerdo", t4 = "Totalmente de acuerdo", t5 = "SIN INF")
.espec_gp <- function(n, largo = FALSE, base = 51) {
  set.seed(n)
  d <- do.call(rbind, lapply(seq_len(n), function(k) {
    c3 <- sample(10:25, 1); c4 <- base - c3 - sample(0:2, 1); resto <- base - c3 - c4
    data.frame(item = sprintf("p%02d", k), N = base, t1 = 0, t2 = resto, t3 = c3, t4 = c4, t5 = 0,
               rotulo = if (largo) sprintf("La Unidad de Comunicación Interna garantiza que la información institucional llegue a tiempo, de forma clara y por los canales adecuados a todo el personal (%d)", k)
                        else sprintf("Competencia %d", k))
  }))
  d[paste0("t", 1:5)] <- d[paste0("t", 1:5)] / d$N
  preparar_escala(d, "item", "N", paste0("t", 1:5), .niv_gp, var_etiqueta_categoria = "rotulo",
                  colores_grupos = as.list(setNames(.std_paleta("likert"), .niv_gp)),
                  barra_extra_preset = "top2box", top2box_labels = .niv_gp[3:4])
}
.doc_gp <- function() officer::read_pptx(system.file("plantillas", "plantilla_16_9.pptx", package = "prosecnurapp"))
.alto_seg_cm <- function(doc) {   # alto de los segmentos de la última lámina, en cm
  x <- doc$slide$get_slide(doc$cursor)$get()
  sp <- xml2::xml_find_all(x, "//p:sp[p:nvSpPr/p:cNvPr[@name='segmento']]")
  as.numeric(xml2::xml_attr(xml2::xml_find_first(sp, "p:spPr/a:xfrm/a:ext"), "cy")) / 914400 * 2.54
}
.laminas_gp <- function(e) suppressMessages(.lam_laminas_escala(.doc_gp(), e, "Comunicación", folio = 1))
PISO_CM <- 1.12

test_that("sin declarar piso rige el del estándar: 6 barras no bajan de 1,12 cm", {
  withr::local_options(prosecnur.grosor_piso_cm = NULL)
  expect_equal(.std_valor("ppt", "grosor", "piso_escala_cm"), PISO_CM)
  o <- .laminas_gp(.espec_gp(6))
  expect_gte(min(.alto_seg_cm(o$doc)), PISO_CM - 0.005)
})

test_that("un piso de 0 o de 0,35 cm declarado en el informe no adelgaza la barra: el mínimo del estándar es una norma", {
  for (piso in c(0, 0.35)) {
    withr::local_options(prosecnur.grosor_piso_cm = piso)
    expect_equal(.std_piso_escala_in(), PISO_CM / 2.54)
    o <- .laminas_gp(.espec_gp(6))
    expect_identical(o$partes, 1L)
    expect_gte(min(.alto_seg_cm(o$doc)), PISO_CM - 0.005)    # con la regla anterior: 0,61 cm
  }
})

test_that("con piso 1,12 cm una escala de 6 barras no baja de 1,12 cm", {
  e <- .espec_gp(6); e$grosor_piso_cm <- PISO_CM
  o <- .laminas_gp(e)
  expect_gte(min(.alto_seg_cm(o$doc)), PISO_CM - 0.005)
})

test_that("con evitar_cont = FALSE una lámina de enunciados largos se parte en 2 en vez de apretarse", {
  # M1 (2026-10-22): por defecto, con piso, el aire cede hasta su mínimo y la lámina de 4 enunciados largos cabe en 1
  # (test-lamina-escala-m1-sin-cont.R); apagado, `evitar_cont = FALSE`, vale lo de N1: se parte.
  expect_identical(.laminas_gp(.espec_gp(4, largo = TRUE))$partes, 1L)
  e <- .espec_gp(4, largo = TRUE); e$grosor_piso_cm <- PISO_CM
  op <- options(prosecnur.evitar_cont = FALSE); on.exit(options(op))
  o <- .laminas_gp(e)
  expect_identical(o$partes, 2L)
  expect_gte(min(.alto_seg_cm(o$doc)), PISO_CM - 0.005)
  options(prosecnur.evitar_cont = NULL)
  o1 <- .laminas_gp(e)
  expect_identical(o1$partes, 1L)
  expect_gte(min(.alto_seg_cm(o1$doc)), PISO_CM - 0.005)
})

test_that("el piso sube el grosor de escala y deja las categóricas como estaban", {
  cat_antes <- .std_grosor(8, "categorias"); esc_2 <- .std_grosor(2, "escala_apilada")
  op <- options(prosecnur.grosor_piso_cm = 1.30); on.exit(options(op))
  expect_equal(.std_grosor(8, "escala_apilada"), 1.30 / 2.54, tolerance = 1e-9)
  expect_equal(.std_grosor(8, "categorias"), cat_antes)
  options(prosecnur.grosor_piso_cm = 0.5)    # un piso menor que la tabla no adelgaza
  expect_equal(.std_grosor(2, "escala_apilada"), esc_2)
})

test_that("el slot y el informe llevan grosor_piso_cm; el slot gana y ninguno baja del mínimo", {
  ov <- function(...) p_barras_multiapiladas(modo = "var", vars = c("p1", "p2"), ...)$overrides$grosor_piso_cm
  expect_equal(ov(grosor_piso_cm = 1.12), 1.12)
  expect_null(ov())
  expect_error(p_barras_multiapiladas(modo = "var", vars = c("p1", "p2"), grosor_piso_cm = "no"), "grosor_piso_cm")
  expect_error(p_barras_multiapiladas(modo = "var", vars = c("p1", "p2"), grosor_piso_cm = -1), "grosor_piso_cm")

  pre <- list(base = list(args = list(grosor_piso_cm = 1.12)))
  op <- .casos_junto_fijar(pre); on.exit(options(op), add = TRUE)
  expect_equal(getOption("prosecnur.grosor_piso_cm"), 1.12)
  e <- .espec_gp(4); e$grosor_piso_cm <- 1.5   # el slot pide una barra más gruesa que la del informe
  expect_equal(min(.alto_seg_cm(.laminas_gp(e)$doc)), 1.5, tolerance = 0.01)
  e$grosor_piso_cm <- 0
  expect_gte(min(.alto_seg_cm(.laminas_gp(e)$doc)), PISO_CM - 0.005)
  options(op)
  expect_null(getOption("prosecnur.grosor_piso_cm"))
  expect_warning(.casos_junto_fijar(list(base = list(args = list(grosor_piso_cm = "x")))), "grosor_piso_cm")
})

test_that("el graficador copia grosor_piso_cm a la espec y la metadata lo declara como número", {
  d <- data.frame(categoria = c("A", "B"), N = c(10, 20), pct_1 = c(.1, .2), pct_2 = c(.2, .2), pct_3 = c(.4, .3), pct_4 = c(.3, .3))
  cats <- c(pct_1 = "Totalmente en desacuerdo", pct_2 = "En desacuerdo", pct_3 = "De acuerdo", pct_4 = "Totalmente de acuerdo")
  p <- graficar_barras_apiladas(d, "categoria", var_n = "N", cols_porcentaje = names(cats), etiquetas_grupos = cats,
                                usar_canvas = FALSE, exportar = "rplot", grosor_piso_cm = 1.12)
  expect_equal(attr(p, "pulso_espec")$grosor_piso_cm, 1.12)
  p2 <- graficar_barras_apiladas(d, "categoria", var_n = "N", cols_porcentaje = names(cats), etiquetas_grupos = cats,
                                 usar_canvas = FALSE, exportar = "rplot")
  expect_null(attr(p2, "pulso_espec")$grosor_piso_cm)
  g <- Filter(function(x) identical(x$name, "p_barras_multiapiladas"), .graficos_registry_payload()$graficadores)
  a <- Filter(function(x) identical(x$name, "grosor_piso_cm"), g[[1]]$args)
  expect_length(a, 1L)
  expect_identical(a[[1]]$tipo_input, "number"); expect_gte(a[[1]]$min, 0)
})

test_that("con pocas filas la barra de escala crece solo hasta 1.30 cm (Gonzalo, 2026-12-22)", {
  withr::local_options(prosecnur.grosor_piso_cm = NULL)
  for (n in c(1, 2, 4)) {
    o <- .laminas_gp(.espec_gp(n))
    expect_lte(max(.alto_seg_cm(o$doc)), 1.30 + 0.01)
    expect_gte(min(.alto_seg_cm(o$doc)), PISO_CM - 0.005)
  }
})

test_that("la pregunta sola va justo sobre su barra, que arranca en el margen (evaluación v6, una barra suelta)", {
  .escala_sola_apilada()
  withr::local_options(prosecnur.grosor_piso_cm = NULL)
  e <- .espec_gp(1)
  o <- .laminas_gp(e)
  x <- o$doc$slide$get_slide(o$doc$cursor)$get()
  caja <- function(nombre) {
    sp <- xml2::xml_find_first(x, sprintf("//p:sp[p:nvSpPr/p:cNvPr[@name='%s']]/p:spPr/a:xfrm", nombre))
    off <- xml2::xml_find_first(sp, "a:off"); ext <- xml2::xml_find_first(sp, "a:ext")
    as.numeric(c(xml2::xml_attr(off, "x"), xml2::xml_attr(off, "y"), xml2::xml_attr(ext, "cx"), xml2::xml_attr(ext, "cy"))) / 914400
  }
  pq <- caja("pregunta"); sg <- caja("segmento")
  expect_lt(sg[2] - (pq[2] + pq[4]), 0.7)          # antes 1.15 in de aire entre la pregunta y la barra
  expect_lt(abs(sg[1] - pq[1]), 0.05)              # sin público al lado, la barra arranca donde la pregunta
  expect_lte(sg[4] * 2.54, 1.30 + 0.01)
})
