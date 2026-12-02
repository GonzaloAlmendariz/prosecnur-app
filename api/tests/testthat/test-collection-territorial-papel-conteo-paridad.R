# Paridad de la hoja de conteo por cuotas para imprimir a doble cara (collection_territorial_papel_conteo.R;
# ADR 0155 §6). Con alguna ficha urbana (mapa del distrito en la cara 2), las que no llevan mapa salen con el
# reverso en blanco: cada hoja empieza en página impar y el LEEME cuenta las mismas páginas que trae el PDF.

test_that("las caras de la hoja de conteo: con algún mapa, todas a dos; sin ninguno, una", {
  urbana <- list(role = "ficha", zona_o_area = "150110")
  periurbana <- list(role = "ficha", zona_o_area = "periurbano", area_asignada = list(list(codigo = "1")))
  zona <- list(role = "zona", zona_o_area = "150110")
  mixto <- .mtp_conteo_caras(list(urbana, periurbana, urbana))
  expect_identical(mixto$mapa, c(TRUE, FALSE, TRUE))
  expect_identical(mixto$paginas, c(2L, 2L, 2L))
  sin <- .mtp_conteo_caras(list(periurbana, zona))
  expect_identical(sin$mapa, c(FALSE, FALSE))
  expect_identical(sin$paginas, c(1L, 1L))
  expect_identical(.mtp_conteo_caras(list())$paginas, integer(0))
})

test_that("proyecto de referencia: cada hoja de conteo empieza en página impar y el LEEME cuenta lo que sale", {
  skip_if_not_installed("pdftools")
  path <- reference_project_path("territorial_cuotas")
  skip_if_not(file.exists(path))
  copia <- withr::local_tempfile(fileext = ".pulso")
  file.copy(path, copia); Sys.chmod(copia, mode = "0644")
  ld <- suppressMessages(load_pulso(copia)); sid <- ld$session_id
  on.exit(session_delete(sid), add = TRUE)

  ctx <- .mtp_contexto(sid, NULL, NULL, "titulares")
  n <- length(ctx$cabeceras)
  sin_mapa <- sum(vapply(ctx$cabeceras, function(c) is.na(.mtpm_ubigeo(c)), logical(1)))
  # El caso que motiva la regla: fichas con mapa y sin mapa en la misma campaña.
  expect_gt(sin_mapa, 0L)
  expect_lt(sin_mapa, n)

  r <- collection_territorial_papel(sid, pieza = "conteo")
  pdf <- session_get(sid)$files[[r$file_id]]$path
  texto <- pdftools::pdf_text(pdf)
  expect_identical(r$paginas, 2L * n)
  expect_length(texto, 2L * n)
  inicios <- which(grepl("Hoja de conteo de", texto, fixed = TRUE))
  expect_length(inicios, n)
  expect_true(all(inicios %% 2L == 1L))
  # El reverso de una ficha sin mapa va en blanco; el de una urbana es su mapa.
  reversos <- texto[inicios + 1L]
  expect_identical(sum(!nzchar(trimws(reversos))), sin_mapa)
  expect_identical(sum(grepl("Mapa de", reversos, fixed = TRUE)), n - sin_mapa)

  m <- collection_territorial_leeme_modelo(sid, fecha = as.Date("2026-12-01"))
  conteo <- m$filas[[1]]
  expect_identical(conteo$documento, "Hoja de conteo por cuotas")
  expect_identical(conteo$paginas, "2 por ficha")
  expect_identical(conteo$impresion,
                   sprintf("A4, doble cara: cara 1 conteo, cara 2 mapa del distrito (en blanco en las %d fichas sin mapa)", sin_mapa))
  expect_identical(conteo$cantidad, sprintf("%d fichas", n))
  expect_false(grepl("1 en ", conteo$paginas, fixed = TRUE))
})
