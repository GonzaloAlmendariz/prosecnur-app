# Paridad de la ficha de UMP para imprimir a doble cara (hojas_ruta_ficha_paridad.R; ADR 0155 §6): cada
# ficha ocupa un número par de páginas, así que en el PDF unificado cada una empieza en página impar aunque
# el mapa de contexto no se haya podido dibujar.

.hfpar_pdf <- function(paginas, env = parent.frame()) {
  f <- withr::local_tempfile(fileext = ".pdf", .local_envir = env)
  pulso_pdf_abrir(f, pulso_pdf_geo("portrait"))
  for (i in seq_len(paginas)) { grid::grid.newpage(); grid::grid.text(sprintf("cara %d", i)) }
  grDevices::dev.off()
  f
}

test_that("la ficha sin mapa se completa con un reverso en blanco; con mapa queda como está", {
  out <- withr::local_tempfile(fileext = ".pdf")
  r <- .hojas_ruta_ficha_a_par(.hfpar_pdf(1L), NULL, out)
  expect_identical(qpdf::pdf_length(out), .HOJAS_RUTA_FICHA_PAGINAS)
  expect_identical(attr(r, "paginas"), 2L)
  # Un mapa que se intentó y no quedó en disco cuenta como sin mapa.
  out2 <- withr::local_tempfile(fileext = ".pdf")
  .hojas_ruta_ficha_a_par(.hfpar_pdf(1L), file.path(tempdir(), "no_existe_mapa.pdf"), out2)
  expect_identical(qpdf::pdf_length(out2), 2L)
  out3 <- withr::local_tempfile(fileext = ".pdf")
  r3 <- .hojas_ruta_ficha_a_par(.hfpar_pdf(1L), .hfpar_pdf(1L), out3)
  expect_identical(qpdf::pdf_length(out3), 2L)
  expect_identical(attr(r3, "paginas"), 2L)
  # Una cara 1 que ocupara dos páginas y su mapa: cuatro, no tres.
  out4 <- withr::local_tempfile(fileext = ".pdf")
  .hojas_ruta_ficha_a_par(.hfpar_pdf(2L), .hfpar_pdf(1L), out4)
  expect_identical(qpdf::pdf_length(out4), 4L)
})

test_that("la ficha integrada cuyo mapa falla sale a dos páginas y el unificado alterna ficha y reverso", {
  skip_if_not_installed("pdftools")
  # La misma muestra sin red que test-hojas-ruta-ficha-pdf.R (marco INEI empaquetado).
  cfg <- list(n_objetivo = 24, territorios = "070106", sampling_method = "pps", seed = 99,
              entrevistas_por_manzana = 6, replacements_per_titular = 1, route_jump_mode = "auto",
              sample_size = list(response_rate = 0.6))
  sm <- hojas_ruta_tamano_extras_salto_muestra(hojas_ruta_sample_preview_integrado(cfg), cfg)
  bloques <- lapply(1:2, function(i) hojas_ruta_vp_buscar_bloque(sm, sm$blocks[[i]]$id_manzana)$block)
  local_mocked_bindings(.hojas_ruta_draw_context_map_pdf = function(...) stop("sin cartografía"))
  fichas <- c(withr::local_tempfile(fileext = ".pdf"), withr::local_tempfile(fileext = ".pdf"))
  for (i in 1:2) .hojas_ruta_draw_integrated_pdf(bloques[[i]], NULL, sm$frame_meta, sm$config, fichas[[i]])
  expect_identical(vapply(fichas, qpdf::pdf_length, integer(1), USE.NAMES = FALSE), c(2L, 2L))
  unificado <- withr::local_tempfile(fileext = ".pdf")
  .hojas_ruta_combinar_pdf(fichas, unificado)
  texto <- pdftools::pdf_text(unificado)
  expect_length(texto, 4L)
  # Cada ficha empieza en página impar y el reverso par va en blanco.
  expect_true(all(grepl("Ficha", texto[c(1L, 3L)])))
  expect_true(all(!nzchar(trimws(texto[c(2L, 4L)]))))
})
