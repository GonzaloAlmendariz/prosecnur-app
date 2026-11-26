# Paquete de publicación con los gráficos de resumen (dashboard_tablero_paquete.R; diseño de los gráficos de resumen,
# 2026-11-25).
#
# Lo que fija este archivo:
#   1. Un tablero con brecha, filtro y subpregunta, panorama, fortalezas y alertas, línea por nivel y cobertura se
#      publica: cada clave de sus resultados cabe en la lista cerrada. Una clave nueva de un resumen que no esté en la
#      lista lo pone rojo aquí.
#   2. "filas" solo viaja como las filas de la brecha; en cualquier otro lugar sigue prohibida (discriminante).
#   3. Cuando una clave no cabe, el error nombra el bloque y su página, no la clave ni la ruta del archivo (que van en
#      los detalles).
#   4. Cada resumen en su forma con varias preguntas, grupos y públicos también se publica: la brecha de cuatro
#      preguntas (con `brecha.orden[].claves`), el panorama de varios públicos (`panorama.publicos`), la línea con tres
#      series. Cada clave de esos resultados se recorre contra la lista cerrada; la próxima clave nueva sale roja aquí.
#   5. `claves` viaja solo dentro del orden de la brecha; en cualquier otro lugar falla (discriminante).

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

.tpr_bloque <- function(id, col, fila, consulta, tipo = "barras", titulo = NULL) {
  b <- list(id = id, tipo = tipo, posicion = list(col = col, fila = fila, ancho = 6L, alto = 2L), consulta = consulta)
  if (!is.null(titulo)) b$aspecto <- list(titulo = titulo)
  b
}

.TPR_BATERIA <- list("A1_leg", "A3_int", "A4_eco", "A7_trust")

.tpr_doc <- function() {
  list(
    identidad = list(titulo = "Resúmenes"),
    proteccion = "aviso",
    cortes = list(variables = list("E2_sex"), cruzar_dos = FALSE),
    # Las agrupaciones de extremos de escala exigen la lista confirmada como escala (dashboard_tablero_agrupaciones.R).
    escalas = list(confirmadas = list("likert"), descartadas = list()),
    agrupaciones = stats::setNames(lapply(.TPR_BATERIA, function(v) list(list(id = "favorable", etiqueta = "De acuerdo", codigos = list("4", "5")))),
                                   unlist(.TPR_BATERIA)),
    paginas = list(list(id = "resumen", nombre = "Resumen", bloques = list(
      .tpr_bloque("brecha", 0L, 0L, list(medida = "frecuencia", variables = list("A7_trust"), cruce = "E5_unhcr", brecha = TRUE),
                  titulo = "Diferencia por apoyo"),
      .tpr_bloque("salto", 6L, 0L, list(medida = "frecuencia", variables = list("E5_unhcr"),
                                         salto = list(subpregunta = "E6_impact", habilita = list("1")))),
      .tpr_bloque("panorama", 0L, 2L, list(medida = "frecuencia", variables = .TPR_BATERIA, panorama = list(referencia = 60))),
      .tpr_bloque("extremos", 6L, 2L, list(medida = "frecuencia", variables = .TPR_BATERIA, extremos = list(n = 2))),
      .tpr_bloque("lineas", 0L, 4L, list(medida = "cruce", variables = list("A7_trust"), cruce = "M3_edu",
                                          lineas_nivel = list(series = list("favorable", "1"))), tipo = "lineas"),
      .tpr_bloque("cobertura", 6L, 4L, list(medida = "conteo", variables = list(), cobertura = TRUE)))))
  )
}

.tpr_armar <- function(sid, doc, envir = parent.frame()) {
  .tablero_guardar(sid, doc, .tablero_leer(session_get(sid))$revision)
  destino <- file.path(withr::local_tempdir(.local_envir = envir), "paquete")
  list(destino = destino, indice = .tablero_paquete_armar(sid, destino))
}

.tpr_error <- function(expr) tryCatch({ force(expr); NULL }, api_error = function(e) e)

