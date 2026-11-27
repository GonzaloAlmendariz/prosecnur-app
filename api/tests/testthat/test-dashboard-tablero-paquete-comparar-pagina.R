# "Comparar por" del lector en el paquete publicado (dashboard_tablero_paquete_comparar_pagina.R).
# Sobre acnur_acg.
#
# Lo que fija este archivo:
#   1. Cada página trae `datos/_comparar/<pagina>+<variable>.json` por cada pregunta declarada como
#      filtro con dos grupos o más, con los bloques que se comparan por el cruce; la misma pregunta
#      del cruce de un bloque no lo compara.
#   2. Una cifra, una función: cada resultado es, celda por celda y base por base, el de la consulta
#      en vivo con la consulta partida (`.tablero_resolver_consultas`, la de la Vista previa).
#   3. Los grupos pequeños van protegidos: en protección estricta con un mínimo de 20 casos, ninguna
#      celda publicada cuenta de 1 a 19 casos en la base, y alguna queda sin cifra (el caso que pone
#      rojo al guard).
#   4. Peso acotado: solo sin filtro. Con cruzar dos filtros, los archivos son páginas por preguntas,
#      no estados por preguntas, y pesan menos que los estados de página.

source("setup-load-all.R")

.tpp_abrir <- function(envir = parent.frame()) {
  slug <- "acnur_acg"
  ruta <- system.file("reference_projects", slug, paste0(slug, ".pulso"), package = "prosecnurapp")
  if (!nzchar(ruta)) ruta <- testthat::test_path("..", "..", "inst", "reference_projects", slug, paste0(slug, ".pulso"))
  testthat::skip_if_not(file.exists(ruta), paste("sin el proyecto", slug))
  copia <- withr::local_tempdir(.local_envir = envir)
  file.copy(ruta, file.path(copia, "ref.pulso"))
  ld <- suppressMessages(load_pulso(file.path(copia, "ref.pulso")))
  withr::defer(session_delete(ld$session_id), envir = envir)
  ld$session_id
}

.tpp_b <- function(id, col, tipo, consulta) {
  list(id = id, tipo = tipo, posicion = list(col = col, fila = 0L, ancho = 4L, alto = 3L), consulta = consulta)
}

.tpp_doc <- function(minimo = NULL, proteccion = "aviso") {
  doc <- list(
    proteccion = proteccion,
    cortes = list(variables = list("M5_district", "M3_edu", "E2_sex"), cruzar_dos = TRUE),
    paginas = list(
      list(id = "p1", nombre = "Panorama", bloques = list(
        .tpp_b("conf", 0L, "barras", list(medida = "frecuencia", variables = list("A7_trust"))),
        .tpp_b("sexo", 4L, "barras", list(medida = "frecuencia", variables = list("E2_sex"))),
        .tpp_b("titulo", 8L, "texto", NULL))),
      list(id = "p2", nombre = "Empleo", bloques = list(
        .tpp_b("empleo", 0L, "barras", list(medida = "frecuencia", variables = list("M4_employment")))))))
  if (!is.null(minimo)) doc$minimo_casos <- minimo
  doc
}

.tpp_armar <- function(sid, doc, envir = parent.frame()) {
  .tablero_guardar(sid, doc, .tablero_leer(session_get(sid))$revision)
  destino <- file.path(withr::local_tempdir(.local_envir = envir), "paquete")
  list(destino = destino, indice = .tablero_paquete_armar(sid, destino))
}

.tpp_leer <- function(p, ruta) .tablero_paquete_leer(file.path(p$destino, ruta))

.tpp_ida_vuelta <- function(r) {
  f <- tempfile(fileext = ".json")
  on.exit(unlink(f))
  .tablero_paquete_json(r, f)
  .tablero_paquete_leer(f)
}

.tpp_celdas <- function(r) {
  out <- list()
  for (c in r$celdas %||% list()) {
    k <- paste(c$codigo %||% "NA", c$segmento_codigo %||% "", sep = "|")
    out[[k]] <- list(valor = c$valor, n = c$n, denominador = c$denominador, estado = c$estado)
  }
  out[order(names(out))]
}

.tpp_comparar <- function(ix) {
  sort(vapply(Filter(function(a) identical(a$clase, "comparar"), ix$archivos), `[[`, "", "ruta"))
}

