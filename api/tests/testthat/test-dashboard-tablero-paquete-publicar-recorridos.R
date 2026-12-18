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

.tpr_armar <- function(sid, doc, recorrido = NULL, envir = parent.frame()) {
  .tablero_guardar(sid, doc, .tablero_leer(session_get(sid))$revision)
  destino <- file.path(withr::local_tempdir(.local_envir = envir), "paquete")
  indice <- .tablero_paquete_armar(sid, destino, recorrido = recorrido)
  list(destino = destino, indice = indice)
}

test_that("el modelo guarda publicar, verdadero por defecto, y rechaza un valor que no es sí o no", {
  doc <- .tablero_normalizar(.tpr_doc(list(.tpr_recorrido("r1", "Gerencia"), .tpr_recorrido("r2", "Equipo", FALSE))))
  expect_true(doc$recorridos[[1]]$publicar)
  expect_false(doc$recorridos[[2]]$publicar)
  e <- tryCatch(.tablero_normalizar(.tpr_doc(list(.tpr_recorrido("r1", "Gerencia", "no")))), api_error = function(e) e)
  expect_s3_class(e, "api_error")
})

test_that("el dashboard publicado no lleva recorridos, ni sus escenas ni sus datos, y siguen en la app", {
  sid <- .tpr_abrir()
  p <- .tpr_armar(sid, .tpr_doc(list(.tpr_recorrido("r1", "Gerencia"), .tpr_recorrido("r2", "Equipo interno", FALSE))))
  t <- .tablero_paquete_leer(file.path(p$destino, "tablero.json"))
  expect_length(t$recorridos, 0L)
  texto <- paste(readLines(file.path(p$destino, "tablero.json"), warn = FALSE), collapse = "")
  expect_false(grepl("Gerencia", texto, fixed = TRUE))
  rutas <- vapply(p$indice$archivos, `[[`, "", "ruta")
  expect_false(any(grepl("_recorridos/", rutas, fixed = TRUE)))
  expect_identical(p$indice$resumen$recorridos, 0L)
  expect_null(p$indice$entrega)
  # El resumen previo cuenta lo mismo que el armado.
  expect_identical(.tablero_publicar_resumen(sid)$viaja$recorridos, 0L)
  # En la app siguen los dos recorridos, con su marca.
  en_app <- .tablero_leer(session_get(sid))$recorridos
  expect_identical(vapply(en_app, `[[`, "", "id"), c("r1", "r2"))
  expect_false(en_app[[2]]$publicar)
})

test_that("un recorrido se publica solo: el paquete lleva ese recorrido, sus datos y la entrega en el índice", {
  sid <- .tpr_abrir()
  p <- .tpr_armar(sid, .tpr_doc(list(.tpr_recorrido("r1", "Gerencia", FALSE), .tpr_recorrido("r2", "Equipo interno"))),
                  recorrido = "r1")
  t <- .tablero_paquete_leer(file.path(p$destino, "tablero.json"))
  expect_identical(vapply(t$recorridos, `[[`, "", "id"), "r1")
  expect_false("publicar" %in% names(t$recorridos[[1]]))
  texto <- paste(readLines(file.path(p$destino, "tablero.json"), warn = FALSE), collapse = "")
  expect_false(grepl("Equipo interno", texto, fixed = TRUE))
  expect_identical(p$indice$resumen$recorridos, 1L)
  expect_identical(p$indice$entrega, list(tipo = "recorrido", recorrido = "r1"))
  # Las páginas viajan: las escenas leen sus archivos de datos.
  expect_identical(p$indice$resumen$paginas, 1L)
  expect_identical(.tablero_publicar_resumen(sid, "r1")$viaja$recorridos, 1L)
})

test_that("publicar un recorrido que no está o no tiene escenas falla con su código", {
  sid <- .tpr_abrir()
  doc <- .tpr_doc(list(.tpr_recorrido("r1", "Gerencia")))
  .tablero_guardar(sid, doc, .tablero_leer(session_get(sid))$revision)
  e <- tryCatch(.tablero_publicar_lanzar(sid, "zip", "r9"), api_error = function(e) e)
  expect_s3_class(e, "api_error")
  expect_identical(e$code, "E_TABLERO_RECORRIDO_NO_ESTA")
  vacio <- .tablero_documento_a_publicar(list(recorridos = list(list(id = "r1", pasos = list()))), NULL)
  expect_length(vacio$recorridos, 0L)
  e2 <- tryCatch(.tablero_documento_a_publicar(list(recorridos = list(list(id = "r1", pasos = list()))), "r1"),
                 api_error = function(e) e)
  expect_identical(e2$code, "E_TABLERO_RECORRIDO_VACIO")
  e3 <- tryCatch(.tablero_entrega_recorrido(list("r1")), api_error = function(e) e)
  expect_identical(e3$code, "E_BAD_REQUEST")
})

test_that("el nombre y el kind del entregable de un recorrido son los suyos", {
  expect_identical(.tablero_entrega_kind("zip"), "dashboard_tablero_paquete")
  expect_identical(.tablero_entrega_kind("html"), "dashboard_tablero_html")
  expect_identical(.tablero_entrega_kind("zip", "r1"), "dashboard_recorrido_paquete")
  expect_identical(.tablero_entrega_kind("html", "r1"), "dashboard_recorrido_html")
  doc <- list(identidad = list(titulo = "Resultados"), recorridos = list(list(id = "r1", nombre = "  "), list(id = "r2", nombre = "Gerencia")))
  expect_identical(.tablero_entrega_detalle(doc), "Resultados")
  expect_identical(.tablero_entrega_detalle(doc, "r2"), "Gerencia")
  expect_identical(.tablero_entrega_detalle(doc, "r1"), "Recorrido sin nombre")
  # Los publicados de un recorrido se reconocen en la carpeta del proyecto.
  carpeta <- withr::local_tempdir()
  file.create(file.path(carpeta, c("PSE_Recorrido_Gerencia_18_12_26.zip", "PSE_Recorrido_HTML_Gerencia_18_12_26.html",
                                   "PSE_Paquete_del_tablero_Resultados_18_12_26.zip", "otro.zip")))
  a <- .tablero_publicados_archivos(carpeta)
  expect_setequal(a$kind, c("dashboard_recorrido_paquete", "dashboard_recorrido_html", "dashboard_tablero_paquete"))
  expect_identical(a$kind[basename(a$path) == "PSE_Recorrido_Gerencia_18_12_26.zip"], "dashboard_recorrido_paquete")
})