test_that("un tablero con los seis gráficos de resumen se publica y cada resultado cabe en la lista cerrada (acnur_acg)", {
  sid <- .tpr_abrir()
  p <- .tpr_armar(sid, .tpr_doc())
  todos <- .tablero_paquete_leer(file.path(p$destino, "datos", "resumen", "todos.json"))
  por_bloque <- stats::setNames(lapply(todos$resultados, `[[`, "resultado"), vapply(todos$resultados, `[[`, "", "bloque"))
  expect_gt(length(por_bloque$brecha$brecha$filas), 0L)
  expect_length(por_bloque$salto$partes, 2L)
  expect_length(por_bloque$panorama$panorama$puntos, 4L)
  expect_false(is.null(por_bloque$extremos$extremos))
  expect_length(por_bloque$lineas$lineas_nivel$series, 2L)
  expect_gt(length(por_bloque$cobertura$cobertura$publicos), 0L)
  # Con el filtro del lector, también.
  expect_true(any(grepl("^datos/resumen/E2_sex=", vapply(p$indice$archivos, `[[`, "", "ruta"))))
})

test_that("'filas' viaja solo como las filas de la brecha; en otro lugar falla y el error nombra el bloque (discriminante)", {
  sid <- .tpr_abrir()
  p <- .tpr_armar(sid, .tpr_doc())
  ruta <- file.path(p$destino, "datos", "resumen", "todos.json")
  x <- .tablero_paquete_leer(ruta)
  i <- which(vapply(x$resultados, `[[`, "", "bloque") == "brecha")
  x$resultados[[i]]$resultado$filas <- list(list(a = 1))
  .tablero_paquete_json(x, ruta)
  .tablero_paquete_escribir_js(p$destino, "datos/resumen/todos.json")
  e <- .tpr_error(.tablero_paquete_verificar_lista(p$destino))
  expect_identical(e$code, "E_TABLERO_PAQUETE_LISTA")
  expect_identical(e$details$clave, "filas")
  expect_identical(e$details$bloque, "brecha")
  expect_identical(e$message, "El bloque \"Diferencia por apoyo\" de la página \"Resumen\" trae un dato que la publicación no admite.")
  expect_false(grepl("filas|datos/", e$message))
  # Un bloque sin título se nombra por su página y su posición.
  x$resultados[[i]]$resultado$filas <- NULL
  j <- which(vapply(x$resultados, `[[`, "", "bloque") == "salto")
  x$resultados[[j]]$resultado$data <- 1
  .tablero_paquete_json(x, ruta)
  .tablero_paquete_escribir_js(p$destino, "datos/resumen/todos.json")
  e2 <- .tpr_error(.tablero_paquete_verificar_lista(p$destino))
  expect_identical(e2$details$bloque, "salto")
  expect_identical(e2$message, "El bloque 2 de la página \"Resumen\" trae un dato que la publicación no admite.")
})

# --- Varias preguntas, grupos y públicos ------------------------------------------------------------------

# Todas las claves con nombre de un resultado, con su ruta, para que el fallo diga cuál no cabe.
.tpr_claves <- function(x, ruta = character(0)) {
  if (!is.list(x)) return(character(0))
  nms <- names(x)
  if (is.null(nms)) return(unlist(lapply(x, .tpr_claves, ruta = ruta), use.names = FALSE))
  c(vapply(nms, function(k) paste(c(ruta, k), collapse = "."), ""),
    unlist(lapply(nms, function(k) .tpr_claves(x[[k]], c(ruta, k))), use.names = FALSE))
}

# Cada clave del resultado cabe en la lista cerrada o es una de las que viajan solo bajo su padre, y en ese caso está
# bajo él.
.tpr_esperar_claves_en_lista <- function(resultado, bloque) {
  for (r in unique(.tpr_claves(resultado))) {
    partes <- strsplit(r, ".", fixed = TRUE)[[1]]
    k <- partes[[length(partes)]]
    bajo <- .TABLERO_PAQUETE_PERMITIDAS_BAJO[[k]]
    if (!is.null(bajo)) {
      arriba <- utils::head(partes, -1L)
      expect_identical(utils::tail(arriba, length(bajo)), bajo, info = paste(bloque, r))
    } else {
      expect_true(k %in% TABLERO_PAQUETE_CLAVES, info = paste(bloque, r))
    }
  }
}

