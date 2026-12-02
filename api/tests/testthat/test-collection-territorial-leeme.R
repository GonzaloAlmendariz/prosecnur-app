# LEEME de impresión del juego territorial (ADR 0155 §6): la forma de LEEME_impresion.md de Ser Adolescente,
# con las cantidades de las mismas cabeceras que dibujan las hojas.

.mtl_sesion <- function(env = parent.frame()) {
  local_mocked_bindings(.mcamp_territorial_habilitada = function() TRUE, .env = env)
  sid <- .hre_session()
  hojas_ruta_enviar(sid)
  collection_campaign_create(sid, "territorial", "UMP Lima")
  sid
}

test_that("el LEEME lista fichas, ruteo y consolidados con páginas, impresión y cantidad de la muestra enviada", {
  sid <- .mtl_sesion(); on.exit(session_delete(sid), add = TRUE)
  uds <- .mta_unidades(.mcamp_territorial_envio(session_get(sid), "field"))
  n_tit <- sum(vapply(uds, function(u) identical(u$role, "titular"), logical(1)))
  n_rem <- sum(vapply(uds, function(u) identical(u$role, "reemplazo"), logical(1)))
  m <- collection_territorial_leeme_modelo(sid, fecha = as.Date("2026-10-06"))
  expect_identical(m$titulo, "Para imprimir (6 de octubre de 2026)")
  expect_identical(vapply(m$filas, `[[`, "", "documento"), c("Fichas por UMP", "Hoja de ruteo", "Hoja de consolidados"))
  expect_identical(m$filas[[2]]$paginas, "2 por UMP")
  expect_identical(m$filas[[2]]$impresion, "A4, doble cara")
  expect_identical(m$filas[[2]]$cantidad, sprintf("Una por UMP (%d)", n_tit))
  expect_identical(m$filas[[3]]$impresion, "A4 horizontal, una cara")
  expect_match(m$filas[[1]]$cantidad, sprintf("^%d fichas titulares", n_tit))
  if (n_rem > 1L) expect_match(m$filas[[1]]$cantidad, sprintf("las %d de reemplazo van aparte", n_rem), fixed = TRUE)
  # A una cara, la hoja de ruteo cambia en el LEEME igual que en el PDF.
  collection_territorial_formatos_put(sid, caras_ruteo = 1L)
  m1 <- collection_territorial_leeme_modelo(sid)
  expect_identical(m1$filas[[2]]$paginas, "1 por UMP")
  expect_identical(m1$filas[[2]]$impresion, "A4, una cara")
  md <- collection_territorial_leeme_markdown(m)
  expect_match(md, "| N.º | Documento | Páginas | Cómo se imprime | Cantidad |", fixed = TRUE)
  expect_match(md, "| 02 | Hoja de ruteo | 2 por UMP | A4, doble cara |", fixed = TRUE)
  expect_false(grepl("·|—|«|»", md))
})

test_that("el LEEME no inventa: sin muestra enviada falla con el error de la campaña", {
  local_mocked_bindings(.mcamp_territorial_habilitada = function() TRUE)
  sid <- .hre_session(); on.exit(session_delete(sid), add = TRUE)
  hojas_ruta_enviar(sid)
  collection_campaign_create(sid, "territorial", "UMP Lima")
  s <- session_get(sid); s$hojas_ruta_runs$field$envio <- NULL; .session_env[[sid]] <- s
  code <- tryCatch({ collection_territorial_leeme_modelo(sid); NA_character_ }, api_error = function(e) e$code)
  expect_identical(code, "E_COLLECTION_TERRITORIAL_SIN_FUENTE")
})

