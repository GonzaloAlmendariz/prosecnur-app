# Libro de códigos PDF: dirección de las etiquetas de haven, correlativo y ajuste
# de línea por ancho real (Polarización 2026, entrega del 2026-11-20).

.cbp_abrir_pdf <- function() {
  f <- tempfile(fileext = ".pdf")
  grDevices::pdf(f, paper = "a4", width = .CODEBOOK_PDF_PAGE_W, height = .CODEBOOK_PDF_PAGE_H)
  f
}

test_that("etiquetas de haven con puntos numéricos (2 = \"2\") no invierten código y etiqueta", {
  labs <- c("Muy desfavorable" = 1, "2" = 2, "3" = 3, "4" = 4, "5" = 5, "6" = 6,
            "7" = 7, "8" = 8, "9" = 9, "Muy favorable" = 10, "NS/NR" = 0)
  x <- haven::labelled(c(1, 2, 5, 10, 0, 3), labels = labs)
  m <- .labels_attr_to_codes_labels(attr(x, "labels"), observed = x)
  expect_equal(m$codes, c("1", "2", "3", "4", "5", "6", "7", "8", "9", "10", "0"))
  expect_equal(m$labels[c(1, 2, 10, 11)], c("Muy desfavorable", "2", "Muy favorable", "NS/NR"))
})

test_that("etiquetas de reporte_data (código -> etiqueta) se siguen leyendo igual", {
  labs <- c("1" = "Sí", "2" = "No", "99" = "NS/NR")
  m <- .labels_attr_to_codes_labels(labs, observed = c("1", "2", "1"))
  expect_equal(m$codes, c("1", "2", "99"))
  expect_equal(m$labels, c("Sí", "No", "NS/NR"))
  # Con etiquetas que también son números, gana la dirección código -> etiqueta.
  labs2 <- c("1" = "1", "2" = "2", "3" = "Mucho")
  m2 <- .labels_attr_to_codes_labels(labs2, observed = c("1", "3"))
  expect_equal(m2$codes, c("1", "2", "3"))
  expect_equal(m2$labels, c("1", "2", "Mucho"))
})

test_that("el correlativo de tres cifras no se pega al nombre de la variable", {
  f <- .cbp_abrir_pdf(); on.exit({ grDevices::dev.off(); unlink(f) }, add = TRUE)
  gp <- grid::gpar(fontsize = 8.7, fontface = "bold")
  x <- 0.048
  name_x <- .codebook_pdf_name_x(x, 115L)
  ancho <- .codebook_pdf_npc_width("115", gp)
  expect_gt(name_x - x, ancho + 0.004)
  # Con dos cifras no se mueve más de lo necesario.
  expect_lt(.codebook_pdf_name_x(x, 7L) - x, name_x - x)
})

test_that("pregunta y etiquetas en mayúsculas se ajustan al ancho real de la columna", {
  f <- .cbp_abrir_pdf(); on.exit({ grDevices::dev.off(); unlink(f) }, add = TRUE)
  geo <- .codebook_pdf_geometry()
  w <- geo$col_w
  pregunta <- paste(
    "EN UNA ESCALA DEL 1 AL 10, DONDE 1 ES MUY DESFAVORABLE Y 10 ES MUY FAVORABLE,",
    "¿CUÁL ES SU OPINIÓN SOBRE LA GESTIÓN DEL GOBIERNO REGIONAL EN MATERIA DE",
    "SEGURIDAD CIUDADANA, SALUD PÚBLICA Y EDUCACIÓN EN LOS ÚLTIMOS DOCE MESES?"
  )
  lineas <- .codebook_pdf_question_lines(pregunta, w)
  gp_q <- grid::gpar(fontsize = 7.9)
  anchos <- vapply(lineas, function(s) .codebook_pdf_npc_width(s, gp_q), numeric(1))
  expect_true(all(anchos <= w + 1e-6))

  block <- list(name = "p3_f_med1", label = pregunta, idx = 115L,
                codes = c("1", "10", "0"),
                labels = c("MUY DESFAVORABLE MUY DESFAVORABLE MUY DESFAVORABLE MUY DESFAVORABLE",
                           "MUY FAVORABLE", "NS/NR"))
  code_w <- .codebook_pdf_code_w(block$codes, w)
  gp_v <- grid::gpar(fontsize = 7.8)
  lv <- .codebook_pdf_value_lines(block$labels[[1]], w, code_w)
  av <- vapply(lv, function(s) .codebook_pdf_npc_width(s, gp_v), numeric(1))
  expect_true(all(av <= (w - code_w - 0.008) + 1e-6))

  # La altura medida usa las mismas líneas que el dibujo.
  tb <- .CODEBOOK_TBL
  esperado <- tb$name_h + length(lineas) * tb$q_lh + tb$gap_q + tb$hdr_h +
    sum(vapply(block$labels, function(l) length(.codebook_pdf_value_lines(l, w, code_w)) * tb$row_lh + tb$row_pad, numeric(1))) +
    tb$gap_bottom
  expect_equal(.codebook_pdf_block_height(block, w), esperado)
})
