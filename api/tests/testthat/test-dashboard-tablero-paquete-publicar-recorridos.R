# Recorridos y tablero por separado al publicar (ítem 14 del checklist de 2026-11-26): un recorrido con
# `publicar = FALSE` no viaja en el paquete, ni sus escenas ni sus archivos de datos, y sigue en la app.

source("setup-load-all.R")

.tpr_abrir <- function(slug = "acnur_acg", envir = parent.frame()) {
  pulso <- system.file("reference_projects", slug, paste0(slug, ".pulso"), package = "prosecnurapp")
  if (!nzchar(pulso)) pulso <- testthat::test_path("..", "..", "inst", "reference_projects", slug, paste0(slug, ".pulso"))
  testthat::skip_if_not(file.exists(pulso), paste("sin el proyecto", slug))
  copia <- withr::local_tempdir(.local_envir = envir)
  file.copy(pulso, file.path(copia, "ref.pulso"))
  ld <- suppressMessages(load_pulso(file.path(copia, "ref.pulso")))
  withr::defer(session_delete(ld$session_id), envir = envir)
  ld$session_id
}

.tpr_recorrido <- function(id, nombre, publicar = NULL) {
  r <- list(id = id, nombre = nombre, pasos = list(list(id = paste0(id, "-s1"), maqueta = "grafico", pagina = "p1", foco = "edu")))
  if (!is.null(publicar)) r$publicar <- publicar
  r
}

.tpr_doc <- function(recorridos) {
  list(identidad = list(titulo = "Resultados"), proteccion = "estricta",
       cortes = list(variables = list("M5_district"), cruzar_dos = FALSE),
       paginas = list(list(id = "p1", nombre = "Resumen", bloques = list(
         list(id = "edu", tipo = "barras", posicion = list(col = 0L, fila = 0L, ancho = 4L, alto = 2L),
              consulta = list(medida = "frecuencia", variables = list("M3_edu")))))),
       recorridos = recorridos)
}

.tpr_armar <- function(sid, doc, envir = parent.frame()) {
  .tablero_guardar(sid, doc, .tablero_leer(session_get(sid))$revision)
  destino <- file.path(withr::local_tempdir(.local_envir = envir), "paquete")
  indice <- .tablero_paquete_armar(sid, destino)
  list(destino = destino, indice = indice)
}

test_that("el modelo guarda publicar, verdadero por defecto, y rechaza un valor que no es sí o no", {
  doc <- .tablero_normalizar(.tpr_doc(list(.tpr_recorrido("r1", "Gerencia"), .tpr_recorrido("r2", "Equipo", FALSE))))
  expect_true(doc$recorridos[[1]]$publicar)
  expect_false(doc$recorridos[[2]]$publicar)
  e <- tryCatch(.tablero_normalizar(.tpr_doc(list(.tpr_recorrido("r1", "Gerencia", "no")))), api_error = function(e) e)
  expect_s3_class(e, "api_error")
})

test_that("un recorrido que no se publica no viaja, ni sus escenas ni sus datos, y sigue en la app", {
  sid <- .tpr_abrir()
  p <- .tpr_armar(sid, .tpr_doc(list(.tpr_recorrido("r1", "Gerencia"), .tpr_recorrido("r2", "Equipo interno", FALSE))))
  t <- .tablero_paquete_leer(file.path(p$destino, "tablero.json"))
  expect_identical(vapply(t$recorridos, `[[`, "", "id"), "r1")
  expect_false("publicar" %in% names(t$recorridos[[1]]))
  texto <- paste(readLines(file.path(p$destino, "tablero.json"), warn = FALSE), collapse = "")
  expect_false(grepl("Equipo interno", texto, fixed = TRUE))
  expect_false(grepl("r2-s1", texto, fixed = TRUE))
  rutas <- vapply(p$indice$archivos, `[[`, "", "ruta")
  expect_false(any(grepl("_recorridos/r2", rutas, fixed = TRUE)))
  expect_identical(p$indice$resumen$recorridos, 1L)
  # El resumen previo cuenta lo mismo que el armado.
  expect_identical(.tablero_publicar_resumen(sid)$viaja$recorridos, 1L)
  # En la app sigue el recorrido, con su marca.
  en_app <- .tablero_leer(session_get(sid))$recorridos
  expect_identical(vapply(en_app, `[[`, "", "id"), c("r1", "r2"))
  expect_false(en_app[[2]]$publicar)
})

test_that("sin recorridos que publicar el paquete no lleva ninguno (discriminante: con publicar sí los lleva)", {
  sid <- .tpr_abrir()
  p <- .tpr_armar(sid, .tpr_doc(list(.tpr_recorrido("r1", "Gerencia", FALSE), .tpr_recorrido("r2", "Equipo", FALSE))))
  t <- .tablero_paquete_leer(file.path(p$destino, "tablero.json"))
  expect_length(t$recorridos, 0L)
  expect_identical(p$indice$resumen$recorridos, 0L)
  sid2 <- .tpr_abrir()
  p2 <- .tpr_armar(sid2, .tpr_doc(list(.tpr_recorrido("r1", "Gerencia", TRUE), .tpr_recorrido("r2", "Equipo"))))
  expect_length(.tablero_paquete_leer(file.path(p2$destino, "tablero.json"))$recorridos, 2L)
})