test_that("pieza leeme: el LEEME sale como archivo Markdown registrado, con el texto del modelo", {
  sid <- .mtl_sesion(); on.exit(session_delete(sid), add = TRUE)
  r <- collection_territorial_papel(sid, pieza = "leeme")
  expect_identical(r$pieza, "leeme")
  expect_true(nzchar(r$file_id))
  expect_true(all(c("modulo", "rotulo", "guardado_en", "aviso_guardado", "size") %in% names(r)))  # ADR 0133
  expect_identical(r$rotulo, "LEEME de impresión")
  expect_identical(r$modulo, "Material de campo")
  expect_match(r$filename, "_LEEME_de_impresion_\\d{2}_\\d{2}_\\d{2}\\.md$")
  meta <- session_get(sid)$files[[r$file_id]]
  expect_identical(meta$kind, "material_leeme")
  expect_identical(mime::guess_type(meta$path), "text/markdown")
  expect_identical(r$size, as.integer(file.info(meta$path)$size))
  # El archivo es el texto del modelo, en UTF-8 y sin cambiar una coma.
  txt <- rawToChar(readBin(meta$path, "raw", file.info(meta$path)$size)); Encoding(txt) <- "UTF-8"
  expect_identical(txt, collection_territorial_leeme_markdown(collection_territorial_leeme_modelo(sid)))
  expect_match(txt, "| 01 | Fichas por UMP |", fixed = TRUE)
  expect_match(txt, "| 03 | Hoja de consolidados |", fixed = TRUE)
})

test_that("pieza leeme: es de toda la campaña; pedirla por UMP es un error y no una hoja de otra cosa", {
  sid <- .mtl_sesion(); on.exit(session_delete(sid), add = TRUE)
  u <- .mta_unidades(.mcamp_territorial_envio(session_get(sid), "field"))[[1]]$unit_id
  e <- tryCatch({ collection_territorial_papel(sid, pieza = "leeme", unidad = u); NULL }, api_error = function(e) e)
  expect_identical(e$code, "E_COLLECTION_TERRITORIAL_PAPEL_PIEZA")
  expect_match(conditionMessage(e), "toda la campaña", fixed = TRUE)
})

test_that("HTTP: POST papel con pieza leeme devuelve el archivo registrado", {
  sid <- .mtl_sesion(); on.exit(session_delete(sid), add = TRUE)
  pr <- mount_recopiladores(plumber::pr() |> plumber::pr_set_serializer(.api_serializer()))
  r <- .hre_call(pr, sid, "POST", "/api/recopiladores/campaigns/territorial/papel",
                 body = .hre_json(list(id = "territorial.principal", pieza = "leeme")))
  expect_identical(r$status, 200L)
  expect_true(nzchar(r$body$file_id))
  expect_identical(session_get(sid)$files[[r$body$file_id]]$kind, "material_leeme")
})

test_that("el nombre del estudio sale de la Ficha del estudio: LEEME, título y pie de las hojas", {
  skip_if_not_installed("pdftools")
  sid <- .mtl_sesion(); on.exit(session_delete(sid), add = TRUE)
  # Sin declarar, ni el LEEME ni las hojas inventan un nombre.
  expect_identical(.mtp_contexto(sid, NULL, NULL, "titulares")$estudio, "")
  .planner_declarar(sid, "estudio", list(nombre = "Estudio de hogares Lima 2026", codigo = "EHL26"), 0L)
  expect_identical(.mtp_contexto(sid, NULL, NULL, "titulares")$estudio, "Estudio de hogares Lima 2026")
  m <- collection_territorial_leeme_modelo(sid)
  expect_identical(m$estudio, "Estudio de hogares Lima 2026")
  expect_match(collection_territorial_leeme_markdown(m), "\n\nEstudio de hogares Lima 2026\n\n", fixed = TRUE)
  # Las fichas por UMP: las páginas que salen de la paridad de la ficha, no un número escrito aparte.
  expect_identical(m$filas[[1]]$paginas, sprintf("%d por UMP", .HOJAS_RUTA_FICHA_PAGINAS))
  u <- .mta_unidades(.mcamp_territorial_envio(session_get(sid), "field"))[[1]]$unit_id
  for (pieza in c("ruteo", "consolidados")) {
    r <- collection_territorial_papel(sid, pieza = pieza, unidad = u)
    cara1 <- gsub("\\s+", " ", pdftools::pdf_text(session_get(sid)$files[[r$file_id]]$path)[[1]])
    expect_match(cara1, "Estudio de hogares Lima 2026", fixed = TRUE)                      # título
    expect_match(cara1, "Estudio de hogares Lima 2026: Hoja de", fixed = TRUE)             # pie
  }
})