.tpr_doc_varias <- function() {
  doc <- .tpr_doc()
  bloques <- doc$paginas[[1]]$bloques
  # La brecha de las cuatro preguntas de la batería, con su agrupación: una fila por opción y otra por grupo.
  bloques[[1]] <- .tpr_bloque("brecha", 0L, 0L, list(medida = "frecuencia", variables = .TPR_BATERIA, cruce = "E5_unhcr",
                                                     brecha = TRUE), titulo = "Diferencia por apoyo")
  bloques[[5]] <- .tpr_bloque("lineas", 0L, 4L, list(medida = "cruce", variables = list("A7_trust"), cruce = "M3_edu",
                                                     lineas_nivel = list(series = list("favorable", "1", "2"))), tipo = "lineas")
  doc$paginas[[1]]$bloques <- bloques
  doc
}

test_that("la brecha de cuatro preguntas y cada resumen con varias preguntas y grupos se publican, clave por clave (acnur_acg)", {
  sid <- .tpr_abrir()
  p <- .tpr_armar(sid, .tpr_doc_varias())
  todos <- .tablero_paquete_leer(file.path(p$destino, "datos", "resumen", "todos.json"))
  por_bloque <- stats::setNames(lapply(todos$resultados, `[[`, "resultado"), vapply(todos$resultados, `[[`, "", "bloque"))
  b <- por_bloque$brecha
  expect_length(b$partes, 4L)
  expect_gt(length(b$brecha$orden), 0L)
  for (o in b$brecha$orden) expect_length(o$claves, 4L)
  expect_true("agrupacion" %in% vapply(b$brecha$orden, function(o) as.character(o$tipo), ""))
  expect_length(por_bloque$lineas$lineas_nivel$series, 3L)
  for (id in names(por_bloque)) .tpr_esperar_claves_en_lista(por_bloque[[id]], id)
})

test_that("el panorama de varios públicos se publica, clave por clave (acrconta_mazo)", {
  sid <- .tpr_abrir("acrconta_mazo")
  doc <- list(
    identidad = list(titulo = "Públicos"),
    bases = list(predeterminada = "docentes"),
    cortes = list(variables = list(), cruzar_dos = FALSE),
    paginas = list(list(id = "resumen", nombre = "Resumen", bloques = list(
      .tpr_bloque("panorama", 0L, 0L, list(medida = "frecuencia", panorama = list(referencia = 60, indicador = "4"),
        comparar_bases = list(
          list(base_datos = "docentes", variable = "p15_1", variables = list("p15_1", "p15_2", "p15_3")),
          list(base_datos = "estudiantes", variable = "p13_1", variables = list("p13_1", "p13_2", "p13_3", "p13_4")))))))))
  p <- .tpr_armar(sid, doc)
  todos <- .tablero_paquete_leer(file.path(p$destino, "datos", "resumen", "todos.json"))
  r <- todos$resultados[[1]]$resultado
  expect_length(r$panorama$publicos, 2L)
  for (pub in r$panorama$publicos) expect_gt(length(pub$puntos), 0L)
  .tpr_esperar_claves_en_lista(r, "panorama")
})

test_that("'claves' viaja solo dentro del orden de la brecha; en otro lugar falla (discriminante)", {
  sid <- .tpr_abrir()
  p <- .tpr_armar(sid, .tpr_doc_varias())
  ruta <- file.path(p$destino, "datos", "resumen", "todos.json")
  x <- .tablero_paquete_leer(ruta)
  j <- which(vapply(x$resultados, `[[`, "", "bloque") == "panorama")
  x$resultados[[j]]$resultado$panorama$claves <- list("A1_leg")
  .tablero_paquete_json(x, ruta)
  .tablero_paquete_escribir_js(p$destino, "datos/resumen/todos.json")
  e <- .tpr_error(.tablero_paquete_verificar_lista(p$destino))
  expect_identical(e$code, "E_TABLERO_PAQUETE_LISTA")
  expect_identical(e$details$clave, "claves")
  expect_identical(e$details$bloque, "panorama")
})