test_that("cada página trae un archivo por pregunta con las cifras de la consulta en vivo", {
  local_mocked_bindings(.tablero_paquete_visor_origen = function() NULL)
  sid <- .tpp_abrir()
  p <- .tpp_armar(sid, .tpp_doc())
  esperadas <- sort(c(sprintf("datos/_comparar/p1+%s.json", c("M5_district", "M3_edu", "E2_sex")),
                      sprintf("datos/_comparar/p2+%s.json", c("M5_district", "M3_edu", "E2_sex"))))
  expect_identical(.tpp_comparar(p$indice), esperadas)
  # Cada uno con su copia .js, como los demás datos.
  expect_true(all(file.exists(file.path(p$destino, sub("\\.json$", ".js", esperadas)))))
  # La misma pregunta no se compara consigo misma: "sexo" no está en el archivo de E2_sex.
  sexo <- .tpp_leer(p, "datos/_comparar/p1+E2_sex.json")
  expect_identical(vapply(sexo$resultados, `[[`, "", "bloque"), "conf")
  expect_identical(sexo$comparar, "E2_sex")
  expect_length(sexo$corte, 0L)
  distrito <- .tpp_leer(p, "datos/_comparar/p1+M5_district.json")
  expect_identical(vapply(distrito$resultados, `[[`, "", "bloque"), c("conf", "sexo"))
  # Una cifra, una función: cada resultado es el de la consulta partida resuelta en vivo.
  doc <- .tablero_leer(session_get(sid))
  vistos <- 0L
  for (ruta in esperadas) {
    x <- .tpp_leer(p, ruta)
    pagina <- Find(function(pg) identical(pg$id, x$pagina), doc$paginas)
    for (r in x$resultados) {
      b <- Find(function(y) identical(y$id, r$bloque), pagina$bloques)
      pedido <- .tablero_escena_pedido_comparado(b, pagina, x$comparar, list(), NULL, proteccion = "estricta",
                                                 cortes = doc$cortes)
      consulta <- pedido$partes[[1]]$consulta
      expect_identical(consulta$cruce, x$comparar)
      expect_false(isTRUE(consulta$comparar_total))
      vivo <- .tpp_ida_vuelta(.tablero_resolver_consultas(sid, list(x = consulta), corte = list())$x)
      info <- paste(ruta, r$bloque)
      expect_identical(.tpp_celdas(r$resultado), .tpp_celdas(vivo), info = info)
      expect_identical(r$resultado$base, vivo$base, info = info)
      vistos <- vistos + 1L
    }
  }
  expect_identical(vistos, 8L)
  # Pasa la lista cerrada y el detector de datos personales (si no, no habría paquete).
  expect_true(dir.exists(p$destino))
})

test_that("solo se precalculan las preguntas que el analista ofrece para comparar (cortes.comparar)", {
  local_mocked_bindings(.tablero_paquete_visor_origen = function() NULL)
  sid <- .tpp_abrir()
  doc <- .tpp_doc()
  doc$cortes$comparar <- list("E2_sex")
  p <- .tpp_armar(sid, doc)
  expect_identical(.tpp_comparar(p$indice), c("datos/_comparar/p1+E2_sex.json", "datos/_comparar/p2+E2_sex.json"))
  # El documento publicado no trae la lista: el visor la descubre por el índice.
  expect_null(.tpp_leer(p, "tablero.json")$cortes$comparar)
  doc$cortes$comparar <- list()
  ninguno <- .tpp_armar(sid, doc)
  expect_length(.tpp_comparar(ninguno$indice), 0L)
})

# En modo aviso (P20) ninguna cifra se oculta y la base chica lleva su aviso, como en la Vista previa;
# la supresión de celdas es la del modo estricto.
test_that("protección estricta: los grupos pequeños van protegidos con el mínimo del tablero", {
  local_mocked_bindings(.tablero_paquete_visor_origen = function() NULL)
  sid <- .tpp_abrir()
  p <- .tpp_armar(sid, .tpp_doc(minimo = list(suprimir = 20L, insuficiente = 60L), proteccion = "estricta"))
  # Un cruce no publica el conteo de la celda: se cuenta en la base, sin ponderar.
  d <- .tablero_fuente(sid)$data
  vale <- .peso_vec(d) > 0
  estados <- character(0)
  for (v in c("M5_district", "M3_edu", "E2_sex")) {
    x <- .tpp_leer(p, sprintf("datos/_comparar/p1+%s.json", v))
    conf <- Find(function(r) identical(r$bloque, "conf"), x$resultados)$resultado
    for (c in conf$celdas) {
      estados <- c(estados, c$estado)
      n <- sum(vale & as.character(d$A7_trust) == c$codigo & as.character(d[[v]]) == c$segmento_codigo, na.rm = TRUE)
      info <- paste(v, c$codigo, c$segmento_codigo, n)
      if (identical(c$estado, "publicable")) expect_true(n == 0 || n >= 20, info = info)
      else expect_null(c$valor, info = info)
      if (n >= 1 && n < 20) expect_false(identical(c$estado, "publicable"), info = info)
    }
  }
  # El guard ve algo: con 20 casos de mínimo hay celdas suprimidas en los grupos por distrito.
  expect_gt(sum(estados != "publicable"), 0L)
  expect_gt(sum(estados == "publicable"), 0L)
})

test_that("peso acotado: solo sin filtro, páginas por preguntas, menos que los estados de página", {
  local_mocked_bindings(.tablero_paquete_visor_origen = function() NULL)
  sid <- .tpp_abrir()
  p <- .tpp_armar(sid, .tpp_doc())
  archivos <- p$indice$archivos
  comparar <- Filter(function(a) identical(a$clase, "comparar"), archivos)
  datos <- Filter(function(a) identical(a$clase, "datos"), archivos)
  # Dos páginas por tres preguntas, aunque el tablero tenga decenas de estados con filtro.
  expect_gt(p$indice$resumen$estados, 30L)
  expect_length(comparar, 6L)
  expect_true(all(!grepl("=", vapply(comparar, `[[`, "", "ruta"))))
  peso <- function(l) sum(vapply(l, function(a) as.numeric(a$bytes), 0))
  expect_lt(peso(comparar), peso(datos) / 4)
})
